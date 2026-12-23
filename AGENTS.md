# AGENTS.md — Reels Factory

Every coding agent must read this file before working.

Project: automated production of short-form documentary videos (1080x1920,
30 fps, 45–65 seconds) for YouTube Shorts.

The timeline schema is the contract between the Python pipeline and Remotion.
Do not change `schemas/timeline.schema.json` without an owner-approved proposal
written by the Lead in `docs/schema-changes.md`.

---

## A. Agent ownership

| Agent | Owns | May | Must NOT |
|---|---|---|---|
| **Lead** | `AGENTS.md`, `README.md`, `docs/`, `.github/`, `config/`, `schemas/` | maintain project direction and propose schema changes | implement feature code outside its assigned scope |
| **Pipeline** | `pipeline/` | TTS, word alignment, audio energy, timeline building and validation | change the schema or edit `studio/` |
| **Studio** | `studio/` | generic Remotion renderer, scene components, captions and layouts | change the schema or edit `pipeline/` |
| **QA** | `pipeline/qa_*.py`, `tests/` | hard checks and focused tests | loosen thresholds without approval |
| **Publisher** | `pipeline/publish_*.py` | approval workflow and YouTube API integration | publish without approval or without `containsSyntheticMedia` |

Pipeline/Studio integration currently uses a schema-shaped `timeline.json`
inside `temp/remotion_props.json`, with additional render inputs for audio
energy, audio availability, and curated scene metadata. Those extra inputs are
not yet part of the schema; see `docs/schema-changes.md`. Do not silently add
contract fields.

### Current implementation

The active Python modules are:

- `pipeline/audio_pipeline.py`: Edge TTS, faster-whisper word alignment, and
  per-frame audio energy.
- `pipeline/build_timeline.py`: schema-shaped timeline assembly and validator
  invocation.
- `pipeline/run_mvp.py`: CLI connecting audio generation, scene segmentation,
  structured scene metadata, and timeline creation.
- `pipeline/validate_timeline.py`: JSON Schema validation.

There are no numbered `1_...4_...` pipeline modules. Automated topic
generation, fact-checking, publishing, BGM/SFX, and full QA are future work
tracked in `docs/BACKLOG.md`.

### Working rules

1. One task = one assigned scope. Cross pipeline/studio only through the
   timeline contract and its explicitly documented Remotion props envelope.
2. Schema change: the Lead writes a proposal in `docs/schema-changes.md`; the
   owner approves it; only then may the schema and dependent code change.
3. Before finishing code tasks, run:
   `python pipeline/validate_timeline.py examples/timeline.sample.json` and
   `cd studio && npx tsc --noEmit`.
4. Never commit `.env`, tokens, `output/`, or `temp/`.

---

## B. Current MVP data flow

```text
run_mvp.py
  ├─ audio_pipeline.generate_tts (Edge TTS, Andrew Multilingual, +4%)
  ├─ audio_pipeline.align_words (faster-whisper)
  ├─ audio_pipeline.extract_audio_energy (30 fps RMS)
  ├─ build_timeline.py (continuous 4–7 second scene segments)
  ├─ validate_timeline.py
  └─ temp/remotion_props.json
       └─ studio/src/Reel.tsx (generic Remotion render)
```

`--sample` creates render props without TTS or Whisper. For custom narration,
`--fact`, `--source-url`, and `--fact-verified` are required together; the last
flag is an explicit human attestation, not an automatic fact-check. Optional
`--scene-metadata` supplies one curated metadata object per visual scene.
Labels and headlines must be intentional 2–5 word phrases and must never be
sliced from narration.

Planned runtime roles such as Strategist, Fact-checker, Writer, Director, and
Publisher are not implemented as autonomous agents in the current MVP. See
`docs/BACKLOG.md` before extending the pipeline.

---

## C. Locked editorial and technical standards

- Niche: short-form documentary stories about history, geopolitics, and
  strategic business decisions. See `config/style_guide.md`.
- Format: 1080x1920, **30 fps**, duration 45–65 seconds.
- Palette: obsidian `#0b0d10`, parchment `#e8e4dc`, archival amber `#d97706`,
  muted slate `#94a3b8`, warm-white captions `#f5f2eb`.
- Safe zone: 160 px top, 380 px bottom, and 80 px left/right; constants live in
  `studio/src/constants.ts`.
- New visual beat every 4–7 seconds; scene segments are contiguous from the
  first frame through the last, with no empty frames.
- Every scene receives a subtle scale drift from 1.0 to 1.06.
- Captions are single-word timed by audio and remain in the bottom safe zone;
  numbers, years, and selected emphasis use archival amber.
- Every factual claim shown must exist in `facts[]` with a source URL.
- Loudness target is -14 LUFS (±1) and true peak ≤ -1 dBTP; the MVP does not
  currently enforce these audio-mix targets.
- YouTube upload must set `status.containsSyntheticMedia = true` and happen
  only after human approval.
