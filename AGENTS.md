# AGENTS.md — Reels Factory

Every coding agent (Copilot Agent, Claude Code, Cursor, ...) must read this whole file before working.

Project: automated production of vertical videos (1080x1920, 30 fps, ~60 s) for YouTube Shorts.
Key rule: **`schemas/timeline.schema.json` is the contract** between the pipeline (Python) and the studio (Remotion).
Nobody changes the schema except the Lead agent, with the project owner's approval.

---

## A. Agent hierarchy for BUILDING (coding agents)

```
                    OWNER (you)
        approves schema changes, API keys, publishing
                         │
                  ┌──────┴──────┐
                  │  LEAD       │  owns: schemas/, AGENTS.md, docs/, config/
                  │  (Architect)│  assigns tasks, reviews, guards the contract
                  └──────┬──────┘
      ┌─────────────┬────┴────────┬──────────────┐
      ▼             ▼             ▼              ▼
┌───────────┐ ┌───────────┐ ┌───────────┐ ┌─────────────┐
│ PIPELINE  │ │  STUDIO   │ │    QA     │ │  PUBLISHER  │
│  agent    │ │  agent    │ │   agent   │ │   agent     │
│ pipeline/ │ │ studio/   │ │ pipeline/ │ │ pipeline/   │
│ (1–4)     │ │ (Remotion │ │ qa_*.py   │ │ publish_*.py│
│           │ │  + 3D)    │ │ tests/    │ │             │
└───────────┘ └───────────┘ └───────────┘ └─────────────┘
```

| Agent | Owns | May | Must NOT |
|---|---|---|---|
| **Lead** | `schemas/`, `docs/`, `AGENTS.md`, `config/` | change the schema (with approval), assign tasks | write feature code in other agents' folders |
| **Pipeline** | `pipeline/0..4_*.py` | LLM calls, TTS, alignment, building `timeline.json` | change the schema, touch `studio/` |
| **Studio** | `studio/` | components, 3D scenes, layouts, captions | change the schema, touch `pipeline/` |
| **QA** | `pipeline/qa_*.py`, `tests/` | hard checks, tests | loosen thresholds without approval |
| **Publisher** | `pipeline/publish_*.py` | YouTube API, approval (Telegram) | publish without approval or without `containsSyntheticMedia` |

Working rules:
1. One task = one agent = one folder. Cross the boundary only through `timeline.json`.
2. Schema change: Lead writes a proposal in `docs/schema-changes.md`, the owner approves, only then code.
3. Every PR/commit must pass: `python pipeline/validate_timeline.py examples/timeline.sample.json` and `cd studio && npx tsc --noEmit`.
4. Never commit `.env`, tokens, `output/` or `temp/`.

---

## B. Agent hierarchy in the PIPELINE (runtime LLM roles)

```
                 ORCHESTRATOR (pipeline/run.py)
                 holds state, retries, logs
                          │
   ┌──────────┬───────────┼────────────┬─────────────┐
   ▼          ▼           ▼            ▼             ▼
STRATEGIST → FACT-CHECK → WRITER →   DIRECTOR   →  (parallel)
topic+hook   sources,     script     scenes, layout,  ├─ VOICE+TIMING
dedupe       claims       per scene  camera, SFX      └─ VISUAL (3D/assets)
                                                          │
                                                          ▼
                                               EDITOR (Remotion render)
                                                          ▼
                                                  QA GATE (hard)
                                                          ▼
                                            HUMAN: approve / reject
                                                          ▼
                                                  PUBLISHER (YouTube)
```

| Runtime agent | Input | Output | Rule |
|---|---|---|---|
| **Strategist** | `config/style_guide.md`, `config/used_topics.json` | topic + hook (first 2 s) | never repeats a topic; hook must contain a concrete claim |
| **Fact-check** | topic/claims | `facts[]` with source (URL) | a claim without a source is discarded |
| **Writer** | verified facts | text per scene, 140–160 words | tone from the style guide, no banned phrases |
| **Director** | text | scenes: layout, camera, overlay, SFX | picks layouts; never the same layout twice in a row |
| **Voice+Timing** | text | `voice.mp3`, word timestamps (forced alignment) | voice: your own recording or a licensed TTS |
| **Visual** | scenes | 3D scene / asset reference | only own or licensed assets |
| **Editor** | `timeline.json` | `output/reel.mp4` | Remotion only, no hand-written code per video |
| **QA gate** | mp4 + json | PASS/FAIL | FAIL = does not go to approval |
| **Publisher** | approved mp4 | YouTube upload | `containsSyntheticMedia: true`, only after approval |

---

## Technical standards
- 1080x1920, **30 fps**, duration 45–65 s.
- Safe zone: 160 px top, 380 px bottom, 80 px left/right (platform UI covers the edges).
- Loudness: target -14 LUFS (±1), true peak ≤ -1 dBTP.
- Captions: max 2 lines, key word in the accent color.
- Cut or change shot every 2–4 s; cuts follow speech, beat only loosely.
- Every claim in the video must exist in `facts[]` with a source.
