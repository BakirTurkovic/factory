from __future__ import annotations

import json
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase
from unittest.mock import patch

from pipeline.build_timeline import build_timeline, sample_inputs
from pipeline import run_mvp
from pipeline.run_mvp import _character_asset_path


class CharacterAssetTests(TestCase):
    def test_pose_specific_png_precedes_generic_outfit_png(self) -> None:
        with TemporaryDirectory() as temporary_directory:
            asset_directory = Path(temporary_directory)
            (asset_directory / "history_coat_serious.png").touch()
            (asset_directory / "history_coat.png").touch()

            asset_path = _character_asset_path(
                {"outfit": "history_coat", "pose": "serious"},
                asset_directory,
            )

        self.assertEqual(asset_path, "character/history_coat_serious.png")

    def test_outfit_png_is_used_when_pose_specific_image_is_missing(self) -> None:
        with TemporaryDirectory() as temporary_directory:
            asset_directory = Path(temporary_directory)
            (asset_directory / "finance_suit.png").touch()

            asset_path = _character_asset_path(
                {"outfit": "finance_suit", "pose": "analytical"},
                asset_directory,
            )

        self.assertEqual(asset_path, "character/finance_suit.png")

    def test_missing_png_uses_the_studio_svg_fallback(self) -> None:
        with TemporaryDirectory() as temporary_directory:
            asset_path = _character_asset_path(
                {"outfit": "tech_turtleneck", "pose": "explaining"},
                Path(temporary_directory),
            )

        self.assertIsNone(asset_path)

    def test_remotion_props_include_timeline_character_and_resolved_asset(self) -> None:
        with TemporaryDirectory() as temporary_directory:
            root = Path(temporary_directory)
            timeline_path = root / "timeline.json"
            props_path = root / "remotion_props.json"
            timeline_path.write_text(
                json.dumps(build_timeline(sample_inputs())),
                encoding="utf-8",
            )

            with (
                patch.object(run_mvp, "TIMELINE_PATH", timeline_path),
                patch.object(run_mvp, "REMOTION_PROPS_PATH", props_path),
            ):
                run_mvp._write_remotion_props(
                    [0.2],
                    audio_available=True,
                    scene_metadata=[],
                    character_asset="character/finance_suit_analytical.png",
                )

            props = json.loads(props_path.read_text(encoding="utf-8"))

        self.assertEqual(
            props["timeline"]["character"],
            {"outfit": "finance_suit", "pose": "analytical"},
        )
        self.assertEqual(
            props["characterAsset"],
            "character/finance_suit_analytical.png",
        )
