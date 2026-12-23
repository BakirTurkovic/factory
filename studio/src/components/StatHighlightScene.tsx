import React from "react";
import { interpolate } from "remotion";
import { sceneMotion } from "./sceneMotion";
import type { SceneGraphicProps } from "./SceneGraphicProps";

const numericMetric = (metric: string): { prefix: string; value: number; suffix: string } | null => {
  const match = /[~+-]?(?:[$€£])?\d[\d,]*(?:\.\d+)?/.exec(metric);
  if (!match) return null;
  const value = Number(match[0].replace(/[^\d.]/g, ""));
  if (!Number.isFinite(value)) return null;
  return {
    prefix: metric.slice(0, match.index),
    value,
    suffix: metric.slice(match.index + match[0].length),
  };
};

export const StatHighlightScene: React.FC<SceneGraphicProps> = ({
  metadata,
  accentColor,
  frame,
  durationFrames,
  fps,
}) => {
  if (!metadata.metric) return null;
  const parsed = numericMetric(metadata.metric);
  if (!parsed) return null;
  const motion = sceneMotion(frame, durationFrames, fps);
  const countProgress = interpolate(frame, [0, durationFrames * 0.65], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const progress = interpolate(frame, [0, durationFrames], [0, 100], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const displayValue = Math.round(parsed.value * countProgress).toLocaleString("en-US");

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          boxSizing: "border-box",
          width: 820,
          padding: "56px 64px 48px",
          borderTop: `2px solid ${accentColor}`,
          borderBottom: "1px solid rgba(232,228,220,0.18)",
          background: "linear-gradient(180deg, rgba(26,28,30,0.88), rgba(13,15,17,0.68))",
          boxShadow: "0 30px 90px rgba(0,0,0,0.32)",
          opacity: motion.opacity,
          transform: `translateY(${(1 - motion.entrance) * 24}px)`,
        }}
      >
        <div
          style={{
            color: accentColor,
            fontFamily: "Inter, Helvetica, Arial, sans-serif",
            fontSize: 17,
            fontWeight: 800,
            letterSpacing: 4,
            textTransform: "uppercase",
          }}
        >
          {metadata.label}
        </div>
        <div
          style={{
            marginTop: 18,
            color: "#e8e4dc",
            fontFamily: "Georgia, 'Times New Roman', serif",
            fontSize: 116,
            fontWeight: 600,
            letterSpacing: -5,
            lineHeight: 1,
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {parsed.prefix}
          {displayValue}
          {parsed.suffix}
        </div>
        <div
          style={{
            marginTop: 24,
            color: "#94a3b8",
            fontFamily: "Inter, Helvetica, Arial, sans-serif",
            fontSize: 27,
            fontWeight: 600,
            lineHeight: 1.25,
          }}
        >
          {metadata.headline}
        </div>
        <div
          style={{
            marginTop: 36,
            height: 3,
            background: "rgba(232,228,220,0.16)",
          }}
        >
          <div
            style={{
              width: `${progress}%`,
              height: "100%",
              background: accentColor,
              boxShadow: `0 0 14px ${accentColor}88`,
            }}
          />
        </div>
      </div>
    </div>
  );
};
