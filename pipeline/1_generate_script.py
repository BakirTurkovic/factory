"""Generate a sourced documentary script through four strict Gemini stages.

Run from the repository root:
    python pipeline/1_generate_script.py
    python pipeline/1_generate_script.py --topic "The 1971 Nixon Shock"
    python pipeline/1_generate_script.py --auto-wiki

The validated result is written to temp/script.json for run_mvp.py.
"""
from __future__ import annotations

import argparse
import json
import logging
import os
import re
import sys
import tempfile
from datetime import date, datetime, timezone
from pathlib import Path
from typing import TYPE_CHECKING, Callable, Literal, TypedDict
from urllib.request import Request, urlopen

if TYPE_CHECKING:
    from google.genai import Client

if __package__:
    from .script_contract import (
        ScriptDocument,
        ScriptFact,
        ScriptTopic,
        NarrationSentence,
        validate_facts,
        validate_narration,
        validate_script_document,
    )
else:
    from script_contract import (
        ScriptDocument,
        ScriptFact,
        ScriptTopic,
        NarrationSentence,
        validate_facts,
        validate_narration,
        validate_script_document,
    )

ROOT = Path(__file__).resolve().parent.parent
STYLE_GUIDE_PATH = ROOT / "config" / "style_guide.md"
USED_TOPICS_PATH = ROOT / "config" / "used_topics.json"
TOPIC_QUEUE_PATH = Path(__file__).with_name("topics.json")
DEFAULT_OUTPUT_PATH = ROOT / "temp" / "script.json"
DEFAULT_MODEL = "gemini-3.5-flash-lite"
WIKIPEDIA_ON_THIS_DAY_URL = "https://en.wikipedia.org/api/rest_v1/feed/onthisday/events"
LOGGER = logging.getLogger(__name__)


class TopicQueueEntry(TypedDict):
    topic: str
    status: Literal["pending", "used"]
    used_at: str | None


class GeminiRequestError(RuntimeError):
    """A Gemini request failed before a valid JSON response was received."""


def _normalized_topic(value: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", value.casefold()).strip()


def _read_topic_queue(path: Path = TOPIC_QUEUE_PATH) -> list[TopicQueueEntry]:
    value = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(value, list):
        raise ValueError(f"{path} must contain a JSON array of topic objects")

    entries: list[TopicQueueEntry] = []
    seen_topics: set[str] = set()
    for index, raw_entry in enumerate(value):
        if not isinstance(raw_entry, dict) or set(raw_entry) != {
            "topic",
            "status",
            "used_at",
        }:
            raise ValueError(
                f"{path}[{index}] must contain exactly topic, status, and used_at"
            )
        topic = _required_text(raw_entry["topic"], f"{path}[{index}].topic")
        normalized = _normalized_topic(topic)
        if not normalized:
            raise ValueError(f"{path}[{index}].topic must contain letters or numbers")
        status = raw_entry["status"]
        used_at = raw_entry["used_at"]
        if not isinstance(status, str) or status not in {"pending", "used"}:
            raise ValueError(f"{path}[{index}].status must be pending or used")
        if status == "pending" and used_at is not None:
            raise ValueError(f"{path}[{index}].used_at must be null for pending topics")
        if status == "used":
            if not isinstance(used_at, str) or not used_at.strip():
                raise ValueError(f"{path}[{index}].used_at is required for used topics")
            try:
                parsed_timestamp = datetime.fromisoformat(used_at.replace("Z", "+00:00"))
            except ValueError as error:
                raise ValueError(
                    f"{path}[{index}].used_at must be an ISO 8601 timestamp"
                ) from error
            if parsed_timestamp.tzinfo is None:
                raise ValueError(f"{path}[{index}].used_at must include a timezone")

        if normalized in seen_topics:
            raise ValueError(f"{path} contains duplicate topic: {topic}")
        seen_topics.add(normalized)
        entries.append(
            {
                "topic": topic,
                "status": status,
                "used_at": used_at,
            }
        )
    return entries


def _next_pending_topic(
    topics: list[TopicQueueEntry],
    used_topics: list[str] | None = None,
) -> str | None:
    used = {_normalized_topic(topic) for topic in used_topics or []}
    for entry in topics:
        if entry["status"] == "pending" and _normalized_topic(entry["topic"]) not in used:
            return entry["topic"]
    return None


def _fetch_on_this_day_topic(
    used_topics: list[str],
    *,
    today: date | None = None,
) -> str:
    current_date = today or date.today()
    url = (
        f"{WIKIPEDIA_ON_THIS_DAY_URL}/"
        f"{current_date.month:02d}/{current_date.day:02d}"
    )
    request = Request(
        url,
        headers={"User-Agent": "ReelsFactory/1.0 (documentary topic selection)"},
    )
    try:
        with urlopen(request, timeout=15) as response:
            payload = json.load(response)
    except (OSError, json.JSONDecodeError) as error:
        raise ValueError(f"could not fetch Wikipedia On This Day events: {error}") from error

    if not isinstance(payload, dict) or not isinstance(payload.get("events"), list):
        raise ValueError("Wikipedia On This Day response did not contain an events array")

    used = {_normalized_topic(topic) for topic in used_topics}
    for event in payload["events"]:
        if not isinstance(event, dict):
            continue
        text = event.get("text")
        year = event.get("year")
        if not isinstance(text, str) or not text.strip():
            continue
        topic = f"{year}: {text.strip()}" if isinstance(year, int) else text.strip()
        if _normalized_topic(topic) not in used:
            return topic
    raise ValueError("Wikipedia On This Day returned no unused historical events")


def _choose_topic(
    topic_override: str | None,
    auto_wiki: bool,
    topics: list[TopicQueueEntry],
    used_topics: list[str],
    wiki_topic_fetcher: Callable[[list[str]], str] = _fetch_on_this_day_topic,
) -> str:
    used = {_normalized_topic(topic) for topic in used_topics}
    if topic_override is not None:
        topic = topic_override.strip()
        normalized_topic = _normalized_topic(topic)
        if not normalized_topic:
            raise ValueError("--topic must not be empty")
        if normalized_topic in used:
            raise ValueError(f"topic has already been used: {topic}")
        return topic
    if not auto_wiki:
        pending_topic = _next_pending_topic(topics, used_topics)
        if pending_topic is not None:
            return pending_topic
    return wiki_topic_fetcher(used_topics)


def _write_json_atomic(path: Path, value: object) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary_path: Path | None = None
    try:
        with tempfile.NamedTemporaryFile(
            mode="w",
            encoding="utf-8",
            dir=path.parent,
            prefix=f".{path.name}.",
            suffix=".tmp",
            delete=False,
        ) as stream:
            temporary_path = Path(stream.name)
            json.dump(value, stream, indent=2, ensure_ascii=False, allow_nan=False)
            stream.write("\n")
            stream.flush()
            os.fsync(stream.fileno())
        os.replace(temporary_path, path)
    finally:
        if temporary_path is not None:
            temporary_path.unlink(missing_ok=True)


def _mark_topic_used(
    topic: str,
    path: Path = TOPIC_QUEUE_PATH,
    *,
    used_at: str | None = None,
) -> None:
    topics = _read_topic_queue(path)
    normalized_topic = _normalized_topic(topic)
    for entry in topics:
        if _normalized_topic(entry["topic"]) == normalized_topic:
            if entry["status"] == "used":
                raise ValueError(f"topic has already been marked used: {topic}")
            entry["status"] = "used"
            entry["used_at"] = used_at or datetime.now(timezone.utc).isoformat(
                timespec="seconds"
            )
            _write_json_atomic(path, topics)
            return

    topics.append(
        {
            "topic": topic,
            "status": "used",
            "used_at": used_at or datetime.now(timezone.utc).isoformat(timespec="seconds"),
        }
    )
    _write_json_atomic(path, topics)


def _save_script_and_mark_topic(
    destination: Path,
    script: ScriptDocument,
    topic: str,
    *,
    topics_path: Path = TOPIC_QUEUE_PATH,
) -> None:
    _write_json_atomic(destination, script)
    _mark_topic_used(topic, topics_path)


def _read_used_topics(path: Path = USED_TOPICS_PATH) -> list[str]:
    value = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(value, list) or not all(
        isinstance(topic, str) and topic.strip() for topic in value
    ):
        raise ValueError(f"{path} must contain a JSON array of non-empty topic strings")
    return [topic.strip() for topic in value]


def _load_api_key() -> str:
    from dotenv import load_dotenv

    load_dotenv(ROOT / ".env", override=False)
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise ValueError("GEMINI_API_KEY is missing from .env or the environment")
    return api_key


def _generate_json(client: Client, model: str, role: str, prompt: str) -> object:
    from google.genai import types
    from google.genai.errors import APIError

    try:
        response = client.models.generate_content(
            model=model,
            contents=prompt,
            config=types.GenerateContentConfig(response_mime_type="application/json"),
        )
    except APIError as error:
        raise GeminiRequestError(f"{role} Gemini request failed: {error}") from error

    response_text = response.text
    if not response_text:
        raise ValueError(f"{role} returned an empty response")
    try:
        return json.loads(response_text)
    except json.JSONDecodeError as error:
        raise ValueError(f"{role} did not return strict JSON") from error


def _response_object(value: object, role: str, expected_keys: set[str]) -> dict[str, object]:
    if not isinstance(value, dict) or not all(isinstance(key, str) for key in value):
        raise ValueError(f"{role} response must be a JSON object")
    actual_keys = set(value)
    if actual_keys != expected_keys:
        missing = expected_keys - actual_keys
        extra = actual_keys - expected_keys
        details = []
        if missing:
            details.append(f"missing {', '.join(sorted(missing))}")
        if extra:
            details.append(f"unsupported {', '.join(sorted(extra))}")
        raise ValueError(f"{role} response has invalid keys: {'; '.join(details)}")
    return value


def _required_text(value: object, path: str) -> str:
    if not isinstance(value, str) or not value.strip():
        raise ValueError(f"{path} must be a non-empty string")
    return value.strip()


def _strategist_prompt(style_guide: str, used_topics: list[str], topic_hint: str | None) -> str:
    topic_instruction = (
        "Required topic (use this exact subject): "
        f"{json.dumps(topic_hint, ensure_ascii=False)}"
        if topic_hint
        else "No required topic; choose a fresh documentary subject."
    )
    return f"""You are the Strategist for a short-form documentary channel about history,
geopolitics, and strategic business stories.

Follow this style guide:
{style_guide}

Previously used topics (avoid exact or near-duplicate subjects):
{json.dumps(used_topics, ensure_ascii=False)}

{topic_instruction}

Return only a JSON object with exactly these string keys:
{{"title": "the required topic as the title when one is supplied", "hook": "one factual opening sentence"}}
When a required topic is supplied, do not substitute another subject. Otherwise,
choose a compelling, fresh topic that can be supported by specific source pages.
The hook must be a verifiable proposition, not an unsourced statistic or a vague question."""


def _fact_checker_prompt(topic: ScriptTopic) -> str:
    return f"""You are the Fact-checker. Research this documentary topic and its opening hook:
{json.dumps(topic, ensure_ascii=False)}

Return only JSON with exactly one key, "facts". It must contain 3-6 objects, each with
exactly: "id" (F1, F2, ...), "claim", "sourceUrl", and "verified" (true).
Every claim must be supported by its sourceUrl. Use a specific HTTPS page URL with a
non-root path, never a bare domain. Prefer primary or authoritative sources. Include
evidence for the opening hook. Keep important numeric values in digits in the claim.
Do not include a claim you cannot source."""


def _writer_prompt(topic: ScriptTopic, facts: list[ScriptFact]) -> str:
    return f"""You are the Writer. Write a concise, engaging 45-65 second documentary
narration using only these fact-checked claims:
{json.dumps(facts, ensure_ascii=False)}

Topic and exact opening hook:
{json.dumps(topic, ensure_ascii=False)}

Return only JSON with exactly one key, "narration", containing ordered sentence objects.
Each object has exactly:
{{"sentence": "one complete spoken sentence", "factual": true, "factIds": ["F1"]}}
Set factual=false only for connective, non-factual narration; its factIds must then be
empty. Every factual statement must cite one or more supplied fact IDs. Every sentence
with a number, date, or proper name must be factual and mapped to a supporting fact.
Use the strategist's hook verbatim as the first sentence. Do not invent claims or
mention facts absent from the supplied list. Aim for 105-135 spoken words."""


def _writer_correction_prompt(
    topic: ScriptTopic,
    facts: list[ScriptFact],
    narration: object,
    validation_error: ValueError,
) -> str:
    return f"""You are correcting a Writer response that failed fact-ID validation.
Use only these verified facts:
{json.dumps(facts, ensure_ascii=False)}

Topic and exact opening hook:
{json.dumps(topic, ensure_ascii=False)}

Previous narration:
{json.dumps(narration, ensure_ascii=False)}

Validation issue:
{validation_error}

Return only JSON with exactly one key, "narration", containing ordered sentence objects.
Each object has exactly "sentence", "factual", and "factIds".
For each factual sentence, use only IDs whose supplied claims directly support it.
If a minor number, date, or name is not supported, rewrite that sentence without the
unsupported detail; do not invent facts or citations. Keep the opening hook verbatim
and map it to its supporting fact. Preserve the narration's meaning and length."""


def _is_fact_mapping_error(error: ValueError) -> bool:
    message = str(error)
    return any(
        detail in message
        for detail in (
            "mapped fact id",
            "map to at least one fact id",
            "references unknown facts",
            "must not repeat fact ids",
            "marked non-factual",
        )
    )


def _validate_narration_dropping_unmapped(
    narration: object,
    facts: list[ScriptFact],
    hook: str,
) -> list[NarrationSentence]:
    if not isinstance(narration, list):
        return validate_narration(narration, facts, hook)

    remaining = list(narration)
    while True:
        try:
            return validate_narration(remaining, facts, hook)
        except ValueError as error:
            match = re.match(r"narration\[(\d+)\]", str(error))
            if not _is_fact_mapping_error(error) or match is None:
                raise
            index = int(match.group(1))
            if index == 0:
                raise
            LOGGER.warning(
                "%s; dropping this non-opening sentence to preserve sourced narration",
                error,
            )
            del remaining[index]


def _validate_narration_with_correction(
    client: Client,
    model: str,
    topic: ScriptTopic,
    facts: list[ScriptFact],
    narration: object,
) -> list[NarrationSentence]:
    try:
        return validate_narration(narration, facts, topic["hook"])
    except ValueError as error:
        if not _is_fact_mapping_error(error):
            raise
        try:
            correction_response = _response_object(
                _generate_json(
                    client,
                    model,
                    "Writer correction",
                    _writer_correction_prompt(topic, facts, narration, error),
                ),
                "Writer correction",
                {"narration"},
            )
            return validate_narration(
                correction_response["narration"],
                facts,
                topic["hook"],
            )
        except ValueError as correction_error:
            LOGGER.warning(
                "Writer correction failed validation (%s); dropping only unmapped "
                "non-opening sentences if needed",
                correction_error,
            )
            return _validate_narration_dropping_unmapped(
                narration,
                facts,
                topic["hook"],
            )


def _director_prompt(
    topic: ScriptTopic,
    facts: list[ScriptFact],
    narration: list[NarrationSentence],
) -> str:
    return f"""You are the Director. Create the narrator's appearance and exactly 10
curated visual beats for this narration.
Topic: {json.dumps(topic, ensure_ascii=False)}
Verified facts: {json.dumps(facts, ensure_ascii=False)}
Narration: {json.dumps(narration, ensure_ascii=False)}

Return only JSON with exactly these keys: "character", "visual_theme",
"sceneMetadata", "title", "description", and "tags".
"title" is a curiosity-driven but accurate YouTube Shorts title. It must be
under 70 characters including the exact "#Shorts" suffix, with no spammy
clickbait.
"description" must contain 2-3 concise complete sentences: summarize the
verified story and its key takeaway, then include 3-5 relevant hashtags,
including "#Shorts". Do not add unsupported factual claims.
"tags" must be a list of 5-10 concise, relevant search keywords without "#".
"visual_theme" must contain exactly "palette" and "character".
"visual_theme.palette" must contain exactly "bg_top", "bg_bottom", and
"accent_hex", each a six-digit hex color. Choose a cohesive topic-specific
palette: emerald for finance/company growth, crimson for crisis or conflict,
cyan/blue for technology and science, and gold/navy for geopolitics or history.
"visual_theme.character" must contain exactly "preset", "tie_or_accent_hex",
and "handheld_prop". Choose preset from executive | engineer | historian |
scientist | diplomat based on the topic and narration. Choose handheld_prop
from none | briefcase | tablet | document | microphone; use only when it fits
the story. Set tie_or_accent_hex to a palette-compatible six-digit hex color.
"character" must be an object with exactly:
- "outfit": finance_suit | tech_turtleneck | history_coat | editorial_casual
- "pose": explaining | serious | analytical
Choose the outfit from the topic: use finance_suit for economics, politics, or
business; tech_turtleneck for AI, science, or startups; history_coat for history
or geopolitics; editorial_casual for general topics. When a topic spans categories,
choose the dominant story angle. Choose explaining for clear instruction, serious
for grave or high-stakes stories, and analytical for strategy, evidence, or data.
"sceneMetadata" contains exactly 10 objects.
Every object must include:
- "label": an intentional 2-5 word archival tag
- "headline": an intentional 2-5 word phrase, never copied narration fragments
- "sceneType": one of dossier, timeline, stat, route, quote
- "factIds": IDs supporting any date, year, or metric shown (use [] only when none)
- "highlightWords": zero or more single words copied from the narration
- "hero_prop": an object with "type" and "label", plus optional "country_code".
  Choose type from globe | flag | currency | company_badge | bar_chart |
  trend_arrow | document. Keep label short and topic-specific, such as NVIDIA,
  USD, or 1985. Use country_code only for a flag and choose a two-letter code
  from US, DE, JP, GB, or FR.

Optional fields: "metric" (only a real numeric value stated in one of factIds),
"year" (only when supported by a mapped fact), and "date" (only when supported by a
mapped fact). For metric, copy the numeric value from a claim listed in factIds;
every digit sequence in metric must also occur in that supporting claim (commas may
differ). Do not calculate, convert, round, combine, or infer metrics. Use a non-stat
scene if no supported metric can be copied exactly. A stat scene must include a
numeric metric. Never use placeholders or transcript fragments as labels/headlines.
Do not add any other keys at any level."""


def generate_script(
    client: Client,
    model: str,
    style_guide: str,
    used_topics: list[str],
    topic_hint: str | None = None,
) -> ScriptDocument:
    strategist_response = _response_object(
        _generate_json(
            client,
            model,
            "Strategist",
            _strategist_prompt(style_guide, used_topics, topic_hint),
        ),
        "Strategist",
        {"title", "hook"},
    )
    generated_title = _required_text(strategist_response["title"], "Strategist.title")
    topic: ScriptTopic = {
        "title": topic_hint.strip() if topic_hint else generated_title,
        "hook": _required_text(strategist_response["hook"], "Strategist.hook"),
    }
    if _normalized_topic(topic["title"]) in {
        _normalized_topic(previous) for previous in used_topics
    }:
        raise ValueError(f"Strategist selected an already-used topic: {topic['title']}")

    fact_response = _response_object(
        _generate_json(client, model, "Fact-checker", _fact_checker_prompt(topic)),
        "Fact-checker",
        {"facts"},
    )
    facts = validate_facts(fact_response["facts"])

    writer_response = _response_object(
        _generate_json(client, model, "Writer", _writer_prompt(topic, facts)),
        "Writer",
        {"narration"},
    )
    narration = _validate_narration_with_correction(
        client,
        model,
        topic,
        facts,
        writer_response["narration"],
    )

    director_prompt = _director_prompt(topic, facts, narration)
    previous_error: ValueError | None = None
    for attempt in range(2):
        prompt = director_prompt
        if previous_error is not None:
            prompt = (
                f"{director_prompt}\n\nYour previous Director response failed strict "
                f"validation: {previous_error}\nCorrect the issue, recheck every "
                "factIds mapping and optional metric/date/year against the supplied "
                "facts. Ensure every scene has a valid hero_prop and visual_theme "
                "colors and character choices match their allowed formats. Also "
                "ensure the title, description, and tags satisfy every required "
                "length, sentence, hashtag, and count constraint. Return only the "
                "required JSON object."
            )
        try:
            director_response = _response_object(
                _generate_json(client, model, "Director", prompt),
                "Director",
                {
                    "character",
                    "visual_theme",
                    "sceneMetadata",
                    "title",
                    "description",
                    "tags",
                },
            )
            return validate_script_document(
                {
                    "topic": topic,
                    "character": director_response["character"],
                    "visual_theme": director_response["visual_theme"],
                    "facts": facts,
                    "narration": narration,
                    "sceneMetadata": director_response["sceneMetadata"],
                    "title": director_response["title"],
                    "description": director_response["description"],
                    "tags": director_response["tags"],
                },
                require_visual_theme=True,
                require_hero_props=True,
            )
        except ValueError as error:
            if previous_error is not None:
                raise ValueError(
                    f"Director response failed validation after one correction: {error}"
                ) from error
            previous_error = error

    raise RuntimeError("unreachable Director validation state")


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Generate and validate a sourced documentary script with Gemini."
    )
    topic_options = parser.add_mutually_exclusive_group()
    topic_options.add_argument(
        "--topic",
        "--topic-hint",
        dest="topic",
        help="use this exact subject instead of selecting from the topic queue",
    )
    topic_options.add_argument(
        "--auto-wiki",
        action="store_true",
        help="select an unused event from Wikipedia On This Day",
    )
    parser.add_argument("--model", default=DEFAULT_MODEL, help=f"Gemini model (default: {DEFAULT_MODEL})")
    parser.add_argument(
        "--output",
        type=Path,
        default=DEFAULT_OUTPUT_PATH,
        help=f"validated JSON output (default: {DEFAULT_OUTPUT_PATH})",
    )
    args = parser.parse_args()

    try:
        style_guide = STYLE_GUIDE_PATH.read_text(encoding="utf-8")
        topics = _read_topic_queue()
        used_topics = _read_used_topics()
        used_topics.extend(
            entry["topic"] for entry in topics if entry["status"] == "used"
        )
        topic = _choose_topic(args.topic, args.auto_wiki, topics, used_topics)
        from google import genai

        client = genai.Client(api_key=_load_api_key())
        script = generate_script(
            client,
            args.model,
            style_guide,
            used_topics,
            topic,
        )
        destination = args.output.resolve()
        _save_script_and_mark_topic(destination, script, topic)
        print(
            f"PASS: wrote {destination} "
            f"({len(script['facts'])} facts, {len(script['narration'])} sentences, "
            f"{len(script['sceneMetadata'])} scene beats)"
        )
        return 0
    except ModuleNotFoundError as error:
        print(
            f"FAIL: missing dependency {error.name!r}; install pipeline/requirements.txt",
            file=sys.stderr,
        )
        return 1
    except (GeminiRequestError, OSError, ValueError, json.JSONDecodeError) as error:
        print(f"FAIL: script generation stopped: {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
