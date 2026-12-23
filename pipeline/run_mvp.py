"""Build a timeline from a generated script or the schema-backed sample.

Generate a structured script first with:
    python pipeline/1_generate_script.py
    python pipeline/run_mvp.py --script-json temp/script.json

Contract-only sample (does not call TTS or Whisper):
    python pipeline/run_mvp.py --sample
"""
from __future__ import annotations

import argparse
import hashlib
import json
import shutil
import sys
from pathlib import Path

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
    from .script_contract import (
        DirectorCharacter,
        VisualTheme,
        default_scene_metadata,
        renderer_scene_metadata,
        validate_character,
        validate_script_document,
    )
else:
    from audio_pipeline import DEFAULT_RATE, DEFAULT_VOICE, FPS, align_words, extract_audio_energy, generate_tts
    from build_timeline import ROOT, duration_to_frames, sample_inputs, write_and_validate
    from script_contract import (
        DirectorCharacter,
        VisualTheme,
        default_scene_metadata,
        renderer_scene_metadata,
        validate_character,
        validate_script_document,
    )

VOICE_PATH = ROOT / "temp" / "voice.mp3"
PUBLIC_AUDIO_PATH = ROOT / "studio" / "public" / "narration.mp3"
TIMELINE_PATH = ROOT / "temp" / "timeline.json"
REMOTION_PROPS_PATH = ROOT / "temp" / "remotion_props.json"
CHARACTER_ASSET_DIR = ROOT / "studio" / "public" / "character"
BGM_DIRECTORY = ROOT / "studio" / "public" / "audio" / "bgm"
ACCENT_COLOR = "#D97706"
BREATHING_ROOM_SECONDS = 0.5
LAYOUTS = ("three_hero", "split_info", "big_number")
BACKGROUNDS = ("#0B0D10", "#101216", "#0B0D10")
CAMERA_MOVES = ("push_in", "pan", "pull_out")


def _select_bgm_path(topic: str, bgm_directory: Path = BGM_DIRECTORY) -> str:
    if not topic.strip():
        raise ValueError("topic is required to select a background music track")
    tracks = sorted(
        track
        for track in bgm_directory.iterdir()
        if track.is_file() and track.suffix.casefold() in {".mp3", ".wav"}
    )
    if not tracks:
        raise FileNotFoundError(
            f"No .mp3 or .wav BGM tracks found in {bgm_directory}"
        )
    digest = hashlib.sha256(topic.strip().casefold().encode("utf-8")).digest()
    index = int.from_bytes(digest[:8], byteorder="big") % len(tracks)
    return f"audio/bgm/{tracks[index].name}"


def _write_remotion_props(
    audio_energy: list[float],
    audio_available: bool,
    scene_metadata: list[dict[str, object]],
    character_asset: str | None = None,
    visual_theme: VisualTheme | None = None,
) -> None:
    """Write the schema timeline plus Studio-only render inputs in its sidecar."""
    timeline = json.loads(TIMELINE_PATH.read_text(encoding="utf-8"))
    props: dict[str, object] = {
        "timeline": timeline,
        "audioEnergy": audio_energy,
        "audioAvailable": audio_available,
        "sceneMetadata": scene_metadata,
    }
    meta = timeline.get("meta")
    topic = meta.get("title") if isinstance(meta, dict) else None
    if not isinstance(topic, str) or not topic.strip():
        raise ValueError("timeline.meta.title is required to select background music")
    props["bgmPath"] = _select_bgm_path(topic)
    if character_asset is not None:
        props["characterAsset"] = character_asset
    if visual_theme is not None:
        props["visualTheme"] = visual_theme
    REMOTION_PROPS_PATH.write_text(
        json.dumps(props, indent=2, ensure_ascii=False, allow_nan=False) + "\n",
        encoding="utf-8",
    )


def _character_asset_path(
    character: DirectorCharacter,
    asset_directory: Path = CHARACTER_ASSET_DIR,
) -> str | None:
    candidates = (
        f"{character['outfit']}_{character['pose']}.png",
        f"{character['outfit']}.png",
    )
    for filename in candidates:
        if (asset_directory / filename).is_file():
            return f"character/{filename}"
    return None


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


def main() -> int:
    parser = argparse.ArgumentParser(description="Generate audio, captions, energy, and a timeline.")
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("--sample", action="store_true", help="build the sample timeline without TTS")
    source.add_argument(
        "--script-json",
        type=Path,
        help="validated JSON output from pipeline/1_generate_script.py",
    )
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
                    scene_metadata=default_scene_metadata(sample_scene_count),
                    character_asset=_character_asset_path(
                        validate_character(sample_timeline["character"])
                    ),
                )
            return result

        if args.script_json is None:
            raise ValueError("provide --script-json for a non-sample run")
        script_value = json.loads(args.script_json.read_text(encoding="utf-8"))
        script = validate_script_document(script_value)
        text = " ".join(sentence["sentence"] for sentence in script["narration"])
        facts = [
            {
                "claim": fact["claim"],
                "sourceUrl": fact["sourceUrl"],
                "verified": fact["verified"],
            }
            for fact in script["facts"]
        ]
        highlight_words = list(
            dict.fromkeys(
                word
                for scene in script["sceneMetadata"]
                for word in scene["highlightWords"]
            )
        )
        scene_metadata = renderer_scene_metadata(script["sceneMetadata"])
        duration_seconds = generate_tts(text, str(VOICE_PATH), args.voice, args.rate)
        timeline_duration_seconds = duration_seconds + BREATHING_ROOM_SECONDS
        duration_frames = duration_to_frames(timeline_duration_seconds)
        if not 1050 <= duration_frames <= 1950:
            raise ValueError(
                f"narration plus breathing room is {timeline_duration_seconds:.2f}s, "
                "outside the 35-65s timeline limit; adjust the script length"
            )
        PUBLIC_AUDIO_PATH.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(VOICE_PATH, PUBLIC_AUDIO_PATH)
        captions = align_words(
            str(VOICE_PATH),
            args.model_size,
            highlight_words=highlight_words,
        )
        energy = extract_audio_energy(str(VOICE_PATH), FPS)
        if not captions:
            raise ValueError("Whisper did not return any word-level captions")
        scene_count = len(scene_metadata)

        timeline_inputs: dict[str, object] = {
            "meta": {
                "title": script["topic"]["title"],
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
            "facts": facts,
            "character": script["character"],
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
                character_asset=_character_asset_path(script["character"]),
                visual_theme=script.get("visual_theme"),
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
