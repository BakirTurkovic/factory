# Prompts for Copilot Agent

Give an agent one prompt and one assigned scope at a time. Read `AGENTS.md` and
`.github/copilot-instructions.md` before starting. Do not edit
`schemas/timeline.schema.json` without owner approval of a Lead proposal.
Before finishing code tasks, run:

```bash
python pipeline/validate_timeline.py examples/timeline.sample.json
cd studio && npx tsc --noEmit
```

The locked creative direction is in `config/style_guide.md`. The active Python
MVP modules are `pipeline/run_mvp.py`, `pipeline/build_timeline.py`, and
`pipeline/audio_pipeline.py`; there are no numbered `1_...4_...` modules.
`temp/remotion_props.json` currently wraps the validated timeline with
`audioEnergy`, `audioAvailable`, and structured `sceneMetadata`. The metadata
is not yet part of the schema; see `docs/schema-changes.md`.

## S3 — Use timeline camera and layout fields

```text
Role: Studio agent. Folder: studio/.
Task: Make the generic Remotion renderer use the existing timeline scene
layout and camera fields while preserving the documentary style guide.
Keep all scene titles and labels driven by structured metadata, never raw
captions or narration. Do not change the schema. If a necessary field is
missing, stop and refer the Lead to docs/schema-changes.md.
```

## S4 — Overlay handling

```text
Role: Studio agent. Folder: studio/src/.
Task: Decide how the generic documentary renderer should display the existing
scene.overlay value. Reuse schema fields only; do not hardcode video-specific
copy and do not change the schema. Keep labels short and within safe zones.
```

## S5 — Complete audio mix

```text
Role: Studio agent. Folder: studio/src/.
Task: Keep the current narration track and add optional BGM with the timeline's
bgmVolumeDb plus per-scene SFX using each scene's sfx file, frame, and
volumeDb. Duck BGM while captions are active. Missing optional media must be
handled explicitly and must not break rendering. Do not change the schema.
```

## P1 — Sourced script generation

```text
Role: Pipeline agent. Folder: pipeline/.
Task: Design and implement a sourced script-generation stage that can feed the
existing run_mvp.py, build_timeline.py, and audio_pipeline.py flow. Read
config/style_guide.md, return claims with source URLs, and do not mark a claim
verified without an explicit verification step. Propose any new module name to
the Lead before creating it. Never change the timeline schema.
```

## P3 — Visual asset preparation

```text
Role: Pipeline agent. Folder: pipeline/.
Task: Plan and implement a licensed-asset preparation stage for the existing
timeline visual references. Preserve the documentary palette and metadata-led
scene design. Coordinate any pipeline/Studio contract change through the Lead;
do not modify studio/ or the timeline schema.
```

## P5 — Resumable orchestration

```text
Role: Pipeline agent. Folder: pipeline/.
Task: Extend the current run_mvp.py workflow with resumable state, retries,
structured logs, and clear stage failures. Preserve the current sample mode,
audio pipeline, builder, and validator. Do not assume a numbered pipeline
layout or modify studio/ or the timeline schema.
```

## Q1 — Render quality gate

```text
Role: QA agent. Files: pipeline/qa_checks.py and tests/.
Task: Add hard checks for output duration (45–65 seconds), loudness (-14 LUFS
±1), true peak (≤ -1 dBTP), caption bounds, and sourced verified facts.
Return a readable PASS/FAIL report and exit nonzero on failure. Do not loosen
thresholds without owner approval.
```

## Q2 — Automated tests

```text
Role: QA agent. Files: tests/ and pipeline/qa_*.py.
Task: Add focused tests for valid and invalid timeline inputs, continuous scene
coverage, curated scene metadata, and the QA gate. Do not edit the schema or
weaken validation.
```

## U1 — Human approval

```text
Role: Publisher agent. File: pipeline/publish_approval.py.
Task: Send the rendered preview and its sources for human approval. Publishing
must remain blocked unless a human explicitly approves the video.
```

## U2 — YouTube upload

```text
Role: Publisher agent. File: pipeline/publish_youtube.py.
Task: Upload only after the QA gate passes and publish_approval.py returns
approved. Set status.containsSyntheticMedia = true. Keep OAuth credentials
local, and document API verification/privacy constraints.
```
