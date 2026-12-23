import type { DocumentarySceneMetadata, VisualTheme } from "../types";

export type SceneThemeKind =
  | "finance"
  | "geopolitics"
  | "science"
  | "business"
  | "general";

export interface SceneTheme {
  kind: SceneThemeKind;
  background: string;
  bgTop: string;
  bgBottom: string;
  glow: string;
  accent: string;
  secondary: string;
  grid: string;
  floor: string;
}

const THEMES: Record<SceneThemeKind, SceneTheme> = {
  finance: {
    kind: "finance",
    background: "#091322",
    bgTop: "#091322",
    bgBottom: "#101d31",
    glow: "#1d57a3",
    accent: "#ffc15b",
    secondary: "#43d9ff",
    grid: "#38bdf8",
    floor: "#101d31",
  },
  geopolitics: {
    kind: "geopolitics",
    background: "#0a1428",
    bgTop: "#0a1428",
    bgBottom: "#111c35",
    glow: "#233b88",
    accent: "#55d9ff",
    secondary: "#8b91ff",
    grid: "#48c9f5",
    floor: "#111c35",
  },
  science: {
    kind: "science",
    background: "#0a1229",
    bgTop: "#0a1229",
    bgBottom: "#121a36",
    glow: "#3942a8",
    accent: "#64efff",
    secondary: "#b28aff",
    grid: "#46d8fa",
    floor: "#121a36",
  },
  business: {
    kind: "business",
    background: "#0a1725",
    bgTop: "#0a1725",
    bgBottom: "#102632",
    glow: "#16657a",
    accent: "#55e6c1",
    secondary: "#ffc15b",
    grid: "#49dfd0",
    floor: "#102632",
  },
  general: {
    kind: "general",
    background: "#0b1427",
    bgTop: "#0b1427",
    bgBottom: "#121c34",
    glow: "#2b438d",
    accent: "#65dcff",
    secondary: "#ffad67",
    grid: "#49cafa",
    floor: "#121c34",
  },
};

const matchesAny = (text: string, terms: string[]): boolean =>
  terms.some((term) => text.includes(term));

export const getSceneTheme = (
  topic: string,
  metadata: DocumentarySceneMetadata,
  visualTheme?: VisualTheme,
): SceneTheme => {
  const text = `${topic} ${metadata.label} ${metadata.headline} ${metadata.metric ?? ""} ${metadata.date ?? ""}`.toLowerCase();

  let theme: SceneTheme;
  if (
    /(^|\W)ai($|\W)/.test(text) ||
    matchesAny(text, [
      "artificial intelligence",
      " ai ",
      "science",
      "scientific",
      "technology",
      "technological",
      "computer",
      "transistor",
      "chip",
      "space",
      "apollo",
      "crisper",
      "crispr",
      "satellite",
      "invention",
    ])
  ) {
    theme = THEMES.science;
  } else if (
    matchesAny(text, [
      "econom",
      "finance",
      "financial",
      "currency",
      "dollar",
      "nixon",
      "bank",
      "market",
      "stock",
      "plaza accord",
      "oil embargo",
      "inflation",
      "gold",
    ])
  ) {
    theme = THEMES.finance;
  } else if (
    matchesAny(text, [
      "geopolit",
      "war",
      "treaty",
      "missile",
      "invasion",
      "empire",
      "border",
      "diplom",
      "revolution",
      "berlin",
      "cuba",
      "suez",
      "cold war",
      "president",
      "summit",
      "history",
      "historical",
      "napoleon",
      "campaign",
    ])
  ) {
    theme = THEMES.geopolitics;
  } else if (
    matchesAny(text, [
      "business",
      "company",
      "corporate",
      "shipping",
      "container",
      "trade",
      "industry",
      "nintendo",
      "startup",
      "brand",
      "manufactur",
    ])
  ) {
    theme = THEMES.business;
  } else {
    theme = THEMES.general;
  }
  if (!visualTheme) return theme;

  const { bg_top: bgTop, bg_bottom: bgBottom, accent_hex: accent } =
    visualTheme.palette;
  return {
    ...theme,
    background: bgTop,
    bgTop,
    bgBottom,
    accent,
    glow: accent,
  };
};
