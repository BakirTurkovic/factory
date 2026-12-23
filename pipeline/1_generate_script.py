"""Generate a sourced documentary script through four strict Gemini stages.

Run from the repository root:
    python pipeline/1_generate_script.py
    python pipeline/1_generate_script.py --topic-hint "The Suez Canal"

The validated result is written to temp/script.json for run_mvp.py.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys
from pathlib import Path
from typing import TYPE_CHECKING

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
DEFAULT_OUTPUT_PATH = ROOT / "temp" / "script.json"
DEFAULT_MODEL = "gemini-2.5-flash"


class GeminiRequestError(RuntimeError):
    """A Gemini request failed before a valid JSON response was received."""


def _normalized_topic(value: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", value.casefold()).strip()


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
    return f"""You are the Strategist for a short-form documentary channel about history,
geopolitics, and strategic business stories.

Follow this style guide:
{style_guide}

Previously used topics (avoid exact or near-duplicate subjects):
{json.dumps(used_topics, ensure_ascii=False)}

Topic hint: {topic_hint or "Choose a compelling, well-documented story."}

Return only a JSON object with exactly these string keys:
{{"title": "concise documentary topic title", "hook": "one factual opening sentence"}}
Choose a topic that can be supported by specific source pages. The hook must be a
verifiable proposition, not an unsourced statistic or a vague question."""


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


def _director_prompt(
    topic: ScriptTopic,
    facts: list[ScriptFact],
    narration: list[NarrationSentence],
) -> str:
    return f"""You are the Director. Create exactly 10 curated visual beats for this narration.
Topic: {json.dumps(topic, ensure_ascii=False)}
Verified facts: {json.dumps(facts, ensure_ascii=False)}
Narration: {json.dumps(narration, ensure_ascii=False)}

Return only JSON with exactly one key, "sceneMetadata", containing exactly 10 objects.
Every object must include:
- "label": an intentional 2-5 word archival tag
- "headline": an intentional 2-5 word phrase, never copied narration fragments
- "sceneType": one of dossier, timeline, stat, route, quote
- "factIds": IDs supporting any date, year, or metric shown (use [] only when none)
- "highlightWords": zero or more single words copied from the narration

Optional fields: "metric" (only a real numeric value stated in one of factIds),
"year" (only when supported by a mapped fact), and "date" (only when supported by a
mapped fact). A stat scene must include a numeric metric. Include the exact numeric
value in metric and in its supporting fact claim. Never use placeholders or transcript
fragments as labels/headlines. Do not add any other keys."""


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
    topic: ScriptTopic = {
        "title": _required_text(strategist_response["title"], "Strategist.title"),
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
    narration = validate_narration(writer_response["narration"], facts, topic["hook"])

    director_response = _response_object(
        _generate_json(
            client,
            model,
            "Director",
            _director_prompt(topic, facts, narration),
        ),
        "Director",
        {"sceneMetadata"},
    )
    return validate_script_document(
        {
            "topic": topic,
            "facts": facts,
            "narration": narration,
            "sceneMetadata": director_response["sceneMetadata"],
        }
    )


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Generate and validate a sourced documentary script with Gemini."
    )
    parser.add_argument("--topic-hint", help="optional subject for the Strategist")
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
        used_topics = _read_used_topics()
        from google import genai

        client = genai.Client(api_key=_load_api_key())
        script = generate_script(
            client,
            args.model,
            style_guide,
            used_topics,
            args.topic_hint,
        )
        destination = args.output.resolve()
        destination.parent.mkdir(parents=True, exist_ok=True)
        destination.write_text(
            json.dumps(script, indent=2, ensure_ascii=False, allow_nan=False) + "\n",
            encoding="utf-8",
        )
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
