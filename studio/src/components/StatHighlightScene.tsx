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
      <svg
        width="100%"
        height="100%"
        viewBox="0 0 1080 1920"
        preserveAspectRatio="none"
        style={{ position: "absolute", inset: 0 }}
        aria-hidden
      >
        <circle
          cx="700"
          cy="980"
          r="245"
          fill="none"
          stroke="rgba(213,229,255,0.18)"
          strokeWidth="1"
        />
        <circle
          cx="700"
          cy="980"
          r="220"
          fill="none"
          stroke={accentColor}
          strokeWidth="2"
          strokeDasharray="1560"
          strokeDashoffset={1560 * (1 - countProgress)}
          transform="rotate(-90 700 980)"
          opacity="0.75"
        />
        <path
          d="M90 1280 H990"
          stroke="rgba(213,229,255,0.22)"
          strokeWidth="1"
        />
      </svg>
      <div
        style={{
          position: "absolute",
          top: 700,
          left: 92,
          right: 92,
          opacity: motion.opacity,
          transform: `translateY(${(1 - motion.entrance) * 24}px)`,
        }}
      >
        <div
          style={{
            color: accentColor,
            fontFamily: "Inter, Helvetica, Arial, sans-serif",
            fontSize: 18,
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
            marginTop: 24,
            color: "#f3f8ff",
            fontFamily: "Inter, Helvetica, Arial, sans-serif",
            fontSize: 194,
            fontWeight: 820,
            letterSpacing: -7,
            lineHeight: 1,
            fontVariantNumeric: "tabular-nums",
            textShadow: "0 6px 40px rgba(0,0,0,0.72)",
          }}
        >
          {parsed.prefix}
          {displayValue}
          {parsed.suffix}
        </div>
        <div
          style={{
            marginTop: 30,
            maxWidth: 790,
            color: "#dce8f8",
            fontFamily: "Inter, Helvetica, Arial, sans-serif",
            fontSize: 30,
            fontWeight: 650,
            lineHeight: 1.2,
            textShadow: "0 2px 20px rgba(0,0,0,0.8)",
          }}
        >
          {metadata.headline}
        </div>
        <div
          style={{
            width: 440,
            marginTop: 44,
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
