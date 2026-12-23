// Must match schemas/timeline.schema.json. Do not change without the Lead agent.

export type Layout = "three_hero" | "split_info" | "big_number";

export interface Caption {
  word: string;
  startFrame: number;
  endFrame: number;
  highlight: boolean;
}

// Additional render props; these fields are not part of the timeline contract.
export type DocumentarySceneType = "dossier" | "timeline" | "stat" | "route" | "quote";

export type HeroPropType =
  | "globe"
  | "flag"
  | "currency"
  | "company_badge"
  | "bar_chart"
  | "trend_arrow"
  | "document";

// Scene-level render metadata carried beside the timeline contract.
export interface HeroProp {
  type: HeroPropType;
  label: string;
  country_code?: "US" | "DE" | "JP" | "GB" | "FR";
}

export interface DocumentarySceneMetadata {
  label: string;
  headline: string;
  sceneType: DocumentarySceneType;
  metric?: string;
  year?: number | string;
  date?: string;
  hero_prop?: HeroProp;
}

// Render-only sidecar data from remotion_props.json, never part of the timeline.
export interface VisualTheme {
  palette: {
    bg_top: string;
    bg_bottom: string;
    accent_hex: string;
  };
  character: {
    preset: "executive" | "engineer" | "historian" | "scientist" | "diplomat";
    tie_or_accent_hex: string;
    handheld_prop: "none" | "briefcase" | "tablet" | "document" | "microphone";
  };
}

export interface Scene {
  id: number;
  startFrame: number;
  durationFrames: number;
  layout: Layout;
  visual: { type: "three" | "image" | "video" | "color"; ref: string };
  camera?: {
    move?: "static" | "push_in" | "pull_out" | "orbit" | "pan";
    zoomFrom?: number;
    zoomTo?: number;
    shake?: number;
  };
  overlay?: string;
  sfx?: { file: string; frame: number; volumeDb?: number }[];
}

export type NarratorOutfit =
  | "finance_suit"
  | "tech_turtleneck"
  | "history_coat"
  | "editorial_casual";
export type NarratorPose = "explaining" | "serious" | "analytical";

export interface NarratorCharacter {
  outfit: NarratorOutfit;
  pose: NarratorPose;
}

// Studio-only scene data; this does not extend timeline.schema.json.
export interface SceneStage {
  environment: string;
  character: { id: string; animation: string };
  props: string[];
  camera: { move: string; target: string };
}

export interface Timeline {
  meta: {
    title: string;
    language: string;
    fps: 30;
    width: 1080;
    height: 1920;
    durationFrames: number;
    accentColor: string;
    bpm?: number;
  };
  audio: { voiceover: string; bgm?: string; bgmVolumeDb?: number };
  facts: { claim: string; sourceUrl: string; verified: boolean }[];
  character: NarratorCharacter;
  scenes: Scene[];
  captions: Caption[];
  disclosure: { syntheticMedia: boolean };
}

export type RenderScene = Scene & { stage?: SceneStage };
export type RenderTimeline = Omit<Timeline, "scenes"> & { scenes: RenderScene[] };
