# Copilot instructions — Reels Factory

Read `AGENTS.md` before every task and stay within the folder or files assigned
for that task. The Lead owns `AGENTS.md`, `README.md`, `docs/`, `.github/`, and
`config/`; Pipeline owns the current Python pipeline; Studio owns `studio/`.

## Project contract and current architecture

- Video format: 1080x1920, **30 fps**, 45–65 seconds.
- **Do not change `schemas/timeline.schema.json`** unless the owner approves a
  proposal from the Lead in `docs/schema-changes.md`.
- The current Python modules are `pipeline/run_mvp.py`,
  `pipeline/build_timeline.py`, and `pipeline/audio_pipeline.py`, plus
  `pipeline/validate_timeline.py`. Do not assume numbered `1_...4_...` modules
  exist.
- `studio/src/Reel.tsx` must remain generic. It renders the validated timeline
  from the `temp/remotion_props.json` envelope; do not put per-video content or
  transcript-derived labels in renderer code.
- The props envelope currently carries `audioEnergy`, `audioAvailable`, and
  `sceneMetadata` alongside `timeline`. Do not silently add those fields to the
  timeline contract; follow the schema proposal and approval process.
- Use the safe-zone constants in `studio/src/constants.ts`: 160 px top,
  380 px bottom, and 80 px left/right.

## Locked editorial style

- Niche: short-form documentary stories about history, geopolitics, and
  strategic business.
- Palette: obsidian `#0b0d10`, parchment `#e8e4dc`, archival amber `#d97706`,
  muted slate `#94a3b8`, and warm-white captions `#f5f2eb`.
- New visual beat every 4–7 seconds; scenes must cover the timeline
  continuously with no empty frames.
- Keep scene scale drift subtle (1.0 to 1.06). Titles and labels are curated
  2–5 word phrases, never raw narration fragments.
- Stat scenes require an actual numeric metric. Use years and claims only when
  supported by sources.
- See `config/style_guide.md` for the single source of truth.

## Safety and output

- Never commit `.env`, tokens, `output/`, or `temp/`.
- Read API keys from `.env` (see `.env.example`); never hardcode them.
- YouTube uploads must set `status.containsSyntheticMedia = true` and happen
  only after human approval.
- Do not add dependencies without a reason; document the reason in the PR.

## Before finishing code tasks

Run:

```bash
python pipeline/validate_timeline.py examples/timeline.sample.json
cd studio && npx tsc --noEmit
```

Use Python 3.11+ with type hints and `pathlib`. Keep TypeScript strict and use
functional React components with frame-based Remotion animation.
