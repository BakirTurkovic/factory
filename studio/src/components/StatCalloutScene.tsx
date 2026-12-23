import React from "react";
import { interpolate, spring } from "remotion";
import type { SceneGraphicProps } from "./SceneGraphicProps";

export const StatCalloutScene: React.FC<SceneGraphicProps> = ({
  text,
  accentColor,
  frame,
  durationFrames,
  fps,
}) => {
  const metric = text.match(/[~]?(?:[$€£])?\d[\d,.]*(?:\s?(?:%|million|billion|[MBK]))?/i)?.[0] ?? "SIGNAL";
  const pop = spring({
    frame,
    fps,
    config: { damping: 16, stiffness: 110, mass: 0.8 },
  });
  const progress = interpolate(frame, [0, durationFrames], [0, 100], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const ringProgress = interpolate(frame, [0, durationFrames * 0.8], [314, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        perspective: 900,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          position: "relative",
          display: "flex",
          alignItems: "center",
          gap: 42,
          width: 820,
          padding: "42px 52px",
          border: "1px solid rgba(148,163,184,0.2)",
          borderRadius: 28,
          background: "linear-gradient(120deg, rgba(15,23,42,0.82), rgba(8,12,18,0.62))",
          boxShadow: `0 28px 90px rgba(0,0,0,0.32), 0 0 60px ${accentColor}18`,
          opacity: pop,
          transform: `translateY(${(1 - pop) * 32}px) scale(${0.92 + pop * 0.08})`,
        }}
      >
        <svg width="176" height="176" viewBox="0 0 120 120" aria-hidden>
          <circle cx="60" cy="60" r="50" fill="none" stroke="rgba(148,163,184,0.16)" strokeWidth="2" />
          <circle
            cx="60"
            cy="60"
            r="50"
            fill="none"
            stroke={accentColor}
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray="314"
            strokeDashoffset={ringProgress}
            transform="rotate(-90 60 60)"
          />
          <circle cx="60" cy="60" r="37" fill="rgba(56,189,248,0.06)" />
        </svg>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div
            style={{
              color: accentColor,
              fontSize: 18,
              fontWeight: 800,
              letterSpacing: 4,
              textTransform: "uppercase",
            }}
          >
            Key metric
          </div>
          <div
            style={{
              margin: "8px 0 22px",
              color: "#f8fafc",
              fontSize: 92,
              fontWeight: 900,
              letterSpacing: -5,
              lineHeight: 1,
              textShadow: `0 0 34px ${accentColor}44`,
            }}
          >
            {metric}
          </div>
          <div
            style={{
              height: 5,
              overflow: "hidden",
              borderRadius: 8,
              background: "rgba(148,163,184,0.2)",
            }}
          >
            <div
              style={{
                width: `${progress}%`,
                height: "100%",
                background: `linear-gradient(90deg, ${accentColor}, #22c55e)`,
                boxShadow: `0 0 18px ${accentColor}99`,
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
