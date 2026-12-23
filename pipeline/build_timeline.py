"""Assemble a timeline from structured inputs and validate the resulting JSON.

Input JSON shape:
{
  "meta": {"title": "...", "language": "en", "fps": 30, "width": 1080,
           "height": 1920, "accentColor": "#FF6B00"},
  "audio": {"voiceover": "temp/voice.mp3", "durationSeconds": 50,
            "bgm": "assets/bgm/music.mp3", "bgmVolumeDb": -22},
  "facts": [{"claim": "...", "sourceUrl": "https://...", "verified": true}],
  "character": {"outfit": "history_coat", "pose": "analytical"},
  "scenes": [{"id": 1, "durationFrames": 1500, "layout": "three_hero",
              "visual": {"type": "color", "ref": "#0B0B0F"}}],
  "captions": [{"word": "...", "startFrame": 0, "endFrame": 20,
                "highlight": false}],
  "disclosure": {"syntheticMedia": true}
}

Scene startFrame values are optional; when provided, they must match the
continuous position calculated from the preceding scene durations. Audio
duration is represented at the schema's 30 fps rate, rounded to the nearest
frame (at most 1/60 second difference).
"""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SAMPLE_PATH = ROOT / "examples" / "timeline.sample.json"
VALIDATOR_PATH = ROOT / "pipeline" / "validate_timeline.py"
DEFAULT_OUTPUT_PATH = ROOT / "temp" / "timeline.json"
FPS = 30


def _object(value: object, path: str) -> dict[str, object]:
    if not isinstance(value, dict) or not all(isinstance(key, str) for key in value):
        raise ValueError(f"{path} must be a JSON object")
    return value


def _array(value: object, path: str) -> list[object]:
    if not isinstance(value, list):
        raise ValueError(f"{path} must be a JSON array")
    return value


def _required(obj: dict[str, object], key: str, path: str) -> object:
    if key not in obj:
        raise ValueError(f"{path}.{key} is required")
    return obj[key]


def duration_to_frames(duration_seconds: object) -> int:
    if isinstance(duration_seconds, bool):
        raise ValueError("audio.durationSeconds must be a positive number")
    try:
        duration = Decimal(str(duration_seconds))
    except (InvalidOperation, ValueError):
        raise ValueError("audio.durationSeconds must be a positive number") from None
    if not duration.is_finite() or duration <= 0:
        raise ValueError("audio.durationSeconds must be a positive finite number")
    return int((duration * FPS).to_integral_value(rounding=ROUND_HALF_UP))


def build_timeline(inputs: object) -> dict[str, object]:
    """Build the schema-shaped timeline, calculating duration and scene starts."""
    data = _object(inputs, "input")
    expected_keys = {
        "meta", "audio", "facts", "character", "scenes", "captions", "disclosure"
    }
    extra_keys = data.keys() - expected_keys
    if extra_keys:
        raise ValueError(f"input has unsupported top-level fields: {', '.join(sorted(extra_keys))}")

    meta = _object(_required(data, "meta", "input"), "meta")
    audio = _object(_required(data, "audio", "input"), "audio")
    duration_frames = duration_to_frames(_required(audio, "durationSeconds", "audio"))

    declared_duration = meta.get("durationFrames")
    if declared_duration is not None:
        if isinstance(declared_duration, bool) or not isinstance(declared_duration, int):
            raise ValueError("meta.durationFrames must be an integer when provided")
        if declared_duration != duration_frames:
            raise ValueError(
                "meta.durationFrames does not match audio.durationSeconds "
                f"({declared_duration} != {duration_frames})"
            )

    timeline_meta = dict(meta)
    timeline_meta["durationFrames"] = duration_frames

    timeline_audio = {key: value for key, value in audio.items() if key != "durationSeconds"}
    character = dict(_object(_required(data, "character", "input"), "character"))
    scenes_input = _array(_required(data, "scenes", "input"), "scenes")
    scenes: list[dict[str, object]] = []
    cursor = 0
    for index, value in enumerate(scenes_input):
        scene = _object(value, f"scenes[{index}]")
        duration = _required(scene, "durationFrames", f"scenes[{index}]")
        if isinstance(duration, bool) or not isinstance(duration, int) or duration <= 0:
            raise ValueError(f"scenes[{index}].durationFrames must be a positive integer")
        declared_start = scene.get("startFrame")
        if declared_start is not None:
            if isinstance(declared_start, bool) or not isinstance(declared_start, int):
                raise ValueError(f"scenes[{index}].startFrame must be an integer")
            if declared_start != cursor:
                raise ValueError(
                    f"scene {scene.get('id', index + 1)} starts at {declared_start}, "
                    f"expected {cursor}; scenes must be continuous"
                )
        normalized_scene = dict(scene)
        normalized_scene["startFrame"] = cursor
        scenes.append(normalized_scene)
        cursor += duration

    if cursor != duration_frames:
        raise ValueError(
            f"scene durations total {cursor} frames, but audio duration is "
            f"{duration_frames} frames"
        )

    return {
        "meta": timeline_meta,
        "audio": timeline_audio,
        "facts": _array(_required(data, "facts", "input"), "facts"),
        "character": character,
        "scenes": scenes,
        "captions": _array(_required(data, "captions", "input"), "captions"),
        "disclosure": _object(_required(data, "disclosure", "input"), "disclosure"),
    }


def sample_inputs() -> dict[str, object]:
    sample = json.loads(SAMPLE_PATH.read_text(encoding="utf-8"))
    sample_data = _object(sample, "sample")
    sample_meta = _object(_required(sample_data, "meta", "sample"), "sample.meta")
    sample_audio = _object(_required(sample_data, "audio", "sample"), "sample.audio")
    duration_frames = _required(sample_meta, "durationFrames", "sample.meta")
    if isinstance(duration_frames, bool) or not isinstance(duration_frames, int):
        raise ValueError("sample.meta.durationFrames must be an integer")

    audio_input = dict(sample_audio)
    audio_input["durationSeconds"] = duration_frames / FPS
    return {
        "meta": sample_meta,
        "audio": audio_input,
        "facts": _required(sample_data, "facts", "sample"),
        "character": _required(sample_data, "character", "sample"),
        "scenes": _required(sample_data, "scenes", "sample"),
        "captions": _required(sample_data, "captions", "sample"),
        "disclosure": _required(sample_data, "disclosure", "sample"),
    }


def _run_validator(timeline_path: Path) -> int:
    result = subprocess.run(
        [sys.executable, str(VALIDATOR_PATH), str(timeline_path)],
        cwd=ROOT,
        check=False,
        capture_output=True,
        text=True,
    )
    if result.stdout:
        print(result.stdout, end="" if result.stdout.endswith("\n") else "\n")
    if result.stderr:
        print(result.stderr, file=sys.stderr, end="" if result.stderr.endswith("\n") else "\n")
    if result.returncode == 0:
        print(f"PASS: timeline is valid ({timeline_path})")
    else:
        print(f"FAIL: timeline validation failed ({timeline_path})")
    return result.returncode


def write_and_validate(
    inputs: object,
    output_path: Path = DEFAULT_OUTPUT_PATH,
) -> int:
    """Write a built timeline and run the project's timeline validator."""
    destination = output_path.resolve()
    timeline = build_timeline(inputs)
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_text(
        json.dumps(timeline, indent=2, ensure_ascii=False, allow_nan=False) + "\n",
        encoding="utf-8",
    )
    return _run_validator(destination)


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Build temp/timeline.json from structured inputs and validate it."
    )
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument(
        "--input",
        type=Path,
        help="JSON file containing one video's structured inputs",
    )
    source.add_argument("--sample", action="store_true", help="build from examples/timeline.sample.json")
    parser.add_argument(
        "--output",
        type=Path,
        default=DEFAULT_OUTPUT_PATH,
        help=f"output timeline path (default: {DEFAULT_OUTPUT_PATH})",
    )
    args = parser.parse_args()

    try:
        output_path = args.output.resolve()
        if args.sample:
            inputs = sample_inputs()
        else:
            inputs = json.loads(args.input.read_text(encoding="utf-8"))
        return write_and_validate(inputs, output_path)
    except (OSError, json.JSONDecodeError, ValueError) as error:
        print(f"FAIL: could not build timeline: {error}", file=sys.stderr)
        return 1
    except subprocess.SubprocessError as error:
        print(f"FAIL: could not run timeline validator: {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
