"""Strict, API-independent validation for generated documentary scripts."""
from __future__ import annotations

import re
from typing import Literal, NotRequired, TypeGuard, TypedDict
from urllib.parse import urlparse

SCENE_TYPES = {"dossier", "timeline", "stat", "route", "quote"}
EXPECTED_SCENE_COUNT = 10
CharacterOutfit = Literal[
    "finance_suit", "tech_turtleneck", "history_coat", "editorial_casual"
]
CharacterPose = Literal["explaining", "serious", "analytical"]
CHARACTER_OUTFITS: frozenset[CharacterOutfit] = frozenset({
    "finance_suit",
    "tech_turtleneck",
    "history_coat",
    "editorial_casual",
})
CHARACTER_POSES: frozenset[CharacterPose] = frozenset({
    "explaining",
    "serious",
    "analytical",
})

_NUMBER_WORDS = {
    "zero", "one", "two", "three", "four", "five", "six", "seven", "eight",
    "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen",
    "sixteen", "seventeen", "eighteen", "nineteen", "twenty", "thirty",
    "forty", "fifty", "sixty", "seventy", "eighty", "ninety", "hundred",
    "thousand", "million", "billion", "first", "second", "third",
}
_MONTHS = {
    "january", "february", "march", "april", "june",
    "july", "august", "september", "october", "november", "december",
}
_SENTENCE_STARTERS = {
    "a", "an", "and", "as", "at", "after", "before", "but", "by", "for",
    "from", "he", "here", "i", "in", "it", "now", "on", "or", "she",
    "that", "the", "these", "they", "this", "those", "to", "we", "when",
    "while", "with", "yet",
}


class ScriptTopic(TypedDict):
    title: str
    hook: str


class DirectorCharacter(TypedDict):
    outfit: CharacterOutfit
    pose: CharacterPose


class ScriptFact(TypedDict):
    id: str
    claim: str
    sourceUrl: str
    verified: bool


class NarrationSentence(TypedDict):
    sentence: str
    factual: bool
    factIds: list[str]


class DirectorScene(TypedDict):
    label: str
    headline: str
    sceneType: str
    factIds: list[str]
    highlightWords: list[str]
    metric: NotRequired[str]
    year: NotRequired[int | str]
    date: NotRequired[str]


class ScriptDocument(TypedDict):
    topic: ScriptTopic
    character: DirectorCharacter
    facts: list[ScriptFact]
    narration: list[NarrationSentence]
    sceneMetadata: list[DirectorScene]


def _object(value: object, path: str) -> dict[str, object]:
    if not isinstance(value, dict) or not all(isinstance(key, str) for key in value):
        raise ValueError(f"{path} must be a JSON object")
    return value


def _exact_keys(
    value: dict[str, object],
    required: set[str],
    optional: set[str],
    path: str,
) -> None:
    missing = required - value.keys()
    extra = value.keys() - required - optional
    if missing:
        raise ValueError(f"{path} is missing keys: {', '.join(sorted(missing))}")
    if extra:
        raise ValueError(f"{path} has unsupported keys: {', '.join(sorted(extra))}")


def _string(value: object, path: str) -> str:
    if not isinstance(value, str) or not value.strip():
        raise ValueError(f"{path} must be a non-empty string")
    return value.strip()


def _string_list(value: object, path: str, *, allow_empty: bool) -> list[str]:
    if not isinstance(value, list) or not all(isinstance(item, str) for item in value):
        raise ValueError(f"{path} must be an array of strings")
    result = [item.strip() for item in value]
    if any(not item for item in result):
        raise ValueError(f"{path} must not contain empty strings")
    if not allow_empty and not result:
        raise ValueError(f"{path} must contain at least one item")
    return result


def _is_character_outfit(value: str) -> TypeGuard[CharacterOutfit]:
    return value in CHARACTER_OUTFITS


def _is_character_pose(value: str) -> TypeGuard[CharacterPose]:
    return value in CHARACTER_POSES


def validate_character(value: object, path: str = "character") -> DirectorCharacter:
    character = _object(value, path)
    _exact_keys(character, {"outfit", "pose"}, set(), path)
    outfit = _string(character["outfit"], f"{path}.outfit")
    pose = _string(character["pose"], f"{path}.pose")
    if not _is_character_outfit(outfit):
        raise ValueError(
            f"{path}.outfit must be one of {', '.join(sorted(CHARACTER_OUTFITS))}"
        )
    if not _is_character_pose(pose):
        raise ValueError(
            f"{path}.pose must be one of {', '.join(sorted(CHARACTER_POSES))}"
        )
    return {"outfit": outfit, "pose": pose}


def is_specific_page_url(value: str) -> bool:
    parsed = urlparse(value)
    return (
        parsed.scheme == "https"
        and bool(parsed.netloc)
        and bool(parsed.path.strip("/"))
        and parsed.username is None
        and parsed.password is None
    )


def sentence_has_specific_detail(sentence: str) -> bool:
    """Conservatively catch numeric, date, and capitalized proper-name mentions."""
    if re.search(r"\d", sentence):
        return True

    words = re.findall(r"[A-Za-zÀ-ÖØ-öø-ÿ]+", sentence)
    if any(word.casefold() in _NUMBER_WORDS | _MONTHS for word in words):
        return True
    if re.search(r"\b(?:[A-Z]\.){2,}", sentence):
        return True

    for index, word in enumerate(words):
        if word.isupper() and len(word) > 1:
            return True
        if word[0].isupper():
            if index == 0 and word.casefold() in _SENTENCE_STARTERS:
                continue
            return True
    return False


def _contains_multiple_sentences(sentence: str) -> bool:
    without_abbreviations = re.sub(
        r"\b(?:Mr|Mrs|Ms|Dr|Prof|St|U\.S|U\.K|e\.g|i\.e)\.",
        "",
        sentence,
        flags=re.IGNORECASE,
    )
    return bool(re.search(r"[.!?][\"')\]]*\s+\S", without_abbreviations))


def validate_facts(value: object) -> list[ScriptFact]:
    if not isinstance(value, list) or not 3 <= len(value) <= 6:
        raise ValueError("facts must contain 3-6 sourced claims")

    facts: list[ScriptFact] = []
    seen_ids: set[str] = set()
    for index, raw_fact in enumerate(value):
        path = f"facts[{index}]"
        fact = _object(raw_fact, path)
        _exact_keys(fact, {"id", "claim", "sourceUrl", "verified"}, set(), path)
        fact_id = _string(fact["id"], f"{path}.id")
        claim = _string(fact["claim"], f"{path}.claim")
        source_url = _string(fact["sourceUrl"], f"{path}.sourceUrl")
        verified = fact["verified"]
        if not re.fullmatch(r"F[1-9]\d*", fact_id):
            raise ValueError(f"{path}.id must use the form F1, F2, ...")
        if fact_id in seen_ids:
            raise ValueError(f"duplicate fact id: {fact_id}")
        if len(claim) < 10:
            raise ValueError(f"{path}.claim is too short to be a useful fact")
        if not is_specific_page_url(source_url):
            raise ValueError(
                f"{path}.sourceUrl must be an HTTPS page URL, not a bare domain"
            )
        if verified is not True:
            raise ValueError(f"{path}.verified must be true after the fact-check stage")
        seen_ids.add(fact_id)
        facts.append(
            {
                "id": fact_id,
                "claim": claim,
                "sourceUrl": source_url,
                "verified": True,
            }
        )
    return facts


def _validate_fact_ids(value: object, valid_ids: set[str], path: str) -> list[str]:
    fact_ids = _string_list(value, path, allow_empty=True)
    if len(set(fact_ids)) != len(fact_ids):
        raise ValueError(f"{path} must not repeat fact ids")
    unknown = set(fact_ids) - valid_ids
    if unknown:
        raise ValueError(f"{path} references unknown facts: {', '.join(sorted(unknown))}")
    return fact_ids


def validate_narration(
    value: object,
    facts: list[ScriptFact],
    hook: str,
) -> list[NarrationSentence]:
    if not isinstance(value, list) or not value:
        raise ValueError("narration must be a non-empty array of sentence objects")

    valid_ids = {fact["id"] for fact in facts}
    narration: list[NarrationSentence] = []
    for index, raw_sentence in enumerate(value):
        path = f"narration[{index}]"
        sentence_data = _object(raw_sentence, path)
        _exact_keys(sentence_data, {"sentence", "factual", "factIds"}, set(), path)
        sentence = _string(sentence_data["sentence"], f"{path}.sentence")
        if "\n" in sentence or _contains_multiple_sentences(sentence):
            raise ValueError(f"{path}.sentence must contain exactly one sentence")
        factual = sentence_data["factual"]
        if not isinstance(factual, bool):
            raise ValueError(f"{path}.factual must be a boolean")
        fact_ids = _validate_fact_ids(sentence_data["factIds"], valid_ids, f"{path}.factIds")
        has_specific_detail = sentence_has_specific_detail(sentence)
        if has_specific_detail and not fact_ids:
            raise ValueError(
                f"{path} contains a number, date, or name but has no mapped fact id"
            )
        if factual and not fact_ids:
            raise ValueError(f"{path} is factual but has no mapped fact id")
        if has_specific_detail and not factual:
            raise ValueError(f"{path} contains a number, date, or name but is marked non-factual")
        narration.append(
            {"sentence": sentence, "factual": factual, "factIds": fact_ids}
        )

    normalized_hook = re.sub(r"\W+", " ", hook.casefold()).strip()
    first_sentence = re.sub(r"\W+", " ", narration[0]["sentence"].casefold()).strip()
    if normalized_hook not in first_sentence:
        raise ValueError("the first narration sentence must contain the strategist's hook")
    if not narration[0]["factIds"]:
        raise ValueError("the opening hook must map to at least one fact id")
    return narration


def _metric_is_supported(metric: str, fact_ids: list[str], facts_by_id: dict[str, ScriptFact]) -> bool:
    metric_numbers = {
        number.replace(",", "")
        for number in re.findall(r"\d[\d,]*(?:\.\d+)?", metric)
    }
    if not metric_numbers:
        return False
    supported_numbers: set[str] = set()
    for fact_id in fact_ids:
        fact_numbers = {
            number.replace(",", "")
            for number in re.findall(r"\d[\d,]*(?:\.\d+)?", facts_by_id[fact_id]["claim"])
        }
        supported_numbers.update(fact_numbers)
    return metric_numbers <= supported_numbers


def _validate_scene_metadata(
    value: object,
    facts: list[ScriptFact],
    narration: list[NarrationSentence],
) -> list[DirectorScene]:
    if not isinstance(value, list) or len(value) != EXPECTED_SCENE_COUNT:
        raise ValueError(
            f"sceneMetadata must contain exactly {EXPECTED_SCENE_COUNT} visual beats"
        )

    facts_by_id = {fact["id"]: fact for fact in facts}
    valid_ids = set(facts_by_id)
    narration_words = {
        word.casefold()
        for sentence in narration
        for word in re.findall(r"[\w'-]+", sentence["sentence"])
    }
    allowed = {
        "label", "headline", "sceneType", "factIds", "highlightWords",
        "metric", "year", "date",
    }
    scenes: list[DirectorScene] = []
    for index, raw_scene in enumerate(value):
        path = f"sceneMetadata[{index}]"
        scene = _object(raw_scene, path)
        _exact_keys(
            scene,
            {"label", "headline", "sceneType", "factIds", "highlightWords"},
            allowed,
            path,
        )
        label = _string(scene["label"], f"{path}.label")
        headline = _string(scene["headline"], f"{path}.headline")
        if not 2 <= len(label.split()) <= 5:
            raise ValueError(f"{path}.label must be 2-5 words")
        if not 2 <= len(headline.split()) <= 5:
            raise ValueError(f"{path}.headline must be 2-5 words")
        scene_type = scene["sceneType"]
        if not isinstance(scene_type, str) or scene_type not in SCENE_TYPES:
            raise ValueError(f"{path}.sceneType must be one of {', '.join(sorted(SCENE_TYPES))}")
        fact_ids = _validate_fact_ids(scene["factIds"], valid_ids, f"{path}.factIds")
        highlight_words = _string_list(
            scene["highlightWords"], f"{path}.highlightWords", allow_empty=True
        )
        for word in highlight_words:
            normalized = re.sub(r"^[^\w'-]+|[^\w'-]+$", "", word).casefold()
            if not normalized or any(char.isspace() for char in normalized):
                raise ValueError(f"{path}.highlightWords entries must be single words")
            if normalized not in narration_words:
                raise ValueError(
                    f"{path}.highlightWords contains {word!r}, which is absent from narration"
                )

        normalized_scene: DirectorScene = {
            "label": label,
            "headline": headline,
            "sceneType": scene_type,
            "factIds": fact_ids,
            "highlightWords": highlight_words,
        }
        metric = scene.get("metric")
        if metric is not None:
            metric_text = _string(metric, f"{path}.metric")
            if not re.search(r"\d", metric_text):
                raise ValueError(f"{path}.metric must contain a numeric value")
            if not fact_ids or not _metric_is_supported(metric_text, fact_ids, facts_by_id):
                raise ValueError(f"{path}.metric must match a numeric value in a mapped fact")
            normalized_scene["metric"] = metric_text
        elif scene_type == "stat":
            raise ValueError(f"{path} is a stat scene but has no sourced numeric metric")

        year = scene.get("year")
        if year is not None:
            if isinstance(year, bool) or not isinstance(year, (int, str)) or not str(year).strip():
                raise ValueError(f"{path}.year must be a non-empty integer or string")
            year_token = str(year)
            if not fact_ids or not any(
                year_token in facts_by_id[fact_id]["claim"] for fact_id in fact_ids
            ):
                raise ValueError(f"{path}.year must appear in a mapped fact")
            normalized_scene["year"] = year
        date = scene.get("date")
        if date is not None:
            date_text = _string(date, f"{path}.date")
            date_tokens = {
                token.casefold()
                for token in re.findall(r"[\w'-]+", date_text)
                if len(token) > 1
            }
            if not fact_ids or not any(
                date_tokens.intersection(
                    token.casefold()
                    for token in re.findall(r"[\w'-]+", facts_by_id[fact_id]["claim"])
                )
                for fact_id in fact_ids
            ):
                raise ValueError(f"{path}.date must be supported by a mapped fact")
            normalized_scene["date"] = date_text
        scenes.append(normalized_scene)
    return scenes


def validate_script_document(value: object) -> ScriptDocument:
    document = _object(value, "script")
    _exact_keys(
        document,
        {"topic", "character", "facts", "narration", "sceneMetadata"},
        set(),
        "script",
    )

    topic_data = _object(document["topic"], "topic")
    _exact_keys(topic_data, {"title", "hook"}, set(), "topic")
    topic = {
        "title": _string(topic_data["title"], "topic.title"),
        "hook": _string(topic_data["hook"], "topic.hook"),
    }
    character = validate_character(document["character"])
    facts = validate_facts(document["facts"])
    narration = validate_narration(document["narration"], facts, topic["hook"])
    scenes = _validate_scene_metadata(document["sceneMetadata"], facts, narration)
    return {
        "topic": topic,
        "character": character,
        "facts": facts,
        "narration": narration,
        "sceneMetadata": scenes,
    }


def renderer_scene_metadata(scenes: list[DirectorScene]) -> list[dict[str, object]]:
    renderer_fields = {"label", "headline", "sceneType", "metric", "year", "date"}
    return [
        {key: value for key, value in scene.items() if key in renderer_fields}
        for scene in scenes
    ]


def default_scene_metadata(scene_count: int) -> list[dict[str, object]]:
    defaults = (
        {"label": "OPENING FILE", "headline": "A story takes shape", "sceneType": "dossier"},
        {"label": "THE TIMELINE", "headline": "Events shift the balance", "sceneType": "timeline"},
        {"label": "STRATEGIC MAP", "headline": "Choices alter the route", "sceneType": "route"},
        {"label": "THE CONSEQUENCE", "headline": "Small decisions compound over time", "sceneType": "quote"},
        {"label": "THE RECORD", "headline": "Evidence puts events in context", "sceneType": "dossier"},
    )
    if scene_count <= 0:
        raise ValueError("scene count must be positive")
    return [dict(defaults[index % len(defaults)]) for index in range(scene_count)]
