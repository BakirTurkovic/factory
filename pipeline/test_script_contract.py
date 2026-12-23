from __future__ import annotations

import json
from copy import deepcopy
from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path
import sys
from types import SimpleNamespace
from unittest import TestCase

from pipeline.audio_pipeline import is_highlight_word
from pipeline.script_contract import (
    renderer_scene_metadata,
    validate_script_document,
    validate_youtube_metadata,
)

_GENERATOR_SPEC = spec_from_file_location(
    "pipeline._script_generator",
    Path(__file__).with_name("1_generate_script.py"),
)
if _GENERATOR_SPEC is None or _GENERATOR_SPEC.loader is None:
    raise RuntimeError("could not load script generator for tests")
_GENERATOR = module_from_spec(_GENERATOR_SPEC)
sys.modules[_GENERATOR_SPEC.name] = _GENERATOR
_GENERATOR_SPEC.loader.exec_module(_GENERATOR)


def valid_script() -> dict[str, object]:
    facts = [
        {
            "id": "F1",
            "claim": "Napoleon invaded Russia in 1812 with a large multinational army.",
            "sourceUrl": "https://www.britannica.com/event/French-invasion-of-Russia",
            "verified": True,
        },
        {
            "id": "F2",
            "claim": "The French army occupied Moscow after Russian forces withdrew.",
            "sourceUrl": "https://www.napoleon.org/en/history-of-the-two-empires/articles/the-russian-campaign/",
            "verified": True,
        },
        {
            "id": "F3",
            "claim": "The retreat exposed the army to severe cold and supply shortages.",
            "sourceUrl": "https://www.history.com/topics/european-history/french-invasion-of-russia",
            "verified": True,
        },
    ]
    narration = [
        {
            "sentence": "In 1812, Napoleon invaded Russia with a vast army.",
            "factual": True,
            "factIds": ["F1"],
        },
        {
            "sentence": "Russian forces withdrew, and the French entered Moscow.",
            "factual": True,
            "factIds": ["F2"],
        },
        {
            "sentence": "The retreat soon collided with cold and supply shortages.",
            "factual": True,
            "factIds": ["F3"],
        },
    ]
    scene_metadata = [
        {
            "label": "THE INVASION",
            "headline": "A vast army advances",
            "sceneType": "stat",
            "factIds": ["F1"],
            "highlightWords": ["1812", "Napoleon"],
            "metric": "1812",
            "year": 1812,
            "hero_prop": {"type": "flag", "label": "FRANCE", "country_code": "FR"},
        }
    ]
    scene_metadata.extend(
        {
            "label": f"ARCHIVE BEAT {index}",
            "headline": "Events reshape the campaign",
            "sceneType": "dossier",
            "factIds": ["F2"],
            "highlightWords": [],
            "hero_prop": {"type": "globe", "label": "EUROPE"},
        }
        for index in range(2, 11)
    )
    return {
        "topic": {
            "title": "Napoleon's Russian Campaign",
            "hook": "In 1812, Napoleon invaded Russia with a vast army.",
        },
        "character": {"outfit": "history_coat", "pose": "serious"},
        "facts": facts,
        "narration": narration,
        "sceneMetadata": scene_metadata,
        "visual_theme": {
            "palette": {
                "bg_top": "#0b1730",
                "bg_bottom": "#111b35",
                "accent_hex": "#d2a44c",
            },
            "character": {
                "preset": "historian",
                "tie_or_accent_hex": "#d2a44c",
                "handheld_prop": "document",
            },
        },
    }


def valid_youtube_metadata() -> dict[str, object]:
    return {
        "title": "Why Napoleon's Russian Campaign Collapsed #Shorts",
        "description": (
            "In 1812, Napoleon's invasion reached Moscow before the retreat began. "
            "The campaign shows how distance and supply lines can change a war. "
            "#History #Napoleon #Shorts"
        ),
        "tags": [
            "Napoleon",
            "Russian campaign",
            "French invasion of Russia",
            "1812 history",
            "Napoleonic Wars",
        ],
    }


class FakeModels:
    def __init__(self, responses: list[object]) -> None:
        self.responses = responses
        self.prompts: list[str] = []

    def generate_content(self, *, contents: str, **_: object) -> SimpleNamespace:
        self.prompts.append(contents)
        return SimpleNamespace(text=json.dumps(self.responses.pop(0)))


class FakeClient:
    def __init__(self, responses: list[object]) -> None:
        self.models = FakeModels(responses)


class ScriptContractTests(TestCase):
    def test_youtube_metadata_obeys_title_description_and_tag_requirements(self) -> None:
        metadata = validate_youtube_metadata(valid_youtube_metadata())

        self.assertLess(len(metadata["title"]), 70)
        self.assertTrue(metadata["title"].endswith("#Shorts"))
        self.assertEqual(len(metadata["tags"]), 5)

    def test_youtube_metadata_rejects_long_title(self) -> None:
        metadata = valid_youtube_metadata()
        metadata["title"] = f"{'x' * 70} #Shorts"

        with self.assertRaisesRegex(ValueError, "under 70 characters"):
            validate_youtube_metadata(metadata)

    def test_valid_script_document_has_ten_curated_beats(self) -> None:
        validated = validate_script_document(valid_script())

        self.assertEqual(len(validated["facts"]), 3)
        self.assertEqual(len(validated["sceneMetadata"]), 10)
        self.assertEqual(validated["sceneMetadata"][0]["metric"], "1812")
        self.assertEqual(
            validated["sceneMetadata"][0]["hero_prop"]["country_code"],
            "FR",
        )
        self.assertEqual(
            validated["visual_theme"]["character"]["preset"],
            "historian",
        )
        self.assertEqual(
            validated["character"],
            {"outfit": "history_coat", "pose": "serious"},
        )

    def test_narrator_outfit_and_pose_are_strict_enums(self) -> None:
        for field, value, message in (
            ("outfit", "space_suit", "character.outfit"),
            ("pose", "waving", "character.pose"),
        ):
            with self.subTest(field=field):
                script = valid_script()
                script["character"][field] = value
                with self.assertRaisesRegex(ValueError, message):
                    validate_script_document(script)

    def test_specific_narration_without_fact_mapping_is_rejected(self) -> None:
        for sentence in (
            "The decision came in 1812.",
            "The army reached Moscow in June.",
            "Napoleon made the decision.",
        ):
            with self.subTest(sentence=sentence):
                script = valid_script()
                narration = script["narration"]
                self.assertIsInstance(narration, list)
                narration[0] = {
                    "sentence": sentence,
                    "factual": True,
                    "factIds": [],
                }
                topic = script["topic"]
                self.assertIsInstance(topic, dict)
                topic["hook"] = sentence

                with self.assertRaisesRegex(ValueError, "mapped fact id"):
                    validate_script_document(script)

    def test_bare_domain_is_not_a_specific_source_page(self) -> None:
        script = valid_script()
        facts = script["facts"]
        self.assertIsInstance(facts, list)
        facts[0]["sourceUrl"] = "https://example.com"

        with self.assertRaisesRegex(ValueError, "not a bare domain"):
            validate_script_document(script)

    def test_numeric_scene_metric_must_match_a_mapped_fact(self) -> None:
        script = valid_script()
        scenes = script["sceneMetadata"]
        self.assertIsInstance(scenes, list)
        scenes[0]["metric"] = "9000"

        with self.assertRaisesRegex(ValueError, "numeric value in a mapped fact"):
            validate_script_document(script)

    def test_unsupported_scene_date_warns_and_is_cleared(self) -> None:
        script = valid_script()
        scenes = script["sceneMetadata"]
        self.assertIsInstance(scenes, list)
        scenes[1]["date"] = "December 1812"

        with self.assertLogs("pipeline.script_contract", level="WARNING") as logged:
            validated = validate_script_document(script)

        self.assertIsNone(validated["sceneMetadata"][1]["date"])
        self.assertIn("is unsupported by mapped facts; clearing it", logged.output[0])
        renderer_scene = renderer_scene_metadata(validated["sceneMetadata"])[1]
        self.assertNotIn("date", renderer_scene)

    def test_highlight_words_must_come_from_narration(self) -> None:
        script = valid_script()
        scenes = script["sceneMetadata"]
        self.assertIsInstance(scenes, list)
        scenes[0]["highlightWords"] = ["unsupported"]

        with self.assertRaisesRegex(ValueError, "absent from narration"):
            validate_script_document(script)

    def test_narration_entries_cannot_hide_multiple_sentences(self) -> None:
        script = valid_script()
        narration = script["narration"]
        self.assertIsInstance(narration, list)
        narration[0]["sentence"] = "In 1812, Napoleon invaded Russia. The retreat followed."

        with self.assertRaisesRegex(ValueError, "exactly one sentence"):
            validate_script_document(script)

    def test_aligned_caption_highlight_matching_ignores_punctuation_and_case(self) -> None:
        self.assertTrue(is_highlight_word("Napoleon,", ["napoleon"]))
        self.assertTrue(is_highlight_word("1812.", ["1812"]))
        self.assertFalse(is_highlight_word("Russia", ["Napoleon"]))

    def test_renderer_metadata_drops_pipeline_only_provenance(self) -> None:
        script = validate_script_document(valid_script())

        scene = renderer_scene_metadata(script["sceneMetadata"])[0]

        self.assertEqual(
            set(scene),
            {"label", "headline", "sceneType", "metric", "year", "hero_prop"},
        )

    def test_visual_theme_and_scene_props_are_strictly_validated(self) -> None:
        script = valid_script()
        script["visual_theme"]["palette"]["accent_hex"] = "gold"
        with self.assertRaisesRegex(ValueError, "six-digit hex color"):
            validate_script_document(script)

        script = valid_script()
        script["sceneMetadata"][0]["hero_prop"] = {
            "type": "portal",
            "label": "FRANCE",
        }
        with self.assertRaisesRegex(ValueError, "hero_prop.type"):
            validate_script_document(script)

    def test_generated_scripts_require_visual_theme_and_each_hero_prop(self) -> None:
        script = valid_script()
        del script["visual_theme"]
        with self.assertRaisesRegex(ValueError, "missing required visual_theme"):
            validate_script_document(script, require_visual_theme=True)

        script = valid_script()
        del script["sceneMetadata"][0]["hero_prop"]
        with self.assertRaisesRegex(ValueError, "missing keys: hero_prop"):
            validate_script_document(script, require_hero_props=True)

    def test_validation_does_not_mutate_input_document(self) -> None:
        script = valid_script()
        original = deepcopy(script)

        validate_script_document(script)

        self.assertEqual(script, original)

    def test_invalid_director_metadata_gets_one_strict_correction_attempt(self) -> None:
        script = valid_script()
        invalid_scenes = deepcopy(script["sceneMetadata"])
        invalid_scenes[0]["metric"] = "9000"
        responses = [
            script["topic"],
            {"facts": script["facts"]},
            {"narration": script["narration"]},
            {
                "character": script["character"],
                "visual_theme": script["visual_theme"],
                "sceneMetadata": invalid_scenes,
                **valid_youtube_metadata(),
            },
            {
                "character": script["character"],
                "visual_theme": script["visual_theme"],
                "sceneMetadata": script["sceneMetadata"],
                **valid_youtube_metadata(),
            },
        ]
        client = FakeClient(responses)

        generated = _GENERATOR.generate_script(
            client,
            "test-model",
            "documentary style guide",
            [],
        )

        self.assertEqual(generated["sceneMetadata"][0]["metric"], "1812")
        self.assertEqual(generated["character"], script["character"])
        self.assertEqual(generated["title"], valid_youtube_metadata()["title"])
        self.assertEqual(generated["tags"], valid_youtube_metadata()["tags"])
        self.assertEqual(generated["visual_theme"], script["visual_theme"])
        self.assertEqual(len(client.models.prompts), 5)
        self.assertIn("failed strict validation", client.models.prompts[-1])
        self.assertIn("history_coat", client.models.prompts[-2])
        self.assertIn("editorial_casual", client.models.prompts[-2])

    def test_writer_gets_one_correction_for_missing_fact_mapping(self) -> None:
        script = valid_script()
        invalid_narration = deepcopy(script["narration"])
        invalid_narration[1] = {
            "sentence": "The French entered Moscow in December 1812.",
            "factual": True,
            "factIds": [],
        }
        director_response = {
            "character": script["character"],
            "visual_theme": script["visual_theme"],
            "sceneMetadata": script["sceneMetadata"],
            **valid_youtube_metadata(),
        }
        client = FakeClient(
            [
                script["topic"],
                {"facts": script["facts"]},
                {"narration": invalid_narration},
                {"narration": script["narration"]},
                director_response,
            ]
        )

        generated = _GENERATOR.generate_script(
            client,
            "test-model",
            "documentary style guide",
            [],
        )

        self.assertEqual(generated["narration"], script["narration"])
        self.assertEqual(len(client.models.prompts), 5)
        self.assertIn("Validation issue", client.models.prompts[3])
        self.assertIn("has no mapped fact id", client.models.prompts[3])
        self.assertIn("unsupported detail", client.models.prompts[3])

    def test_malformed_writer_correction_drops_only_unmapped_nonopening_sentence(
        self,
    ) -> None:
        script = valid_script()
        invalid_narration = deepcopy(script["narration"])
        invalid_narration[1] = {
            "sentence": "The French entered Moscow in December 1812.",
            "factual": True,
            "factIds": [],
        }
        director_response = {
            "character": script["character"],
            "visual_theme": script["visual_theme"],
            "sceneMetadata": script["sceneMetadata"],
            **valid_youtube_metadata(),
        }
        client = FakeClient(
            [
                script["topic"],
                {"facts": script["facts"]},
                {"narration": invalid_narration},
                [],
                director_response,
            ]
        )

        with self.assertLogs("pipeline._script_generator", level="WARNING") as logged:
            generated = _GENERATOR.generate_script(
                client,
                "test-model",
                "documentary style guide",
                [],
            )

        self.assertEqual(
            generated["narration"],
            [script["narration"][0], script["narration"][2]],
        )
        self.assertIn("dropping this non-opening sentence", logged.output[-1])
