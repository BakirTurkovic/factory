import React from "react";
import { Composition } from "remotion";
import { z } from "zod";
import { Reel, type ReelProps } from "./Reel";
import { FPS, HEIGHT, WIDTH } from "./constants";
import type { DocumentarySceneMetadata, NarratorCharacter, Timeline } from "./types";
import sample from "../../examples/timeline.sample.json";

const isNarratorCharacter = (value: unknown): value is NarratorCharacter => {
  if (typeof value !== "object" || value === null) return false;
  if (!("outfit" in value) || !("pose" in value)) return false;
  return (
    (value.outfit === "finance_suit" ||
      value.outfit === "tech_turtleneck" ||
      value.outfit === "history_coat" ||
      value.outfit === "editorial_casual") &&
    (value.pose === "explaining" ||
      value.pose === "serious" ||
      value.pose === "analytical")
  );
};

const isTimeline = (value: unknown): value is Timeline => {
  if (typeof value !== "object" || value === null) return false;
  if (
    !("meta" in value) ||
    !("character" in value) ||
    !("scenes" in value) ||
    !("facts" in value) ||
    !("captions" in value)
  ) {
    return false;
  }
  const meta = value.meta;
  return (
    isNarratorCharacter(value.character) &&
    typeof meta === "object" &&
    meta !== null &&
    "durationFrames" in meta &&
    typeof meta.durationFrames === "number" &&
    Array.isArray(value.scenes) &&
    Array.isArray(value.facts) &&
    Array.isArray(value.captions)
  );
};

const hexColorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const heroPropSchema = z.object({
  type: z.enum([
    "globe",
    "flag",
    "currency",
    "company_badge",
    "bar_chart",
    "trend_arrow",
    "document",
  ]),
  label: z.string().min(1).max(24),
  country_code: z.enum(["US", "DE", "JP", "GB", "FR"]).optional(),
}).strict();

const visualThemeSchema = z.object({
  palette: z.object({
    bg_top: hexColorSchema,
    bg_bottom: hexColorSchema,
    accent_hex: hexColorSchema,
  }).strict(),
  character: z.object({
    preset: z.enum(["executive", "engineer", "historian", "scientist", "diplomat"]),
    tie_or_accent_hex: hexColorSchema,
    handheld_prop: z.enum(["none", "briefcase", "tablet", "document", "microphone"]),
  }).strict(),
}).strict();

const propsSchema = z.object({
  timeline: z.custom<Timeline>(isTimeline),
  audioEnergy: z.array(z.number().min(0).max(1)).optional(),
  audioAvailable: z.boolean().optional(),
  sceneMetadata: z.array(
    z.object({
      label: z.string().refine((value) => value.trim().split(/\s+/).length >= 2 && value.trim().split(/\s+/).length <= 5),
      headline: z.string().refine((value) => value.trim().split(/\s+/).length >= 2 && value.trim().split(/\s+/).length <= 5),
      sceneType: z.enum(["dossier", "timeline", "stat", "route", "quote"]),
      metric: z.string().regex(/\d/).optional(),
      year: z.union([z.number().int(), z.string().min(1)]).optional(),
      date: z.string().min(1).optional(),
      hero_prop: heroPropSchema.optional(),
    }).strict(),
  ).optional(),
  visualTheme: visualThemeSchema.optional(),
  bgmPath: z.string().regex(/^audio\/bgm\/[^/]+\.(mp3|wav)$/i).optional(),
  characterAsset: z.string()
    .regex(/^character\/(finance_suit|tech_turtleneck|history_coat|editorial_casual)(_(explaining|serious|analytical))?\.png$/)
    .optional(),
});

export const Root: React.FC = () => {
  const timeline = sample as unknown as Timeline;
  return (
    <Composition<typeof propsSchema, ReelProps>
      id="Reel"
      component={Reel}
      schema={propsSchema}
      width={WIDTH}
      height={HEIGHT}
      fps={FPS}
      durationInFrames={timeline.meta.durationFrames}
      defaultProps={{
        timeline,
        audioEnergy: [],
        audioAvailable: false,
        sceneMetadata: [] as DocumentarySceneMetadata[],
        bgmPath: "audio/bgm/fallback-pulse.wav",
      }}
      calculateMetadata={({ props }) => ({
        durationInFrames: props.timeline.meta.durationFrames,
      })}
    />
  );
};
