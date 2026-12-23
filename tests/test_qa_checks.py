from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

import pytest

from pipeline import qa_checks


def valid_props() -> dict[str, object]:
    return {
        "timeline": {
            "meta": {"title": "The ORION route story"},
            "facts": [
                {
                    "claim": "In 2024, UPS ORION routes save 10 million gallons of fuel.",
                    "sourceUrl": "https://about.ups.com/us/en/our-stories/innovation-driven/orion.html",
                    "verified": True,
                }
            ],
        },
        "sceneMetadata": [
            {
                "label": "THE ROUTE",
                "headline": "A different calculation",
                "sceneType": "stat",
                "metric": "10M gallons",
                "year": 2024,
            }
        ],
    }


def test_valid_props_pass_all_content_gates() -> None:
    qa_checks.validate_props(valid_props(), ["A separate history topic"])


@pytest.mark.parametrize("source_url", ["https://example.com", "https://example.com/"])
def test_root_only_source_url_fails(source_url: str) -> None:
    props = valid_props()
    props["timeline"]["facts"][0]["sourceUrl"] = source_url

    with pytest.raises(qa_checks.QACheckError, match="path-bearing HTTPS URL"):
        qa_checks.validate_props(props, [])


def test_metric_must_match_a_number_in_facts() -> None:
    props = valid_props()
    props["sceneMetadata"][0]["metric"] = "20,000 tons"

    with pytest.raises(qa_checks.QACheckError, match="unsourced numeric"):
        qa_checks.validate_props(props, [])


def test_displayed_year_must_match_a_number_in_facts() -> None:
    props = valid_props()
    props["sceneMetadata"][0]["year"] = 2025

    with pytest.raises(qa_checks.QACheckError, match="unsourced numeric"):
        qa_checks.validate_props(props, [])


def test_stat_scene_requires_a_numeric_metric() -> None:
    props = valid_props()
    props["sceneMetadata"][0].pop("metric")

    with pytest.raises(qa_checks.QACheckError, match="has no metric"):
        qa_checks.validate_props(props, [])


def test_repeated_topic_is_rejected_case_and_punctuation_insensitively() -> None:
    with pytest.raises(qa_checks.QACheckError, match="already present"):
        qa_checks.validate_props(valid_props(), ["the orion-route story"])


@pytest.mark.parametrize("duration", [45.0, 65.0])
def test_duration_inclusive_limits_pass(duration: float) -> None:
    qa_checks.validate_duration(duration)


@pytest.mark.parametrize("duration", [44.99, 65.01, float("nan")])
def test_duration_outside_limits_fails(duration: float) -> None:
    with pytest.raises(qa_checks.QACheckError, match="duration must be"):
        qa_checks.validate_duration(duration)


@pytest.mark.parametrize("loudness", [-15.0, -14.0, -13.0])
def test_loudness_target_and_tolerance_pass(loudness: float) -> None:
    qa_checks.validate_loudness(loudness, -1.5)


@pytest.mark.parametrize(
    ("loudness", "true_peak"),
    [(-15.01, -1.5), (-12.99, -1.5), (-14.0, -1.49)],
)
def test_loudness_or_true_peak_outside_limit_fails(
    loudness: float,
    true_peak: float,
) -> None:
    with pytest.raises(qa_checks.QACheckError):
        qa_checks.validate_loudness(loudness, true_peak)


def test_run_qa_normalizes_and_replaces_only_after_gates_pass(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    video_path = tmp_path / "reel.mp4"
    video_path.write_bytes(b"original")
    props_path = tmp_path / "remotion_props.json"
    props_path.write_text(json.dumps(valid_props()), encoding="utf-8")
    topics_path = tmp_path / "used_topics.json"
    topics_path.write_text("[]", encoding="utf-8")
    commands: list[list[str]] = []

    def fake_command(command: list[str], description: str) -> subprocess.CompletedProcess[str]:
        commands.append(command)
        if description == "FFmpeg loudnorm normalization":
            Path(command[-1]).write_bytes(b"normalized")
            return subprocess.CompletedProcess(command, 0, "", "")
        if description == "ffprobe media inspection":
            return subprocess.CompletedProcess(
                command,
                0,
                json.dumps(
                    {
                        "format": {"duration": "50"},
                        "streams": [{"codec_type": "video"}, {"codec_type": "audio"}],
                    }
                ),
                "",
            )
        return subprocess.CompletedProcess(
            command,
            0,
            "",
            '{"input_i":"-14.2","input_tp":"-1.6"}',
        )

    monkeypatch.setattr(qa_checks, "_run_command", fake_command)

    measured = qa_checks.run_qa(video_path, props_path, topics_path)

    assert measured.integrated_lufs == -14.2
    assert measured.true_peak_dbtp == -1.6
    assert video_path.read_bytes() == b"normalized"
    normalization_command = next(
        command
        for command in commands
        if "-af" in command and qa_checks.NORMALIZATION_FILTER in command
    )
    assert normalization_command[normalization_command.index("-af") + 1] == (
        "loudnorm=I=-14:TP=-2:LRA=11"
    )
    assert qa_checks.LOUDNORM_FILTER == "loudnorm=I=-14:TP=-1.5:LRA=11"
    assert qa_checks.MAX_TRUE_PEAK_DBTP == -1.5


def test_failed_normalized_audio_preserves_original_render(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    video_path = tmp_path / "reel.mp4"
    video_path.write_bytes(b"original")
    props_path = tmp_path / "remotion_props.json"
    props_path.write_text(json.dumps(valid_props()), encoding="utf-8")
    topics_path = tmp_path / "used_topics.json"
    topics_path.write_text("[]", encoding="utf-8")

    def fake_command(command: list[str], description: str) -> subprocess.CompletedProcess[str]:
        if description == "FFmpeg loudnorm normalization":
            Path(command[-1]).write_bytes(b"normalized")
            return subprocess.CompletedProcess(command, 0, "", "")
        if description == "ffprobe media inspection":
            return subprocess.CompletedProcess(
                command,
                0,
                json.dumps(
                    {
                        "format": {"duration": "50"},
                        "streams": [{"codec_type": "video"}, {"codec_type": "audio"}],
                    }
                ),
                "",
            )
        return subprocess.CompletedProcess(
            command,
            0,
            "",
            '{"input_i":"-14","input_tp":"-1.4"}',
        )

    monkeypatch.setattr(qa_checks, "_run_command", fake_command)

    with pytest.raises(qa_checks.QACheckError, match="true peak"):
        qa_checks.run_qa(video_path, props_path, topics_path)

    assert video_path.read_bytes() == b"original"


def test_invalid_cli_arguments_exit_with_status_one(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(sys, "argv", ["qa_checks.py", "--not-a-flag"])

    with pytest.raises(SystemExit) as error:
        qa_checks.main()

    assert error.value.code == 1
