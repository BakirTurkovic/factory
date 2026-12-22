"""Validates timeline.json against schemas/timeline.schema.json plus extra checks.

Usage:
    python pipeline/validate_timeline.py examples/timeline.sample.json
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

from jsonschema import Draft202012Validator

ROOT = Path(__file__).resolve().parent.parent
SCHEMA_PATH = ROOT / "schemas" / "timeline.schema.json"


def validate(timeline_path: Path) -> list[str]:
    schema = json.loads(SCHEMA_PATH.read_text(encoding="utf-8"))
    data = json.loads(timeline_path.read_text(encoding="utf-8"))
    errors = [
        f"{'/'.join(map(str, e.absolute_path)) or '<root>'}: {e.message}"
        for e in Draft202012Validator(schema).iter_errors(data)
    ]
    if errors:
        return errors

    total = data["meta"]["durationFrames"]
    scenes = sorted(data["scenes"], key=lambda s: s["startFrame"])

    # scenes must have no gaps or overlaps and cover the whole video
    cursor = 0
    for s in scenes:
        if s["startFrame"] != cursor:
            errors.append(f"scene {s['id']}: starts at {s['startFrame']}, expected {cursor}")
        cursor = s["startFrame"] + s["durationFrames"]
    if cursor != total:
        errors.append(f"scenes end at {cursor}, but durationFrames is {total}")

    for c in data["captions"]:
        if c["endFrame"] <= c["startFrame"]:
            errors.append(f"caption '{c['word']}': endFrame <= startFrame")
        if c["endFrame"] > total:
            errors.append(f"caption '{c['word']}': extends past the end of the video")

    if not all(f["verified"] for f in data["facts"]):
        errors.append("a claim has verified=false")
    if data["disclosure"]["syntheticMedia"] is not True:
        errors.append("disclosure.syntheticMedia must be true")
    return errors


def main() -> int:
    if len(sys.argv) != 2:
        print(__doc__)
        return 2
    problems = validate(Path(sys.argv[1]))
    if problems:
        print("FAIL")
        for p in problems:
            print(" -", p)
        return 1
    print("OK")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
