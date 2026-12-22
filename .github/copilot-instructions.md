# Copilot instructions — Reels Factory

Read `AGENTS.md` before every task.

## Mandatory
- Video: 1080x1920, **30 fps**, 45–65 s.
- **Do not change `schemas/timeline.schema.json`.** Only the Lead agent does that, with the project owner's approval.
- Work only in the folder assigned in the task (pipeline/ or studio/).
- `studio/src/Reel.tsx` stays generic and reads `timeline.json`. Do not write per-video code.
- Safe zone: 160 px top, 380 px bottom, 80 px left/right. Constants are in `studio/src/constants.ts`.
- Never commit `.env`, `token.json`, `output/`, `temp/`.
- Read API keys from `.env` (see `.env.example`), never hardcode them.
- YouTube upload: always `status.containsSyntheticMedia = true`, and only after human approval.

## Before finishing a task, run
```
python pipeline/validate_timeline.py examples/timeline.sample.json
cd studio && npx tsc --noEmit
```

## Code style
- Python 3.11+, type hints, `pathlib`, no global state.
- TypeScript strict, functional React components, frame-based animation via `useCurrentFrame()` and `interpolate()`.
- No new dependencies without a reason; if you add one, explain it in the PR description.
