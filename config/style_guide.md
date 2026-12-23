# Factory Documentary Style Guide

## Locked niche

Short-form documentaries about history, geopolitics, and strategic business
stories. Present researched events and decisions with context, evidence, and
consequences. This is not a generic technology explainer or breaking-news
commentary channel.

## Tone and story

- Be direct, curious, measured, and human; avoid AI-sounding filler and clichés.
- Use short sentences and one clear idea per scene.
- Open with a concrete claim, consequence, or question supported by a source.
- Do not use “Did you know?”, “You won't believe,” or “In this video.”
- Build a 45–65 second story from hook, context, decision or conflict, evidence,
  consequence, and a concise close.
- Every factual claim must be represented by a verified fact with a source URL.

## Visual identity

| Role | Color |
| --- | --- |
| Background | Charcoal obsidian `#0b0d10` |
| Editorial text | Warm parchment `#e8e4dc` |
| Accent | Archival amber `#d97706` |
| Secondary information | Muted slate `#94a3b8` |
| Captions | Warm white `#f5f2eb` |

Use a restrained radial atmosphere, subtle vignette, faint archival hairlines,
and very light film grain. Avoid neon glows and high-contrast cyber grids.

## Typography and captions

- Use an editorial serif for titles, dates, and major figures.
- Use a crisp sans-serif for captions, labels, source citations, and data.
- Keep captions in the bottom safe zone; highlight numbers, years, and selected
  key words in archival amber.

## Pacing and motion

- Render at 1080x1920, 30 fps, within the 45–65 second timeline contract.
- Introduce a new visual beat every 4–7 seconds.
- Keep beats contiguous from frame zero through the final frame; no empty or
  dead frames.
- Give each scene a subtle continuous Ken Burns drift from scale 1.0 to 1.06,
  with restrained spring-based entrances and exits.
- Motion should support chronology, geography, evidence, or consequence.

## Scene metadata

- Curate every scene `label` and `headline` as intentional 2–5 word phrases.
- Use structured scene metadata; never slice narration or word captions into
  diagram labels, headlines, or comparison cards.
- Use a `stat` scene only when a real numeric metric is supplied. Never invent
  values or display generic metric placeholders.
- Use years and dates only when supported by the story's sources.
- Keep diagram labels short and purposeful.

## Boundaries

- Do not provide health, investment, or legal advice.
- Geopolitical stories should be contextual and evidence-led, not partisan
  advocacy or unsourced breaking-news claims.
- Keep titles, source citations, and captions inside the safe-zone margins in
  `studio/src/constants.ts`.
