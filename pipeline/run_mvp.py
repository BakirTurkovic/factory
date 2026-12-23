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
import shutil
import sys
from pathlib import Path
from urllib.parse import urlparse

if __package__:
    from .audio_pipeline import (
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
    from audio_pipeline import DEFAULT_VOICE, FPS, align_words, extract_audio_energy, generate_tts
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
ACCENT_COLOR = "#38BDF8"
BREATHING_ROOM_SECONDS = 0.5
LAYOUTS = ("three_hero", "split_info", "big_number")
BACKGROUNDS = ("#0B0B0F", "#14141C", "#0B0B0F")
CAMERA_MOVES = ("push_in", "pan", "pull_out")


def _write_remotion_props(audio_energy: list[float], audio_available: bool) -> None:
    timeline = json.loads(TIMELINE_PATH.read_text(encoding="utf-8"))
    REMOTION_PROPS_PATH.write_text(
        json.dumps(
            {
                "timeline": timeline,
                "audioEnergy": audio_energy,
                "audioAvailable": audio_available,
            },
            indent=2,
            ensure_ascii=False,
            allow_nan=False,
        )
        + "\n",
        encoding="utf-8",
    )


def _scene_segments(duration_frames: int) -> list[dict[str, object]]:
    """Split the full timeline into continuous shots averaging 5.5 seconds."""
    scene_count = max(1, round(duration_frames / (FPS * 5.5)))
    base_duration, extra_frames = divmod(duration_frames, scene_count)
    scenes: list[dict[str, object]] = []
    start_frame = 0
    for index in range(scene_count):
        scene_duration = base_duration + (1 if index < extra_frames else 0)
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
                    "zoomTo": 1.08,
                    "shake": 0,
                },
            }
        )
        start_frame += scene_duration
    return scenes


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


def _derive_title(text: str) -> str:
    words = text.split()
    title = " ".join(words[:8]).strip(" .,;:")
    if len(words) > 8:
        title += "..."
    return title


def _fact_for_run(
    parser: argparse.ArgumentParser,
    text_was_supplied: bool,
    fact: str | None,
    source: str | None,
) -> dict[str, object]:
    if not text_was_supplied and fact is None and source is None:
        return {"claim": DEFAULT_FACT, "sourceUrl": DEFAULT_SOURCE_URL, "verified": True}
    if not fact or not source:
        parser.error(
            "custom narration or facts require both --fact and --source"
        )
    try:
        source_url = _normalize_source_url(source)
    except ValueError as error:
        parser.error(str(error))
    return {"claim": fact.strip(), "sourceUrl": source_url, "verified": True}


def main() -> int:
    parser = argparse.ArgumentParser(description="Generate audio, captions, energy, and a timeline.")
    source = parser.add_mutually_exclusive_group()
    source.add_argument("--sample", action="store_true", help="build the sample timeline without TTS")
    source.add_argument("--text", help="custom English narration script")
    parser.add_argument("--fact", help="verified claim represented by custom narration")
    parser.add_argument("--source", "--source-url", dest="source", help="source URL for the verified claim")
    parser.add_argument("--title", help="video title (defaults to the opening words of the script)")
    parser.add_argument("--voice", default=DEFAULT_VOICE, help="Edge TTS voice name")
    parser.add_argument("--model-size", default="base", help="faster-whisper model size")
    args = parser.parse_args()

    try:
        if args.sample:
            result = write_and_validate(sample_inputs(), TIMELINE_PATH)
            if result == 0:
                _write_remotion_props([], audio_available=False)
            return result

        text = args.text if args.text is not None else DEFAULT_SCRIPT
        fact = _fact_for_run(
            parser,
            text_was_supplied=args.text is not None,
            fact=args.fact,
            source=args.source,
        )
        duration_seconds = generate_tts(text, str(VOICE_PATH), args.voice)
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

        timeline_inputs: dict[str, object] = {
            "meta": {
                "title": args.title or _derive_title(text),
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
            "scenes": _scene_segments(duration_frames),
            "captions": captions,
            "disclosure": {"syntheticMedia": True},
        }
        print(
            f"Audio: {duration_seconds:.3f}s; timeline: {timeline_duration_seconds:.3f}s; "
            f"aligned words: {len(captions)}; energy frames: {len(energy)}"
        )
        result = write_and_validate(timeline_inputs, TIMELINE_PATH)
        if result == 0:
            _write_remotion_props(energy, audio_available=True)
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
