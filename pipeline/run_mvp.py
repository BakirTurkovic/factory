"""Run the minimal narration-to-timeline pipeline.

Full run:
    python pipeline/run_mvp.py

Custom, pre-verified script:
    python pipeline/run_mvp.py --text "..." --fact "..." --source-url https://... --fact-verified

Contract-only sample (does not call TTS or Whisper):
    python pipeline/run_mvp.py --sample
"""
from __future__ import annotations

import argparse
import json
import re
import shutil
import sys
from pathlib import Path
from typing import NotRequired, TypedDict
from urllib.parse import urlparse

if __package__:
    from .audio_pipeline import (
        DEFAULT_RATE,
        DEFAULT_VOICE,
        FPS,
        align_words,
        extract_audio_energy,
        generate_tts,
    )
    from .build_timeline import (
        ROOT,
        duration_to_frames,
        sample_inputs,
        write_and_validate,
    )
else:
    from audio_pipeline import DEFAULT_RATE, DEFAULT_VOICE, FPS, align_words, extract_audio_energy, generate_tts
    from build_timeline import ROOT, duration_to_frames, sample_inputs, write_and_validate

DEFAULT_SCRIPT = (
    "In 2017, researchers introduced the Transformer, a sequence model based on attention "
    "rather than recurrence or convolution. Recurrent networks process tokens step by step. "
    "The Transformer instead uses self-attention, letting each token combine information from "
    "other positions. The original paper tested it on English-to-German and English-to-French "
    "machine translation. Researchers reported strong results and more parallelizable training "
    "than recurrent models. That lets the model process many positions at once. Attention is a "
    "mathematical way to mix information between tokens; it does not mean an AI understands like "
    "a person. The paper's key contribution was an architecture that relied on attention instead "
    "of recurrence and convolution. This gave researchers a different way to model sequences "
    "and a practical path to more parallel computation. The central shift is simple: instead of "
    "moving information token by token, the network lets positions look across the sequence and "
    "combine useful context."
)
DEFAULT_FACT = (
    "The 2017 Transformer paper proposed a sequence model based solely on attention, "
    "without recurrence or convolutions, and demonstrated it on English-German and "
    "English-French translation."
)
DEFAULT_SOURCE_URL = "https://arxiv.org/abs/1706.03762"
VOICE_PATH = ROOT / "temp" / "voice.mp3"
PUBLIC_AUDIO_PATH = ROOT / "studio" / "public" / "narration.mp3"
TIMELINE_PATH = ROOT / "temp" / "timeline.json"
REMOTION_PROPS_PATH = ROOT / "temp" / "remotion_props.json"
ACCENT_COLOR = "#D97706"
BREATHING_ROOM_SECONDS = 0.5
LAYOUTS = ("three_hero", "split_info", "big_number")
BACKGROUNDS = ("#0B0D10", "#101216", "#0B0D10")
CAMERA_MOVES = ("push_in", "pan", "pull_out")
SCENE_TYPES = {"dossier", "timeline", "stat", "route", "quote"}
DEFAULT_SCENE_CARDS = (
    {"label": "OPENING FILE", "headline": "A story takes shape", "sceneType": "dossier"},
    {"label": "THE TIMELINE", "headline": "Events shift the balance", "sceneType": "timeline"},
    {"label": "STRATEGIC MAP", "headline": "Choices alter the route", "sceneType": "route"},
    {"label": "THE CONSEQUENCE", "headline": "Small decisions compound over time", "sceneType": "quote"},
    {"label": "THE RECORD", "headline": "Evidence puts events in context", "sceneType": "dossier"},
)


class SceneMetadata(TypedDict):
    label: str
    headline: str
    sceneType: str
    metric: NotRequired[str]
    year: NotRequired[int | str]
    date: NotRequired[str]


def _write_remotion_props(
    audio_energy: list[float],
    audio_available: bool,
    scene_metadata: list[SceneMetadata],
) -> None:
    timeline = json.loads(TIMELINE_PATH.read_text(encoding="utf-8"))
    REMOTION_PROPS_PATH.write_text(
        json.dumps(
            {
                "timeline": timeline,
                "audioEnergy": audio_energy,
                "audioAvailable": audio_available,
                "sceneMetadata": scene_metadata,
            },
            indent=2,
            ensure_ascii=False,
            allow_nan=False,
        )
        + "\n",
        encoding="utf-8",
    )


def _scene_segments(duration_frames: int, scene_count: int | None = None) -> list[dict[str, object]]:
    """Partition the full duration into continuous 4–7 second visual beats."""
    if scene_count is None:
        scene_count = max(1, round(duration_frames / (FPS * 5.5)))
    if scene_count <= 0:
        raise ValueError("scene count must be positive")
    base_duration, extra_frames = divmod(duration_frames, scene_count)
    scenes: list[dict[str, object]] = []
    start_frame = 0
    for index in range(scene_count):
        scene_duration = base_duration + (1 if index < extra_frames else 0)
        if not 4 * FPS <= scene_duration <= 7 * FPS:
            raise ValueError(
                f"scene {index + 1} would last {scene_duration / FPS:.2f}s; "
                "scene beats must be 4-7 seconds"
            )
        scenes.append(
            {
                "id": index + 1,
                "startFrame": start_frame,
                "durationFrames": scene_duration,
                "layout": LAYOUTS[index % len(LAYOUTS)],
                "visual": {
                    "type": "color",
                    "ref": BACKGROUNDS[index % len(BACKGROUNDS)],
                },
                "camera": {
                    "move": CAMERA_MOVES[index % len(CAMERA_MOVES)],
                    "zoomFrom": 1.0,
                    "zoomTo": 1.06,
                    "shake": 0,
                },
            }
        )
        start_frame += scene_duration
    return scenes


def _validate_scene_metadata(value: object, index: int) -> SceneMetadata:
    if not isinstance(value, dict):
        raise ValueError(f"scene metadata item {index + 1} must be an object")
    allowed = {"label", "headline", "sceneType", "metric", "year", "date"}
    extra = set(value) - allowed
    if extra:
        raise ValueError(
            f"scene metadata item {index + 1} has unsupported fields: {', '.join(sorted(extra))}"
        )
    required = ("label", "headline", "sceneType")
    if any(key not in value for key in required):
        raise ValueError(
            f"scene metadata item {index + 1} requires label, headline, and sceneType"
        )

    label = value["label"]
    headline = value["headline"]
    scene_type = value["sceneType"]
    if not isinstance(label, str) or not isinstance(headline, str):
        raise ValueError(f"scene metadata item {index + 1} label and headline must be strings")
    if not 2 <= len(label.split()) <= 5:
        raise ValueError(f"scene metadata item {index + 1} label must be 2-5 words")
    if not 2 <= len(headline.split()) <= 5:
        raise ValueError(f"scene metadata item {index + 1} headline must be 2-5 words")
    if not isinstance(scene_type, str) or scene_type not in SCENE_TYPES:
        raise ValueError(
            f"scene metadata item {index + 1} sceneType must be one of "
            f"{', '.join(sorted(SCENE_TYPES))}"
        )

    normalized: SceneMetadata = {
        "label": label.strip(),
        "headline": headline.strip(),
        "sceneType": scene_type,
    }
    metric = value.get("metric")
    if metric is not None:
        if not isinstance(metric, str) or not re.search(r"\d", metric):
            raise ValueError(f"scene metadata item {index + 1} metric must contain a real number")
        normalized["metric"] = metric.strip()
    if scene_type == "stat" and "metric" not in normalized:
        raise ValueError(f"scene metadata item {index + 1} stat scenes require a numeric metric")
    year = value.get("year")
    if year is not None:
        if isinstance(year, bool) or not isinstance(year, (int, str)):
            raise ValueError(f"scene metadata item {index + 1} year must be an integer or string")
        normalized["year"] = year
    date = value.get("date")
    if date is not None:
        if not isinstance(date, str) or not date.strip():
            raise ValueError(f"scene metadata item {index + 1} date must be a non-empty string")
        normalized["date"] = date.strip()
    return normalized


def _scene_metadata(scene_count: int, metadata_path: Path | None) -> list[SceneMetadata]:
    if scene_count <= 0:
        raise ValueError("scene metadata must contain at least one scene")
    if metadata_path is None:
        defaults = DEFAULT_SCENE_CARDS
        return [
            _validate_scene_metadata(defaults[index % len(defaults)], index)
            for index in range(scene_count)
        ]

    value = json.loads(metadata_path.read_text(encoding="utf-8"))
    if not isinstance(value, list):
        raise ValueError("scene metadata file must contain a JSON array")
    if not value:
        raise ValueError("scene metadata file must contain at least one scene")
    if len(value) != scene_count:
        raise ValueError(
            f"scene metadata has {len(value)} entries but the timeline requires {scene_count}"
        )
    return [_validate_scene_metadata(item, index) for index, item in enumerate(value)]


def _normalize_source_url(source: str) -> str:
    candidate = source.strip()
    if not candidate:
        raise ValueError("fact source must not be empty")
    if "://" not in candidate:
        candidate = f"https://{candidate}"
    parsed = urlparse(candidate)
    if parsed.scheme not in {"http", "https"} or not parsed.netloc:
        raise ValueError(f"invalid fact source URL: {source!r}")
    return candidate


def _fact_for_run(
    parser: argparse.ArgumentParser,
    text_was_supplied: bool,
    fact: str | None,
    source_url: str | None,
    fact_verified: bool,
) -> dict[str, object]:
    if not text_was_supplied and fact is None and source_url is None and not fact_verified:
        return {"claim": DEFAULT_FACT, "sourceUrl": DEFAULT_SOURCE_URL, "verified": True}
    if not fact or not source_url or not fact_verified:
        parser.error(
            "custom narration requires --fact, --source-url, and --fact-verified"
        )
    try:
        normalized_source = _normalize_source_url(source_url)
    except ValueError as error:
        parser.error(str(error))
    if not fact.strip():
        parser.error("--fact must not be empty")
    return {"claim": fact.strip(), "sourceUrl": normalized_source, "verified": True}


def main() -> int:
    parser = argparse.ArgumentParser(description="Generate audio, captions, energy, and a timeline.")
    source = parser.add_mutually_exclusive_group()
    source.add_argument("--sample", action="store_true", help="build the sample timeline without TTS")
    source.add_argument("--text", help="custom English narration script")
    parser.add_argument("--fact", help="verified claim represented by custom narration")
    parser.add_argument("--source-url", "--source", dest="source_url", help="source URL for the verified claim")
    parser.add_argument(
        "--fact-verified",
        action="store_true",
        help="attest that the supplied custom claim has been verified",
    )
    parser.add_argument(
        "--scene-metadata",
        type=Path,
        help="JSON array of curated scene labels, headlines, and optional metadata",
    )
    parser.add_argument("--title", help="video title (defaults to a generic documentary title)")
    parser.add_argument("--voice", default=DEFAULT_VOICE, help="Edge TTS voice name")
    parser.add_argument("--rate", default=DEFAULT_RATE, help="Edge TTS speaking rate (default +4%%)")
    parser.add_argument("--model-size", default="base", help="faster-whisper model size")
    args = parser.parse_args()

    try:
        if args.sample:
            result = write_and_validate(sample_inputs(), TIMELINE_PATH)
            if result == 0:
                sample_timeline = json.loads(TIMELINE_PATH.read_text(encoding="utf-8"))
                sample_scene_count = len(sample_timeline["scenes"])
                _write_remotion_props(
                    [],
                    audio_available=False,
                    scene_metadata=_scene_metadata(sample_scene_count, args.scene_metadata),
                )
            return result

        text = args.text if args.text is not None else DEFAULT_SCRIPT
        fact = _fact_for_run(
            parser,
            text_was_supplied=args.text is not None,
            fact=args.fact,
            source_url=args.source_url,
            fact_verified=args.fact_verified,
        )
        duration_seconds = generate_tts(text, str(VOICE_PATH), args.voice, args.rate)
        timeline_duration_seconds = duration_seconds + BREATHING_ROOM_SECONDS
        duration_frames = duration_to_frames(timeline_duration_seconds)
        if not 1350 <= duration_frames <= 1950:
            raise ValueError(
                f"narration plus breathing room is {timeline_duration_seconds:.2f}s, "
                "outside the 45-65s timeline limit; adjust the script length"
            )
        PUBLIC_AUDIO_PATH.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(VOICE_PATH, PUBLIC_AUDIO_PATH)
        captions = align_words(str(VOICE_PATH), args.model_size)
        energy = extract_audio_energy(str(VOICE_PATH), FPS)
        if not captions:
            raise ValueError("Whisper did not return any word-level captions")
        scene_count = (
            len(json.loads(args.scene_metadata.read_text(encoding="utf-8")))
            if args.scene_metadata is not None
            else max(1, round(duration_frames / (FPS * 5.5)))
        )
        scene_metadata = _scene_metadata(scene_count, args.scene_metadata)

        timeline_inputs: dict[str, object] = {
            "meta": {
                "title": args.title or "Documentary: A closer look",
                "language": "en",
                "fps": FPS,
                "width": 1080,
                "height": 1920,
                "accentColor": ACCENT_COLOR,
            },
            "audio": {
                "voiceover": "narration.mp3",
                "durationSeconds": timeline_duration_seconds,
            },
            "facts": [fact],
            "scenes": _scene_segments(duration_frames, scene_count),
            "captions": captions,
            "disclosure": {"syntheticMedia": True},
        }
        print(
            f"Audio: {duration_seconds:.3f}s; timeline: {timeline_duration_seconds:.3f}s; "
            f"aligned words: {len(captions)}; energy frames: {len(energy)}"
        )
        result = write_and_validate(timeline_inputs, TIMELINE_PATH)
        if result == 0:
            _write_remotion_props(
                energy,
                audio_available=True,
                scene_metadata=scene_metadata,
            )
        return result
    except ModuleNotFoundError as error:
        print(
            f"FAIL: missing dependency {error.name!r}; install pipeline/requirements.txt",
            file=sys.stderr,
        )
        return 1
    except (OSError, ValueError) as error:
        print(f"FAIL: MVP pipeline stopped: {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
