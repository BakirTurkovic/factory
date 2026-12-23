from __future__ import annotations

import json
from datetime import date, datetime
from io import BytesIO
from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from unittest import TestCase
from unittest.mock import patch

_GENERATOR_SPEC = spec_from_file_location(
    "pipeline._script_generator_topics",
    Path(__file__).with_name("1_generate_script.py"),
)
if _GENERATOR_SPEC is None or _GENERATOR_SPEC.loader is None:
    raise RuntimeError("could not load script generator for topic queue tests")
_GENERATOR = module_from_spec(_GENERATOR_SPEC)
sys.modules[_GENERATOR_SPEC.name] = _GENERATOR
_GENERATOR_SPEC.loader.exec_module(_GENERATOR)


class TopicQueueTests(TestCase):
    def test_manual_topic_overrides_queue_and_is_required_in_prompt(self) -> None:
        topics = [
            {"topic": "Queued topic", "status": "pending", "used_at": None},
        ]
        selected = _GENERATOR._choose_topic(
            "The 1971 Nixon Shock",
            False,
            topics,
            [],
        )

        self.assertEqual(selected, "The 1971 Nixon Shock")
        prompt = _GENERATOR._strategist_prompt("style", [], selected)
        self.assertIn(
            'Required topic (use this exact subject): "The 1971 Nixon Shock"',
            prompt,
        )
        self.assertIn("do not substitute another subject", prompt)

    def test_queue_selects_first_pending_topic_not_already_used(self) -> None:
        topics = [
            {"topic": "Previously used seed", "status": "pending", "used_at": None},
            {"topic": "Fresh queued seed", "status": "pending", "used_at": None},
        ]

        self.assertEqual(
            _GENERATOR._choose_topic(
                None,
                False,
                topics,
                ["Previously used seed"],
            ),
            "Fresh queued seed",
        )

    def test_empty_queue_and_auto_wiki_use_the_wikipedia_fallback(self) -> None:
        topics = [
            {"topic": "Completed topic", "status": "used", "used_at": "2026-01-01T00:00:00Z"},
        ]
        fetched: list[list[str]] = []

        def fetch(used_topics: list[str]) -> str:
            fetched.append(used_topics)
            return "1944: A notable event"

        for force_wiki, queue in (
            (False, topics),
            (
                True,
                [{"topic": "Still pending", "status": "pending", "used_at": None}],
            ),
        ):
            self.assertEqual(
                _GENERATOR._choose_topic(None, force_wiki, queue, [], fetch),
                "1944: A notable event",
            )
        self.assertEqual(len(fetched), 2)

    def test_wikipedia_fallback_uses_mm_dd_feed_and_event_year(self) -> None:
        response = BytesIO(
            json.dumps(
                {"events": [{"year": 1969, "text": "A notable historical event"}]}
            ).encode("utf-8")
        )
        with patch.object(_GENERATOR, "urlopen", return_value=response) as mocked:
            topic = _GENERATOR._fetch_on_this_day_topic(
                [],
                today=date(2026, 12, 23),
            )

        self.assertEqual(topic, "1969: A notable historical event")
        request = mocked.call_args.args[0]
        self.assertEqual(
            request.full_url,
            "https://en.wikipedia.org/api/rest_v1/feed/onthisday/events/12/23",
        )

    def test_topic_is_marked_used_only_after_script_is_saved(self) -> None:
        with TemporaryDirectory() as directory:
            root = Path(directory)
            topics_path = root / "topics.json"
            script_path = root / "temp" / "script.json"
            topics_path.write_text(
                json.dumps(
                    [{"topic": "A queued topic", "status": "pending", "used_at": None}]
                ),
                encoding="utf-8",
            )
            events: list[str] = []
            original_mark = _GENERATOR._mark_topic_used

            def mark_after_save(topic: str, path: Path) -> None:
                self.assertTrue(script_path.is_file())
                events.append("marked")
                original_mark(topic, path)

            original_write = _GENERATOR._write_json_atomic

            def write_and_record(path: Path, value: object) -> None:
                original_write(path, value)
                if path == script_path:
                    events.append("saved")

            _GENERATOR._write_json_atomic = write_and_record
            _GENERATOR._mark_topic_used = mark_after_save
            try:
                _GENERATOR._save_script_and_mark_topic(
                    script_path,
                    {"topic": "A queued topic"},
                    "A queued topic",
                    topics_path=topics_path,
                )
            finally:
                _GENERATOR._write_json_atomic = original_write
                _GENERATOR._mark_topic_used = original_mark

            saved_topics = json.loads(topics_path.read_text(encoding="utf-8"))
            self.assertEqual(events, ["saved", "marked"])
            self.assertEqual(saved_topics[0]["status"], "used")
            self.assertIsNotNone(saved_topics[0]["used_at"])
            datetime.fromisoformat(saved_topics[0]["used_at"].replace("Z", "+00:00"))
