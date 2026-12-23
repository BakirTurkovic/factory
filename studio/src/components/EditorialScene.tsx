import React from "react";
import { interpolate } from "remotion";
import { sceneMotion } from "./sceneMotion";
import type { SceneGraphicProps } from "./SceneGraphicProps";

export const EditorialScene: React.FC<SceneGraphicProps> = ({
  metadata,
  accentColor,
  frame,
  durationFrames,
  fps,
}) => {
  const motion = sceneMotion(frame, durationFrames, fps);
  const reveal = interpolate(frame, [0, Math.min(18, durationFrames)], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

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
            display: "flex",
            alignItems: "center",
            gap: 14,
            marginBottom: 14,
            color: accentColor,
            fontFamily: "Inter, Helvetica, Arial, sans-serif",
            fontSize: 16,
            fontWeight: 800,
            letterSpacing: 3.5,
            textTransform: "uppercase",
            textShadow: "0 2px 18px rgba(0,0,0,0.75)",
          }}
        >
          <span
            style={{
              width: 32,
              height: 2,
              background: accentColor,
              opacity: reveal,
              boxShadow: `0 0 12px ${accentColor}88`,
            }}
          />
          {metadata.label}
        </div>
        <div
          style={{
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
      </div>
    </div>
  );
};
