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
  const countProgress = interpolate(frame, [0, Math.min(24, durationFrames)], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const progress = interpolate(frame, [0, durationFrames], [0, 100], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const displayValue = Math.round(parsed.value * countProgress).toLocaleString("en-US");

  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute",
          top: 184,
          left: 88,
          right: 88,
          opacity: motion.opacity,
          transform: `translateY(${(1 - motion.entrance) * 18}px)`,
        }}
      >
        <div
          style={{
            color: accentColor,
            fontFamily: "Inter, Helvetica, Arial, sans-serif",
            fontSize: 16,
            fontWeight: 800,
            letterSpacing: 4,
            textTransform: "uppercase",
            textShadow: "0 2px 16px rgba(0,0,0,0.8)",
          }}
        >
          {metadata.label}
        </div>
        <div
          style={{
            marginTop: 14,
            maxWidth: 900,
            color: "#f3f8ff",
            fontFamily: "Inter, Helvetica, Arial, sans-serif",
            fontSize: 70,
            fontWeight: 820,
            letterSpacing: -2.4,
            lineHeight: 0.98,
            textShadow: "0 5px 32px rgba(0,0,0,0.72)",
          }}
        >
          {metadata.headline}
        </div>
        <div
          style={{
            marginTop: 54,
            maxWidth: 820,
            color: accentColor,
            fontFamily: "Inter, Helvetica, Arial, sans-serif",
            fontSize: 128,
            fontWeight: 820,
            letterSpacing: -5,
            lineHeight: 0.95,
            fontVariantNumeric: "tabular-nums",
            textShadow: `0 4px 36px ${accentColor}55`,
          }}
        >
          {parsed.prefix}
          {displayValue}
          {parsed.suffix}
        </div>
        <div
          style={{
            width: 380,
            marginTop: 28,
            height: 2,
            background: "rgba(232,228,220,0.2)",
          }}
        >
          <div
            style={{
              width: `${progress}%`,
              height: "100%",
              background: accentColor,
              boxShadow: `0 0 16px ${accentColor}`,
            }}
          />
        </div>
      </div>
    </div>
  );
};
