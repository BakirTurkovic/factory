# Reels Factory Backlog

Assign one task at a time and follow the ownership rules in `AGENTS.md`.
Completed items describe current code; unchecked items are not implemented.

## Phase 0 — Contract and editorial direction

- [x] Maintain `schemas/timeline.schema.json`, the sample timeline, and
  `pipeline/validate_timeline.py`.
- [x] Lock the documentary niche and visual rules in
  `config/style_guide.md`.
- [x] Document the schema-to-Studio mismatch and a proposed resolution in
  `docs/schema-changes.md`. The schema itself has not been changed.

## Phase 1 — Studio

- [x] **S1** Remotion composition builds and renders schema-shaped timeline
  props at 1080x1920, 30 fps.
- [x] **S2** Single-word timed captions, emphasis styling, and safe-zone
  positioning.
- [ ] **S3** Use the timeline's declared `layout` and `camera` fields to select
  and animate the intended generic documentary layouts.
- [ ] **S4** Decide and implement handling for `overlay` fields; see the schema
  proposal before adding or removing contract fields.
- [x] **S5a** Render the generated narration track when `audioAvailable` is
  true.
- [ ] **S5b** Add BGM ducking and per-scene SFX from the timeline. These are not
  currently rendered.
- [x] **S6** Render the four metadata-driven documentary treatments:
  dossier, timeline, numeric stat, and route.

## Phase 2 — Pipeline

- [ ] **P1** Add sourced topic/script generation and automatic fact-checking.
  Custom claims currently require `--fact`, `--source-url`, and the human
  attestation flag `--fact-verified`; the MVP does not fact-check them.
- [x] **P2** `pipeline/audio_pipeline.py`: Edge TTS (Andrew Multilingual at
  +4%), faster-whisper word alignment, and normalized 30 fps audio energy.
- [ ] **P3** Prepare and license visual assets; the MVP currently uses generic
  renderer scenes rather than a separate asset-preparation stage.
- [x] **P4** `pipeline/build_timeline.py`: build a schema-shaped, contiguous
  timeline and invoke validation.
- [x] **P5a** `pipeline/run_mvp.py`: provide live and `--sample` end-to-end CLI
  paths.
- [ ] **P5b** Extend the MVP runner with resumable state, retries, and structured
  run logs; resumable orchestration is not implemented yet.

The current Python modules are `pipeline/run_mvp.py`,
`pipeline/build_timeline.py`, and `pipeline/audio_pipeline.py`; there are no
numbered `1_...4_...` modules.

## Phase 3 — QA

- [ ] **Q1** Add render QA for duration, loudness, true peak, caption bounds,
  verified sources, and the final MP4.
- [ ] **Q2** Add focused automated tests for valid and invalid pipeline data.

## Phase 4 — Publishing

- [ ] **U1** Add a human approval workflow for the rendered video and sources.
- [ ] **U2** Add YouTube Data API upload after QA and approval. Always set
  `containsSyntheticMedia: true`; check API verification/privacy constraints.

## Phase 5 — Learning loop

- [ ] Feed retention and performance data back into future topic selection.
