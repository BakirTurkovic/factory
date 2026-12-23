# Factory Documentary Style Guide

## Editorial niche

Factory produces short-form documentary stories about history, geopolitics, and
strategic business decisions. Each reel should feel researched, measured, and
human—not like a generic technology explainer or a rapid slideshow.

## Locked visual identity

| Role | Color |
| --- | --- |
| Background | Charcoal obsidian `#0b0d10` |
| Editorial text | Warm parchment `#e8e4dc` |
| Accent | Archival amber `#d97706` |
| Secondary information | Muted slate `#94a3b8` |
| Caption text | Warm white `#f5f2eb` |

Use a restrained radial atmosphere, subtle vignette, faint archival hairlines,
and very light film grain. Avoid neon glows, high-contrast cyber grids, and
decorative effects that compete with the story.

## Typography

- Use a clean editorial serif for titles, dates, and major figures.
- Use a crisp sans-serif for captions, labels, source citations, and data.
- Keep captions readable and short; highlight numbers, years, and selected key
  words in archival amber.

## Pacing and motion

- Render at 1080x1920 and 30 fps.
- Change visual beat every 4–7 seconds.
- Keep scene segments contiguous from frame zero through the final frame; do
  not leave empty or dead frames.
- Every scene receives a continuous, subtle Ken Burns drift from scale 1.0 to
  1.06, with restrained spring-based entrances and exits.
- Motion should support chronology, geography, evidence, and consequence—not
  imitate a dashboard or game interface.

## Scene metadata and story discipline

- Curate each scene's `label` and `headline` as intentional phrases of 2–5
  words. Use the structured scene metadata in `remotion_props.json`.
- Never slice raw narration or word captions into diagram labels, headlines, or
  split-comparison cards.
- Use `stat` scenes only when a real numeric metric is supplied. Never invent
  values or render generic metric placeholders.
- Use years and dates only when supported by the story's sources.
- Keep diagrams legible and purposeful; route labels should identify strategic
  points rather than repeat narration.

## Sources and safe zones

- Every factual claim shown in the reel must be represented by a verified
  timeline fact with its source URL.
- Keep titles, source citations, and captions within the safe-zone margins
  defined in `studio/src/constants.ts`.
