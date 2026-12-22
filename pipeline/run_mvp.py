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
import sys
from pathlib import Path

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
    "In 2017, researchers introduced the Transformer, an architecture for sequence tasks "
    "based on attention rather than recurrence or convolution. A recurrent network processes "
    "tokens step by step, while attention allows a token to combine information from other "
    "positions. In the Transformer, self-attention computes how strongly positions should use "
    "one another's information. The original paper tested the model on machine translation, "
    "including English-to-German and English-to-French benchmarks. It reported high translation "
    "quality and a more parallelizable training process than recurrent networks. Parallelization "
    "matters because multiple sequence positions can be processed together instead of waiting "
    "for each earlier step. This does not mean an AI understands a sentence as a person does; "
    "attention is a mathematical operation that mixes information between tokens. The paper's "
    "central contribution was a different architecture for sequence modeling: it removed "
    "recurrence and convolution and relied on attention mechanisms. One change to how a network "
    "connects words created a new option for language-processing systems."
)
DEFAULT_FACT = (
    "The 2017 Transformer paper proposed a sequence model based solely on attention, "
    "without recurrence or convolutions, and demonstrated it on English-German and "
    "English-French translation."
)
DEFAULT_SOURCE_URL = "https://arxiv.org/abs/1706.03762"
VOICE_PATH = ROOT / "temp" / "voice.mp3"
TIMELINE_PATH = ROOT / "temp" / "timeline.json"
REMOTION_PROPS_PATH = ROOT / "temp" / "remotion_props.json"
ACCENT_COLOR = "#FF6B00"
LAYOUTS = ("three_hero", "split_info", "big_number")
BACKGROUNDS = ("#0B0B0F", "#14141C", "#0B0B0F")
CAMERA_MOVES = ("push_in", "pan", "pull_out")


def _write_remotion_props(audio_energy: list[float]) -> None:
    timeline = json.loads(TIMELINE_PATH.read_text(encoding="utf-8"))
    REMOTION_PROPS_PATH.write_text(
        json.dumps(
            {"timeline": timeline, "audioEnergy": audio_energy},
            indent=2,
            ensure_ascii=False,
            allow_nan=False,
        )
        + "\n",
        encoding="utf-8",
    )


def _scene_segments(duration_frames: int) -> list[dict[str, object]]:
    """Split the audio into continuous shots averaging 2.5 seconds each."""
    scene_count = max(1, round(duration_frames / 75))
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
            "custom narration requires --fact, --source-url, and --fact-verified "
            "so its claim is sourced and explicitly attested"
        )
    return {"claim": fact, "sourceUrl": source_url, "verified": True}


def main() -> int:
    parser = argparse.ArgumentParser(description="Generate audio, captions, energy, and a timeline.")
    source = parser.add_mutually_exclusive_group()
    source.add_argument("--sample", action="store_true", help="build the sample timeline without TTS")
    source.add_argument("--text", help="custom English narration script")
    parser.add_argument("--fact", help="verified claim represented by custom narration")
    parser.add_argument("--source-url", help="source URL for the custom verified claim")
    parser.add_argument(
        "--fact-verified",
        action="store_true",
        help="attest that the supplied custom claim has been verified",
    )
    parser.add_argument("--voice", default=DEFAULT_VOICE, help="Edge TTS voice name")
    parser.add_argument("--model-size", default="base", help="faster-whisper model size")
    args = parser.parse_args()

    try:
        if args.sample:
            result = write_and_validate(sample_inputs(), TIMELINE_PATH)
            if result == 0:
                _write_remotion_props([])
            return result

        text = args.text if args.text is not None else DEFAULT_SCRIPT
        fact = _fact_for_run(
            parser,
            text_was_supplied=args.text is not None,
            fact=args.fact,
            source_url=args.source_url,
            fact_verified=args.fact_verified,
        )
        duration_seconds = generate_tts(text, str(VOICE_PATH), args.voice)
        captions = align_words(str(VOICE_PATH), args.model_size)
        energy = extract_audio_energy(str(VOICE_PATH), FPS)
        if not captions:
            raise ValueError("Whisper did not return any word-level captions")

        duration_frames = duration_to_frames(duration_seconds)
        timeline_inputs: dict[str, object] = {
            "meta": {
                "title": "The Transformer: attention for language",
                "language": "en",
                "fps": FPS,
                "width": 1080,
                "height": 1920,
                "accentColor": ACCENT_COLOR,
            },
            "audio": {
                "voiceover": "temp/voice.mp3",
                "durationSeconds": duration_seconds,
            },
            "facts": [fact],
            "scenes": _scene_segments(duration_frames),
            "captions": captions,
            "disclosure": {"syntheticMedia": True},
        }
        print(
            f"Audio: {duration_seconds:.3f}s; aligned words: {len(captions)}; "
            f"energy frames: {len(energy)}"
        )
        result = write_and_validate(timeline_inputs, TIMELINE_PATH)
        if result == 0:
            _write_remotion_props(energy)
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
