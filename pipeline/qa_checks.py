"""Post-render hard gates for the reel and its Remotion props.

Run after rendering:
    python pipeline/qa_checks.py

The script normalizes the rendered audio with FFmpeg loudnorm, validates the
normalized output, and only then replaces output/reel.mp4.
"""
from __future__ import annotations

import argparse
import json
import math
import os
import re
import subprocess
import sys
import tempfile
from dataclasses import dataclass
from pathlib import Path
from typing import Sequence

if __package__:
    from .script_contract import is_specific_page_url
else:
    from script_contract import is_specific_page_url

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_VIDEO_PATH = ROOT / "output" / "reel.mp4"
DEFAULT_PROPS_PATH = ROOT / "temp" / "remotion_props.json"
DEFAULT_USED_TOPICS_PATH = ROOT / "config" / "used_topics.json"

MIN_DURATION_SECONDS = 45.0
MAX_DURATION_SECONDS = 65.0
TARGET_LOUDNESS_LUFS = -14.0
LOUDNESS_TOLERANCE_LU = 1.0
MAX_TRUE_PEAK_DBTP = -1.5
LOUDNORM_FILTER = "loudnorm=I=-14:TP=-1.5:LRA=11"
NORMALIZATION_FILTER = "loudnorm=I=-14:TP=-2:LRA=11"


class QACheckError(ValueError):
    """A hard QA gate failed."""


class QAAArgumentParser(argparse.ArgumentParser):
    def error(self, message: str) -> None:
        self.print_usage(sys.stderr)
        self.exit(1, f"FAIL: reel QA arguments: {message}\n")


@dataclass(frozen=True)
class MediaInfo:
    duration_seconds: float
    has_video: bool
    has_audio: bool


@dataclass(frozen=True)
class LoudnessInfo:
    integrated_lufs: float
    true_peak_dbtp: float


def _object(value: object, path: str) -> dict[str, object]:
    if not isinstance(value, dict) or not all(isinstance(key, str) for key in value):
        raise QACheckError(f"{path} must be a JSON object")
    return value


def _normalize_topic(value: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", value.casefold()).strip()


def _number_tokens(value: str) -> set[str]:
    return {
        token.replace(",", "")
        for token in re.findall(r"\d[\d,]*(?:\.\d+)?", value)
    }


def _is_specific_page_url(value: str) -> bool:
    try:
        return is_specific_page_url(value)
    except ValueError:
        return False


def _validate_display_value(
    value: object,
    path: str,
    fact_claims: list[str],
    *,
    require_number: bool,
) -> None:
    if not isinstance(value, (str, int, float)) or isinstance(value, bool):
        raise QACheckError(f"{path} must be a string or number")
    tokens = _number_tokens(str(value))
    if require_number and not tokens:
        raise QACheckError(f"{path} must contain a numeric value")
    if not tokens:
        return
    supported_tokens = set().union(*(_number_tokens(claim) for claim in fact_claims))
    unsupported = tokens - supported_tokens
    if unsupported:
        raise QACheckError(
            f"{path} contains unsourced numeric value(s): {', '.join(sorted(unsupported))}"
        )


def validate_props(props: object, used_topics: object) -> None:
    """Reject duplicate topics, root-only source URLs, and unsourced metrics."""
    data = _object(props, "Remotion props")
    timeline = _object(data.get("timeline"), "timeline")
    meta = _object(timeline.get("meta"), "timeline.meta")
    title = meta.get("title")
    if not isinstance(title, str) or not title.strip():
        raise QACheckError("timeline.meta.title must be a non-empty string")

    if not isinstance(used_topics, list) or not all(
        isinstance(topic, str) and topic.strip() for topic in used_topics
    ):
        raise QACheckError("config/used_topics.json must be an array of non-empty strings")
    normalized_title = _normalize_topic(title)
    if normalized_title in {_normalize_topic(topic) for topic in used_topics}:
        raise QACheckError(f"topic is already present in used_topics.json: {title}")

    raw_facts = timeline.get("facts")
    if not isinstance(raw_facts, list) or not raw_facts:
        raise QACheckError("timeline.facts must contain at least one sourced fact")
    fact_claims: list[str] = []
    for index, raw_fact in enumerate(raw_facts):
        fact = _object(raw_fact, f"timeline.facts[{index}]")
        claim = fact.get("claim")
        source_url = fact.get("sourceUrl")
        if not isinstance(claim, str) or not claim.strip():
            raise QACheckError(f"timeline.facts[{index}].claim must be non-empty")
        if not isinstance(source_url, str) or not _is_specific_page_url(source_url):
            raise QACheckError(
                f"timeline.facts[{index}].sourceUrl must be a path-bearing HTTPS URL"
            )
        fact_claims.append(claim)

    scene_metadata = data.get("sceneMetadata")
    if not isinstance(scene_metadata, list) or not scene_metadata:
        raise QACheckError("Remotion props.sceneMetadata must be a non-empty array")
    for index, raw_scene in enumerate(scene_metadata):
        scene = _object(raw_scene, f"sceneMetadata[{index}]")
        scene_type = scene.get("sceneType")
        metric = scene.get("metric")
        if scene_type == "stat" and metric is None:
            raise QACheckError(f"sceneMetadata[{index}] stat scene has no metric")
        if metric is not None:
            _validate_display_value(
                metric,
                f"sceneMetadata[{index}].metric",
                fact_claims,
                require_number=True,
            )
        for field in ("year", "date"):
            displayed = scene.get(field)
            if displayed is not None:
                _validate_display_value(
                    displayed,
                    f"sceneMetadata[{index}].{field}",
                    fact_claims,
                    require_number=False,
                )


def validate_duration(duration_seconds: float) -> None:
    if (
        not math.isfinite(duration_seconds)
        or duration_seconds < MIN_DURATION_SECONDS
        or duration_seconds > MAX_DURATION_SECONDS
    ):
        raise QACheckError(
            f"duration must be {MIN_DURATION_SECONDS:.0f}-{MAX_DURATION_SECONDS:.0f}s; "
            f"measured {duration_seconds:.3f}s"
        )


def validate_loudness(integrated_lufs: float, true_peak_dbtp: float) -> None:
    min_lufs = TARGET_LOUDNESS_LUFS - LOUDNESS_TOLERANCE_LU
    max_lufs = TARGET_LOUDNESS_LUFS + LOUDNESS_TOLERANCE_LU
    if not math.isfinite(integrated_lufs) or not min_lufs <= integrated_lufs <= max_lufs:
        raise QACheckError(
            f"integrated loudness must be {TARGET_LOUDNESS_LUFS:.0f} LUFS "
            f"±{LOUDNESS_TOLERANCE_LU:.0f}; measured {integrated_lufs:.2f} LUFS"
        )
    if not math.isfinite(true_peak_dbtp) or true_peak_dbtp > MAX_TRUE_PEAK_DBTP:
        raise QACheckError(
            f"true peak must be ≤ {MAX_TRUE_PEAK_DBTP:.1f} dBTP; "
            f"measured {true_peak_dbtp:.2f} dBTP"
        )


def _run_command(command: Sequence[str], description: str) -> subprocess.CompletedProcess[str]:
    try:
        result = subprocess.run(
            list(command),
            check=False,
            capture_output=True,
            text=True,
        )
    except OSError as error:
        raise QACheckError(f"could not run {description}: {error}") from error
    if result.returncode != 0:
        details = result.stderr.strip() or result.stdout.strip() or "no diagnostic output"
        raise QACheckError(f"{description} failed: {details[-1000:]}")
    return result


def probe_media(path: Path, ffprobe_bin: str = "ffprobe") -> MediaInfo:
    result = _run_command(
        [
            ffprobe_bin,
            "-v",
            "error",
            "-show_entries",
            "format=duration:stream=codec_type",
            "-of",
            "json",
            str(path),
        ],
        "ffprobe media inspection",
    )
    try:
        probe = json.loads(result.stdout)
    except json.JSONDecodeError as error:
        raise QACheckError("ffprobe returned invalid JSON") from error
    data = _object(probe, "ffprobe result")
    format_data = _object(data.get("format"), "ffprobe.format")
    streams = data.get("streams")
    if not isinstance(streams, list):
        raise QACheckError("ffprobe result has no streams array")
    try:
        duration = float(format_data["duration"])
    except (KeyError, TypeError, ValueError) as error:
        raise QACheckError("ffprobe did not report a valid media duration") from error
    if not math.isfinite(duration):
        raise QACheckError("ffprobe reported a non-finite media duration")
    stream_types = {
        stream.get("codec_type")
        for stream in streams
        if isinstance(stream, dict) and isinstance(stream.get("codec_type"), str)
    }
    return MediaInfo(
        duration_seconds=duration,
        has_video="video" in stream_types,
        has_audio="audio" in stream_types,
    )


def measure_loudness(path: Path, ffmpeg_bin: str = "ffmpeg") -> LoudnessInfo:
    result = _run_command(
        [
            ffmpeg_bin,
            "-hide_banner",
            "-nostats",
            "-i",
            str(path),
            "-vn",
            "-af",
            f"{LOUDNORM_FILTER}:print_format=json",
            "-f",
            "null",
            "-",
        ],
        "FFmpeg loudness measurement",
    )
    matches = list(re.finditer(r"\{[^{}]*\}", result.stderr))
    if not matches:
        raise QACheckError("FFmpeg loudnorm output did not contain measurement JSON")
    try:
        measurement = json.loads(matches[-1].group(0))
        integrated_lufs = float(measurement["input_i"])
        true_peak_dbtp = float(measurement["input_tp"])
    except (json.JSONDecodeError, KeyError, TypeError, ValueError) as error:
        raise QACheckError("FFmpeg loudnorm output has invalid input_i/input_tp values") from error
    return LoudnessInfo(integrated_lufs, true_peak_dbtp)


def normalize_audio(video_path: Path, destination: Path, ffmpeg_bin: str = "ffmpeg") -> None:
    _run_command(
        [
            ffmpeg_bin,
            "-hide_banner",
            "-y",
            "-i",
            str(video_path),
            "-map",
            "0:v:0",
            "-map",
            "0:a:0",
            "-c:v",
            "copy",
            "-af",
            NORMALIZATION_FILTER,
            "-c:a",
            "aac",
            "-b:a",
            "192k",
            "-movflags",
            "+faststart",
            str(destination),
        ],
        "FFmpeg loudnorm normalization",
    )
    if not destination.is_file() or destination.stat().st_size == 0:
        raise QACheckError("FFmpeg did not produce the normalized reel")


def _read_json(path: Path, label: str) -> object:
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as error:
        raise QACheckError(f"{label} is not valid JSON: {path}") from error


def _temporary_video_path(parent: Path) -> Path:
    descriptor, name = tempfile.mkstemp(
        prefix=".reel-loudnorm-",
        suffix=".mp4",
        dir=parent,
    )
    os.close(descriptor)
    return Path(name)


def run_qa(
    video_path: Path = DEFAULT_VIDEO_PATH,
    props_path: Path = DEFAULT_PROPS_PATH,
    used_topics_path: Path = DEFAULT_USED_TOPICS_PATH,
    ffmpeg_bin: str = "ffmpeg",
    ffprobe_bin: str = "ffprobe",
) -> LoudnessInfo:
    if not video_path.is_file():
        raise QACheckError(f"rendered reel does not exist: {video_path}")
    props = _read_json(props_path, "Remotion props")
    used_topics = _read_json(used_topics_path, "used topics")
    validate_props(props, used_topics)

    original_info = probe_media(video_path, ffprobe_bin)
    if not original_info.has_video or not original_info.has_audio:
        raise QACheckError("rendered reel must contain both video and audio streams")
    validate_duration(original_info.duration_seconds)

    normalized_path = _temporary_video_path(video_path.parent)
    try:
        normalize_audio(video_path, normalized_path, ffmpeg_bin)
        normalized_info = probe_media(normalized_path, ffprobe_bin)
        if not normalized_info.has_video or not normalized_info.has_audio:
            raise QACheckError("normalized reel must contain both video and audio streams")
        validate_duration(normalized_info.duration_seconds)
        loudness = measure_loudness(normalized_path, ffmpeg_bin)
        validate_loudness(loudness.integrated_lufs, loudness.true_peak_dbtp)
        os.replace(normalized_path, video_path)
    finally:
        normalized_path.unlink(missing_ok=True)
    print(
        f"PASS: reel QA ({normalized_info.duration_seconds:.2f}s, "
        f"{loudness.integrated_lufs:.2f} LUFS, "
        f"{loudness.true_peak_dbtp:.2f} dBTP)"
    )
    return loudness


def main() -> int:
    parser = QAAArgumentParser(description="Normalize and hard-gate the rendered reel.")
    parser.add_argument("--video", type=Path, default=DEFAULT_VIDEO_PATH)
    parser.add_argument("--props", type=Path, default=DEFAULT_PROPS_PATH)
    parser.add_argument("--used-topics", type=Path, default=DEFAULT_USED_TOPICS_PATH)
    parser.add_argument("--ffmpeg", default="ffmpeg")
    parser.add_argument("--ffprobe", default="ffprobe")
    args = parser.parse_args()
    try:
        run_qa(args.video, args.props, args.used_topics, args.ffmpeg, args.ffprobe)
        return 0
    except (OSError, ValueError) as error:
        print(f"FAIL: reel QA: {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
