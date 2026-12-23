from __future__ import annotations

from copy import deepcopy
from unittest import TestCase

from pipeline.build_timeline import build_timeline, sample_inputs


class TimelineCharacterTests(TestCase):
    def test_build_timeline_preserves_video_level_character(self) -> None:
        inputs = sample_inputs()

        timeline = build_timeline(inputs)

        self.assertEqual(
            timeline["character"],
            {"outfit": "finance_suit", "pose": "analytical"},
        )

    def test_build_timeline_requires_character(self) -> None:
        inputs = deepcopy(sample_inputs())
        del inputs["character"]

        with self.assertRaisesRegex(ValueError, "character is required"):
            build_timeline(inputs)
