from __future__ import annotations

from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase

from pipeline.run_mvp import BGM_DIRECTORY, _select_bgm_path


class BackgroundMusicSelectionTests(TestCase):
    def test_topic_hash_selects_reproducibly_from_supported_tracks(self) -> None:
        with TemporaryDirectory() as temporary_directory:
            track_directory = Path(temporary_directory)
            for name in ("pulse-a.wav", "pulse-b.mp3", "ignore.ogg"):
                (track_directory / name).touch()

            first = _select_bgm_path("The 1985 Plaza Accord", track_directory)
            repeated = _select_bgm_path("The 1985 Plaza Accord", track_directory)
            selections = {
                _select_bgm_path(f"documentary topic {index}", track_directory)
                for index in range(20)
            }

        self.assertEqual(first, repeated)
        self.assertTrue(first.startswith("audio/bgm/"))
        self.assertTrue(first.endswith(("pulse-a.wav", "pulse-b.mp3")))
        self.assertEqual(len(selections), 2)

    def test_empty_track_directory_fails_explicitly(self) -> None:
        with TemporaryDirectory() as temporary_directory:
            with self.assertRaisesRegex(FileNotFoundError, "No .mp3 or .wav"):
                _select_bgm_path("A topic", Path(temporary_directory))

    def test_bundled_fallback_track_exists(self) -> None:
        self.assertTrue((BGM_DIRECTORY / "fallback-pulse.wav").is_file())
