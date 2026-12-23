from __future__ import annotations

import json
import os
from pathlib import Path
import re
import tempfile
from contextlib import redirect_stdout
from io import StringIO
from unittest import TestCase
from unittest.mock import patch

from pipeline.upload_youtube import load_metadata, main


class YouTubeMetadataTests(TestCase):
    def test_dry_run_uses_public_privacy_by_default(self) -> None:
        output = StringIO()
        with (
            patch("sys.argv", ["upload_youtube.py", "--dry-run"]),
            patch("pipeline.upload_youtube.load_metadata", return_value=(
                "Example #Shorts",
                "A sample story. A concise takeaway. #History #Shorts",
                ["sample", "history", "documentary", "story", "shorts"],
            )),
            patch.dict(os.environ, {}, clear=True),
            redirect_stdout(output),
        ):
            result = main()

        self.assertEqual(result, 0)
        self.assertIn("Privacy: public", output.getvalue())

    def test_existing_metadata_is_loaded_without_replacement(self) -> None:
        script = {
            "topic": {"title": "The 1985 Plaza Accord"},
            "title": "The Plaza Accord's Secret Summit #Shorts",
            "description": (
                "Five finance ministers met in New York in 1985. "
                "Their agreement reshaped global currency markets. "
                "#History #Economics #Shorts"
            ),
            "tags": [
                "Plaza Accord",
                "1985 economics",
                "currency markets",
                "G5 finance ministers",
                "documentary history",
            ],
        }
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "script.json"
            path.write_text(json.dumps(script), encoding="utf-8")

            title, description, tags = load_metadata(path)

        self.assertEqual(title, script["title"])
        self.assertEqual(description, script["description"])
        self.assertEqual(tags, script["tags"])

    def test_legacy_script_derives_topic_specific_metadata(self) -> None:
        script = {
            "topic": {"title": "The 1985 Plaza Accord"},
            "narration": [
                {"sentence": "Five finance ministers met at New York's Plaza Hotel."},
                {"sentence": "The agreement showed how coordination can move markets."},
            ],
            "sceneMetadata": [
                {"headline": "Secret Financial Summit"},
                {"headline": "G5 Nations Alliance"},
            ],
        }
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "legacy-script.json"
            path.write_text(json.dumps(script), encoding="utf-8")

            title, description, tags = load_metadata(path)

        self.assertIn("Plaza Accord", title)
        self.assertTrue(title.endswith("#Shorts"))
        self.assertLess(len(title), 70)
        self.assertIn("finance ministers", description)
        self.assertIn("#Shorts", description)
        self.assertGreaterEqual(
            len(re.findall(r"(?<!\w)#[A-Za-z0-9_]+", description)),
            3,
        )
        self.assertGreaterEqual(len(tags), 5)
        self.assertLessEqual(len(tags), 10)
        self.assertIn("The 1985 Plaza Accord", tags)
