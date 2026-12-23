# Schema change proposal: catalog-driven 3D stage

**Status:** Proposed; owner approval required before implementation.  
**Schema modified:** No.

## Proposal

Add a required `stage` object to each `scenes[]` item. It describes a 3D
composition using stable IDs from [`assets/models/catalog.json`](../assets/models/catalog.json):

```json
{
  "stage": {
    "environment": "obsidian_archive",
    "character": {
      "id": "documentary_host",
      "animation": "idle"
    },
    "props": ["globe"],
    "camera": {
      "move": "push_in",
      "target": "character"
    }
  }
}
```

`environment`, `character.id`, `character.animation`, every entry in `props`,
`camera.move`, and `camera.target` are catalog IDs. The initial catalog
provides one environment, one character, three supported character animations,
two props, and the camera move/target IDs needed by the stage object.
It is an ID registry only; wiring these IDs to actual 3D asset files is a
separate implementation step.

## Current contract context

The current Studio renderer does not consume `scenes[].layout`,
`scenes[].camera`, or `scenes[].overlay`. `sfx` is also currently unused, but
is outside this proposal. Curated labels and headlines currently travel in a
parallel `sceneMetadata` array in `temp/remotion_props.json`; this proposal
does not move that editorial data into the timeline.

## Existing fields and migration

The proposed `stage` replaces these scene fields:

| Existing field | Proposed replacement |
| --- | --- |
| `layout` | Environment, character, and prop composition; the renderer selects its 3D arrangement from the stage. |
| `camera` | `stage.camera.move` and `stage.camera.target`. Existing `zoomFrom`, `zoomTo`, and `shake` values are not carried forward by this proposal. |
| `overlay` | Catalog-backed character/prop presentation. Existing overlay strings require an explicit mapping or a separately approved 2D overlay design; they must not be copied as arbitrary IDs. |

`visual` and `sfx` are unchanged in this proposal. `visual` remains the
existing background/media reference; the renderer must treat it separately
from the catalog-selected 3D environment. `sfx` remains available for a
future audio implementation.

This is a breaking timeline-contract change: `layout` is currently required,
while `camera` and `overlay` are optional. Existing timelines must be migrated
by assigning catalog-valid stages before the new schema becomes active. Do not
silently invent a stage or fall back to an unknown ID.

## Pipeline and Remotion data flow

1. The pipeline selects or receives one curated stage per scene. It validates
   the IDs against `assets/models/catalog.json` before building the timeline.
2. `pipeline/run_mvp.py` writes each stage into its corresponding
   `timeline.scenes[i].stage`; scene order and frame ranges remain unchanged.
   The builder and timeline validator preserve and validate that object.
3. `temp/remotion_props.json` continues to wrap the timeline with render-only
   inputs such as `audioEnergy` and `audioAvailable`. The stage travels inside
   `timeline.scenes[]`; no parallel `stage` array or per-video renderer code is
   needed. Existing parallel `sceneMetadata` remains editorial display data,
   not a second source of stage IDs.
4. The generic Remotion renderer reads each scene's `stage` and resolves its
   environment, character animation, props, and camera through the same
   catalog. Catalog loading must remain local and deterministic.

## Validation rules

- Require `stage` on every scene; reject unknown keys and malformed object
  shapes.
- Require the exact stage members shown above. `props` is an array and may be
  empty; duplicate prop IDs are invalid.
- Require `environment` in the catalog's `environments`, `character.id` in
  `characters`, and `character.animation` in both `animations` and that
  character's supported-animation list.
- Require every prop ID in `props` to exist in the catalog's `props`; require
  `camera.move` and `camera.target` in `cameraMoves` and `cameraTargets`,
  respectively.
- Catalog IDs must be non-empty, unique within their collection, and
  case-sensitive. Any missing or unknown ID is a hard validation failure
  identifying the scene and field; there is no success-shaped fallback.
- Keep the catalog as the source of truth. JSON Schema validates the stage's
  structure and basic types; Python validation and Remotion's runtime guard
  check membership against the catalog so IDs are not duplicated as stale
  hard-coded enums.

## Approval gate

Approve this proposal before changing `schemas/timeline.schema.json`, timeline
builders/validators, generated Remotion props, or Studio types/rendering. Until
approval, this document and the catalog are proposals only; the existing
timeline contract remains unchanged.

## Approved change: topic-matched 3D narrator

**Status:** Approved by owner on 2026-12-23.
**Schema modified:** Yes.

Add a required video-level `character` object to the timeline. It selects the
animated 3D narrator's outfit and presentation pose for the whole reel:

```json
{
  "character": {
    "outfit": "history_coat",
    "pose": "analytical"
  }
}
```

`outfit` is one of `finance_suit`, `tech_turtleneck`, `history_coat`, or
`editorial_casual`. `pose` is one of `explaining`, `serious`, or `analytical`.
The outfit drives the 3D narrator's jacket, shirt, and accent colors; the pose
and active scene type guide the narrator's procedural gestures.

The Director chooses the outfit and pose from the topic: finance, economics,
politics, or business favor `finance_suit`; AI, science, or startups favor
`tech_turtleneck`; history or geopolitics favor `history_coat`; general topics
favor `editorial_casual`. The pose should match the narration's intent and
tone.

### Pipeline and renderer flow

1. The Director returns `character` alongside `sceneMetadata`; the script
   contract validates the exact object shape and enum values.
2. `run_mvp.py` passes the validated character into `build_timeline.py`.
3. The timeline stores `character` at its root and Remotion props carry that
   timeline unchanged.
4. Studio loads the CC0 animated character model and its idle/walk clips.
   `AnimatedNarratorModel` applies the selected outfit colors and synchronizes
   scene-aware gestures and transitions to Remotion frames.

### Validation and compatibility

- Require `character` at the timeline root.
- Require exactly `outfit` and `pose`; reject additional properties.
- Validate both values against the enums above.
- Existing timeline files must gain a valid `character` object before they can
  pass the updated schema. The sample timeline and pipeline tests must be
  updated together.
