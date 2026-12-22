# PROMPTS for Copilot Agent

Rules: one prompt = one session = one task. After each task run the checks from `AGENTS.md`.
Every prompt begins with the same sentence, so it is written here only once:

> Read AGENTS.md and .github/copilot-instructions.md. Work only in the named folder. Do not change schemas/timeline.schema.json. At the end run `python pipeline/validate_timeline.py examples/timeline.sample.json` and `cd studio && npx tsc --noEmit` and fix any errors.

---

## S1 — Studio running
```
Role: Studio agent. Folder: studio/.
Task: run `npm install` and `npm run dev` in studio/ and verify that the "Reel" composition
renders in Remotion Studio with examples/timeline.sample.json (1080x1920, 30 fps).
Fix any errors without changing the schema. Add a short note to the README on how to run it.
Done when: in Studio I see 3 scenes and the captions "Trucks avoid left turns." with "left" in orange.
```

## S2 — Captions
```
Role: Studio agent. Folder: studio/src/.
Task: build components/KineticTitle.tsx that shows timeline.captions in groups of 2–4 words
(max 2 lines), word-level highlight in meta.accentColor, a "pop" animation (spring), white
text with a black outline for readability. Respect the SAFE constants from constants.ts.
Replace the simple Captions in Reel.tsx with this component.
Done when: captions never leave the safe zone, even with long words.
```

## S3 — First 3D scene
```
Role: Studio agent. Folder: studio/.
Task: add @remotion/three, three and @react-three/fiber (versions compatible with Remotion 4.0.250,
check the Remotion docs). Build components/ThreeHero.tsx: dark scene, one simple 3D object
(a cube or a procedural city of boxes), lighting, and a camera that moves according to
scene.camera.move (push_in, pull_out, orbit, pan) using useCurrentFrame(). No external models.
Use it when scene.layout === "three_hero".
Done when: scene 1 of the sample JSON shows a 3D object with camera movement.
```

## S4 — Layouts
```
Role: Studio agent. Folder: studio/src/.
Task: implement 3 layouts: three_hero (3D), split_info (title + text + overlay),
big_number (large number with animated count-up). Reel.tsx picks the component by scene.layout.
Add transitions between scenes (short push/fade, 6–10 frames). Do not add new schema fields.
If you need a new field, stop and write a proposal in docs/schema-changes.md.
```

## S5 — Audio
```
Role: Studio agent. Folder: studio/src/.
Task: add the audio layer: voiceover from audio.voiceover, bgm from audio.bgm with the volume from
bgmVolumeDb (convert dB to linear), and sfx from scene.sfx at the given frame. If a file does not
exist, skip it without crashing. Add ducking: bgm gets quieter while there is speech (captions active).
```

---

## P1 — Script (4 LLM calls)
```
Role: Pipeline agent. Folder: pipeline/.
Task: write 1_generate_script.py. Use the Gemini API (google-genai, key from .env) with 4 sequential
calls and strict JSON output: (1) Strategist: picks topic and hook, checks config/used_topics.json;
(2) Fact-check: returns facts[] with claim, sourceUrl and verified for the topic; a claim without a
source is discarded; (3) Writer: 140–160 words split by scene, tone from config/style_guide.md;
(4) Director: for each scene picks layout (never the same twice in a row), camera.move and sfx.
Output: temp/script.json. Add retry, logging and output validation. No network access besides the API calls.
```

## P2 — Voice and timing
```
Role: Pipeline agent. Folder: pipeline/.
Task: write 2_generate_audio.py. Input temp/script.json. Support two modes: --voice-file (my own
recording) and --tts (ElevenLabs, key from .env; add a comment that the license for commercial use
must be checked). Then run forced alignment against the script text (WhisperX or stable-ts) and
output temp/captions.json with words and startFrame/endFrame at 30 fps. Set highlight=true for the
key words the Writer marked.
```

## P4 — Build the timeline
```
Role: Pipeline agent. Folder: pipeline/.
Task: write 4_build_timeline.py: merges temp/script.json, temp/captions.json and the audio paths
into temp/timeline.json that MATCHES schemas/timeline.schema.json. Compute scene
startFrame/durationFrames from word timings (cut at sentence ends). At the end call validate_timeline.py.
```

---

## Q1 — QA wall
```
Role: QA agent. Files: pipeline/qa_checks.py and tests/.
Task: hard checks on output/reel.mp4 and temp/timeline.json: duration 45–65 s, loudness
-14 LUFS ±1 and true peak ≤ -1 dBTP (pyloudnorm or ffmpeg loudnorm), every claim has sourceUrl and
verified=true, topic is not in used_topics.json, captions inside the safe zone. Exit code 1 if
anything fails, with a readable report. Write pytest tests with one good and one bad example per check.
Do not loosen the thresholds.
```

## U1 — Approval
```
Role: Publisher agent. File: pipeline/publish_approval.py.
Task: send a preview (video or link) and the list of sources to Telegram (token from .env) with
"Approve" and "Reject" buttons. The function returns True only if I click Approve. A 24 h timeout
counts as rejected.
```

## U2 — YouTube upload
```
Role: Publisher agent. File: pipeline/publish_youtube.py.
Task: upload via YouTube Data API v3 (OAuth, client_secret.json and token.json stay local).
status.containsSyntheticMedia = true is mandatory. Default privacyStatus from .env (YOUTUBE_PRIVACY).
Run only if publish_approval returns True and qa_checks passes. After success delete temp/ and output/.
Add a comment that unverified API projects may only upload as private.
```

---

## Orchestrator (when everything else works)
```
Role: Pipeline agent. File: pipeline/run.py.
Task: orchestrator that runs steps 1→4, the render (`npm run render` in studio/), qa_checks,
approval and publishing, in that order. Keeps state in temp/state.json so it can resume after an
error. At the end adds the topic to config/used_topics.json. Logs go to output/run.log.
```
