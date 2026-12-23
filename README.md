# Reels Factory

Automated production of vertical videos (1080x1920, 30 fps) for YouTube Shorts.
Human approval before publishing is part of the design.

## Editorial direction

The locked niche is short-form documentary: history, geopolitics, and
strategic business stories. The archival amber accent is `#d97706`; visual
beats change every 4–7 seconds with no empty frames. See
`config/style_guide.md` for the full palette and motion rules.

## Structure
```
AGENTS.md                        agent hierarchy and rules
.github/copilot-instructions.md  rules for Copilot Agent
docs/BACKLOG.md                  tasks per agent, in order
docs/PROMPTS.md                  ready-to-paste prompts per task
docs/schema-changes.md           schema change proposal; not the live contract
schemas/timeline.schema.json     CONTRACT pipeline <-> studio
examples/timeline.sample.json    example
config/                          style_guide.md (single source), used_topics.json
pipeline/
  audio_pipeline.py              Edge TTS, Whisper alignment, audio energy
  build_timeline.py              timeline assembly and validation
  run_mvp.py                     end-to-end CLI and sample mode
  validate_timeline.py           schema validation
studio/                          Remotion (React/TypeScript)
assets/                          sfx, bgm, 3D models
output/ temp/                    temporary (in .gitignore)
```

## First steps
```bash
cp .env.example .env            # fill in the keys
python -m venv .venv && source .venv/bin/activate
pip install -r pipeline/requirements.txt
python pipeline/validate_timeline.py examples/timeline.sample.json
python pipeline/run_mvp.py --sample

cd studio && npm install && npm run dev   # Remotion Studio
```

Review the locked niche and design rules in `config/style_guide.md`, then use
the current tasks in `docs/BACKLOG.md` and `docs/PROMPTS.md`.

## Current MVP pipeline

The existing Python implementation is organized into `audio_pipeline.py`,
`build_timeline.py`, and `run_mvp.py` (there are no numbered `1_...4_...`
pipeline modules). A live run synthesizes narration with Edge TTS, aligns words
with faster-whisper, extracts frame-level audio energy, builds
`temp/timeline.json`, and validates it:

```bash
python pipeline/run_mvp.py --text "A sourced documentary script..." \
  --fact "A verified claim" \
  --source-url "https://example.org/source" \
  --fact-verified \
  --scene-metadata temp/scenes.json
```

The scene metadata file is a JSON array with one curated entry per visual beat:
`label`, `headline`, `sceneType`, and optional `metric`, `year`, or `date`.
Labels and headlines are limited to 2–5 words; stat scenes require a numeric
metric.

`temp/remotion_props.json` is a Remotion input envelope containing the
schema-shaped timeline plus `audioEnergy`, `audioAvailable`, and
`sceneMetadata`. The latter fields are currently outside
`schemas/timeline.schema.json`; see `docs/schema-changes.md` for the pending
proposal. `python pipeline/run_mvp.py --sample` writes sample props without
requiring narration audio. To render the current props:

```bash
cd studio && npm run render
```
