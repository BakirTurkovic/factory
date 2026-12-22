# BACKLOG — tasks per agent, in order

Give an agent **one task at a time**. Every task has a definition of done.

## Phase 0 — Contract (Lead)
- [x] `schemas/timeline.schema.json`, `examples/timeline.sample.json`, `pipeline/validate_timeline.py`
- [ ] Lead: fill in `config/style_guide.md` with your taste (tone, hooks, banned phrases, niche).

## Phase 1 — Look (Studio agent) — THE MOST IMPORTANT PHASE
1. **S1** Run `npm install` and `npm run dev` in `studio/`; the sample timeline must show in Remotion Studio.
   Done when: you see a 1080x1920 preview with captions.
2. **S2** `KineticTitle` / animated captions: word-level highlight, accent color, pop animation, safe zone.
3. **S3** First 3D scene via `@remotion/three` (react-three-fiber): one recognizable "world" (e.g. a top-down 3D city/object); the camera moves according to `scene.camera`.
4. **S4** Layouts: build 3 different layouts (`three_hero`, `split_info`, `big_number`). `Reel.tsx` picks by `scene.layout`.
5. **S5** Audio layer: voiceover + bgm (ducking) + SFX per `scene.sfx`.
   Phase done when: one hand-written `timeline.json` produces a video you like.

## Phase 2 — Pipeline (Pipeline agent)
1. **P1** `1_generate_script.py`: Strategist → Fact-check → Writer → Director (4 LLM calls, strict JSON, validated against the schema).
2. **P2** `2_generate_audio.py`: voice (your recording or ElevenLabs after checking the license) + forced alignment (WhisperX/stable-ts) → word timestamps.
3. **P3** `3_prepare_visuals.py`: maps scenes to 3D scenes / asset references.
4. **P4** `4_build_timeline.py`: merges everything into `timeline.json`, validates against the schema.
5. **P5** `run.py`: orchestrator (state, retry, logs, `used_topics.json`).

## Phase 3 — QA (QA agent)
1. **Q1** `qa_checks.py`: duration 45–65 s, LUFS -14 ±1, captions inside the safe zone, every claim has a source, topic not in `used_topics.json`.
2. **Q2** tests in `tests/` (pytest) with good/bad examples.

## Phase 4 — Publishing (Publisher agent)
1. **U1** Telegram/Discord bot: sends preview + sources, waits for "Approve/Reject".
2. **U2** `publish_youtube.py`: YouTube Data API v3, `containsSyntheticMedia: true`, delete `temp/` after success.
   Note: check the API verification status (unverified projects may only upload as private).

## Phase 5 — Learning loop (later)
- Pull retention/view data back into the knowledge base for the Strategist and Writer.
