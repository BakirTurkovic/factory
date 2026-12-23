import React from "react";
import { interpolate, spring } from "remotion";
import type { SceneGraphicProps } from "./SceneGraphicProps";

export const KineticFocusScene: React.FC<SceneGraphicProps> = ({
  text,
  accentColor,
  frame,
  fps,
}) => {
  const reveal = spring({
    frame,
    fps,
    config: { damping: 16, stiffness: 115, mass: 0.7 },
  });
  const words = text.split(/\s+/).filter(Boolean);
  const heading = words.slice(0, Math.min(5, words.length)).join(" ") || "The signal";
  const blur = interpolate(reveal, [0, 1], [16, 0]);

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
          position: "relative",
          boxSizing: "border-box",
          width: 840,
          minHeight: 360,
          padding: "60px 66px",
          overflow: "hidden",
          borderLeft: `4px solid ${accentColor}`,
          background:
            "linear-gradient(90deg, rgba(10,14,20,0.92), rgba(10,14,20,0.48) 72%, transparent)",
          opacity: reveal,
          transform: `translateX(${(1 - reveal) * -54}px)`,
          filter: `blur(${blur}px)`,
        }}
      >
        <div
          style={{
            marginBottom: 20,
            color: accentColor,
            fontSize: 18,
            fontWeight: 800,
            letterSpacing: 5,
            textTransform: "uppercase",
          }}
        >
          Field note
        </div>
        <div
          style={{
            maxWidth: 720,
            color: "#f8fafc",
            fontSize: 66,
            fontWeight: 850,
            letterSpacing: -2,
            lineHeight: 1.06,
            textShadow: "0 12px 40px rgba(0,0,0,0.45)",
          }}
        >
          {heading}
        </div>
        <div
          style={{
            position: "absolute",
            right: 12,
            top: 0,
            bottom: 0,
            width: 1,
            background: `linear-gradient(transparent, ${accentColor}aa, transparent)`,
            opacity: 0.7,
          }}
        />
      </div>
    </div>
  );
};
