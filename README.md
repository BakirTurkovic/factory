# Reels Factory

Automated production of vertical videos (1080x1920, 30 fps) for YouTube Shorts.
Human approval before publishing is part of the design.

## Structure
```
AGENTS.md                        agent hierarchy and rules
.github/copilot-instructions.md  rules for Copilot Agent
docs/BACKLOG.md                  tasks per agent, in order
docs/PROMPTS.md                  ready-to-paste prompts per task
schemas/timeline.schema.json     CONTRACT pipeline <-> studio
examples/timeline.sample.json    example
config/                          style_guide.md, used_topics.json
pipeline/                        Python (LLM, voice, timing, QA, publishing)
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

cd studio && npm install && npm run dev   # Remotion Studio
```

Then open `docs/PROMPTS.md` and give the agent task **S1**.
Fill in `config/style_guide.md` first.
