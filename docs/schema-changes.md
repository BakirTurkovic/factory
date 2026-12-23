# Timeline schema change proposal

**Status:** Proposed; owner approval required.  
**Schema modified:** No.

## Current contract usage

`studio/src/types.ts` mirrors the schema, but a type declaration is not runtime
use. The current Studio components do not read these scene-level fields:

| Schema field | Current Studio behavior |
| --- | --- |
| `scenes[].layout` | Not read. `SceneArtwork` selects a treatment from `sceneMetadata[].sceneType`. |
| `scenes[].camera` | Not read. `Reel.tsx` applies its own generic 1.0→1.06 scale drift. |
| `scenes[].overlay` | Not read or rendered. |
| `scenes[].sfx` | Not read or played. |

Studio does use scene IDs and frame ranges, `visual.type/ref` for scene
backgrounds, timeline facts, and word captions. The voiceover path in
`timeline.audio.voiceover` is also not currently read directly; `AudioTrack`
uses the Remotion props flag `audioAvailable` and `staticFile("narration.mp3")`.

The pipeline currently sends curated `sceneMetadata` as a parallel array in
`temp/remotion_props.json`, outside the schema-shaped `timeline`. Each entry
contains `label`, `headline`, `sceneType`, and optional `metric`, `year`, or
`date`. Studio requires this data for its dossier, timeline, stat, and route
treatments.

## Options

### A. Remove unused fields

Remove `layout`, `camera`, `overlay`, and `sfx` from the schema and sample if
they are not part of the intended renderer. Before doing so, also update
`pipeline/run_mvp.py`, `pipeline/build_timeline.py`, schema types, and any
external timeline producers. This is a breaking contract change and leaves no
place in the contract for camera/layout directives if those are wanted later.

### B. Add per-scene `sceneMetadata` — recommended

Add an optional `sceneMetadata` object to each `scenes[]` item:

```json
{
  "sceneMetadata": {
    "label": "FUEL SAVINGS",
    "headline": "Ten million gallons",
    "sceneType": "stat",
    "metric": "10M gallons",
    "year": 2026,
    "date": "2026-01-15"
  }
}
```

The proposed object should require `label`, `headline`, and `sceneType`
(`dossier`, `timeline`, `stat`, `route`, or `quote`); `metric`, `year`, and
`date` remain optional. The pipeline should continue enforcing 2–5 words for
labels/headlines, require a numeric metric for `stat`, and accept dates only
when source-supported.

If approved, migrate `sceneMetadata` from the parallel Remotion props array to
each timeline scene, update the schema, Python builder/validator inputs,
`studio/src/types.ts`, `Root.tsx`, and `Reel.tsx` together. Keep
`audioEnergy` and the audio-file availability flag as render-only props unless
a separate contract need is approved.

## Recommendation

Approve option B. Keep `layout`, `camera`, `overlay`, and `sfx` in the contract
for now and create follow-up Studio tasks to consume them. This avoids an
immediate breaking removal while bringing curated scene content into the
pipeline–Studio contract. Do not implement until the owner approves this
proposal.
