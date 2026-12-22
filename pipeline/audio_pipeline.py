"""English text-to-speech, word alignment, and frame-level audio energy.

Run a short standalone example with:
    python pipeline/audio_pipeline.py --text "A short narration sample."

Captions use the exact keys required by timeline.schema.json. Whisper word
timestamps are converted from seconds to frames at the project's 30 fps.
"""
from __future__ import annotations

import argparse
import asyncio
import json
import math
from pathlib import Path
from typing import TypedDict

FPS = 30
DEFAULT_VOICE = "en-US-ChristopherNeural"
ROOT = Path(__file__).resolve().parent.parent
DEFAULT_OUTPUT_PATH = ROOT / "temp" / "test_voice.mp3"
ENERGY_OUTPUT_PATH = ROOT / "temp" / "audio_energy.json"


class Caption(TypedDict):
    word: str
    startFrame: int
    endFrame: int
    highlight: bool


async def _save_tts(text: str, output_path: Path, voice: str) -> None:
    import edge_tts

    await edge_tts.Communicate(text=text, voice=voice).save(str(output_path))


def generate_tts(
    text: str,
    output_path: str,
    voice: str = DEFAULT_VOICE,
) -> float:
    """Synthesize English narration as MP3 and return its duration in seconds."""
    if not text.strip():
        raise ValueError("text must not be empty")
    if not voice.strip():
        raise ValueError("voice must not be empty")

    from mutagen.mp3 import MP3

    destination = Path(output_path)
    destination.parent.mkdir(parents=True, exist_ok=True)
    asyncio.run(_save_tts(text, destination, voice))

    duration = float(MP3(destination).info.length)
    if not math.isfinite(duration) or duration <= 0:
        raise ValueError(f"generated MP3 has an invalid duration: {destination}")
    return duration


def align_words(audio_path: str, model_size: str = "base") -> list[Caption]:
    """Transcribe speech and return schema-shaped, word-level captions."""
    from faster_whisper import WhisperModel
    from mutagen.mp3 import MP3

    audio = Path(audio_path)
    audio_frames = round(float(MP3(audio).info.length) * FPS)
    if audio_frames <= 0:
        raise ValueError(f"audio has no measurable duration: {audio}")

    model = WhisperModel(model_size, device="cpu", compute_type="int8")
    segments, _ = model.transcribe(
        str(audio),
        language="en",
        word_timestamps=True,
    )

    captions: list[Caption] = []
    for segment in segments:
        for token in segment.words or ():
            word = token.word.strip()
            start = float(token.start)
            end = float(token.end)
            if not word or not math.isfinite(start) or not math.isfinite(end) or end <= start:
                continue

            start_frame = max(0, round(start * FPS))
            if start_frame >= audio_frames:
                continue
            end_frame = min(audio_frames, max(start_frame + 1, round(end * FPS)))
            if end_frame > start_frame:
                captions.append(
                    {
                        "word": word,
                        "startFrame": start_frame,
                        "endFrame": end_frame,
                        "highlight": False,
                    }
                )
    return captions


def extract_audio_energy(audio_path: str, fps: int = FPS) -> list[float]:
    """Return normalized per-frame RMS and save it to temp/audio_energy.json."""
    if isinstance(fps, bool) or not isinstance(fps, int) or fps <= 0:
        raise ValueError("fps must be a positive integer")

    import numpy as np
    from faster_whisper.audio import decode_audio

    sample_rate = fps * 1000
    decoded = decode_audio(audio_path, sampling_rate=sample_rate)
    samples = np.asarray(decoded, dtype=np.float32).reshape(-1)
    if samples.size == 0:
        raise ValueError(f"audio contains no samples: {audio_path}")
    if not np.isfinite(samples).all():
        raise ValueError(f"audio contains non-finite samples: {audio_path}")

    samples_per_frame = 1000
    frame_count = max(1, round(samples.size / samples_per_frame))
    target_samples = frame_count * samples_per_frame
    if samples.size < target_samples:
        samples = np.pad(samples, (0, target_samples - samples.size))
    else:
        samples = samples[:target_samples]

    rms = np.sqrt(np.mean(np.square(samples.reshape(frame_count, samples_per_frame)), axis=1))
    peak = float(rms.max())
    normalized = np.zeros_like(rms) if peak == 0 else np.clip(rms / peak, 0.0, 1.0)
    energy = [float(value) for value in normalized]

    ENERGY_OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    ENERGY_OUTPUT_PATH.write_text(
        json.dumps(energy, indent=2, allow_nan=False) + "\n",
        encoding="utf-8",
    )
    return energy


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Generate narration, align its words, and print the duration and captions."
    )
    parser.add_argument(
        "--text",
        default="This is a short test of generated narration.",
        help="English text to synthesize",
    )
    parser.add_argument(
        "--output",
        type=Path,
        default=DEFAULT_OUTPUT_PATH,
        help=f"MP3 output path (default: {DEFAULT_OUTPUT_PATH})",
    )
    parser.add_argument("--voice", default=DEFAULT_VOICE, help="Edge TTS voice name")
    parser.add_argument("--model-size", default="base", help="faster-whisper model size")
    args = parser.parse_args()

    duration = generate_tts(args.text, str(args.output), args.voice)
    captions = align_words(str(args.output), args.model_size)
    print(
        json.dumps(
            {"durationSeconds": duration, "captions": captions},
            indent=2,
            ensure_ascii=False,
            allow_nan=False,
        )
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
