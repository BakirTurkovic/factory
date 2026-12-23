import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { SAFE } from "../constants";
import type { Timeline } from "../types";

export const FactCitationCard: React.FC<{ timeline: Timeline }> = ({ timeline }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fact = timeline.facts.find((item) => item.verified);
  if (!fact) return null;

  const entrance = spring({
    frame,
    fps,
    config: { damping: 20, stiffness: 105, mass: 0.8 },
  });
  const exit = interpolate(
    frame,
    [timeline.meta.durationFrames - 18, timeline.meta.durationFrames],
    [1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const host = fact.sourceUrl.replace(/^https?:\/\//, "").split(/[/?#]/)[0];

  return (
    <div
      style={{
        position: "absolute",
        top: SAFE.top + 16,
        left: SAFE.side,
        right: SAFE.side,
        display: "flex",
        justifyContent: "center",
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          boxSizing: "border-box",
          width: "100%",
          maxWidth: 900,
          padding: "17px 22px 16px",
          border: "1px solid rgba(232,228,220,0.16)",
          borderLeft: "3px solid #d97706",
          background: "rgba(14,16,18,0.76)",
          boxShadow: "0 14px 40px rgba(0,0,0,0.28)",
          backdropFilter: "blur(12px)",
          opacity: entrance * exit,
          transform: `translateY(${(1 - entrance) * -16}px)`,
          color: "#e8e4dc",
          fontFamily: "Inter, Helvetica, Arial, sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 8,
            color: "#d97706",
            fontSize: 14,
            fontWeight: 800,
            letterSpacing: 2.5,
            textTransform: "uppercase",
          }}
        >
          <span>Verified source</span>
          <span style={{ color: "#94a3b8", fontSize: 13, letterSpacing: 1 }}>{host}</span>
        </div>
        <div
          style={{
            display: "-webkit-box",
            WebkitBoxOrient: "vertical",
            WebkitLineClamp: 2,
            overflow: "hidden",
            fontSize: 21,
            fontWeight: 600,
            lineHeight: 1.28,
          }}
        >
          {fact.claim}
        </div>
      </div>
    </div>
  );
};
