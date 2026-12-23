import React from "react";
import { interpolate } from "remotion";
import { sceneMotion } from "./sceneMotion";
import type { SceneGraphicProps } from "./SceneGraphicProps";

export const DossierCardScene: React.FC<SceneGraphicProps> = ({
  metadata,
  accentColor,
  frame,
  durationFrames,
  fps,
}) => {
  const motion = sceneMotion(frame, durationFrames, fps);
  const scan = interpolate(frame, [0, durationFrames], [0, 100], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const meta = [metadata.date, metadata.year, metadata.metric]
    .filter((value) => value !== undefined)
    .join("  /  ");

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        perspective: 1000,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          position: "relative",
          boxSizing: "border-box",
          width: 850,
          minHeight: 470,
          padding: "58px 64px 44px",
          overflow: "hidden",
          border: "1px solid rgba(232,228,220,0.2)",
          borderRadius: 4,
          background:
            "linear-gradient(135deg, rgba(25,27,29,0.94), rgba(15,17,19,0.9))",
          boxShadow: "0 36px 100px rgba(0,0,0,0.38)",
          opacity: motion.opacity,
          transform: `translateY(${(1 - motion.entrance) * 26}px) rotateX(${(1 - motion.entrance) * 1.5}deg)`,
        }}
      >
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 12,
            marginBottom: 36,
            color: accentColor,
            fontFamily: "Inter, Helvetica, Arial, sans-serif",
            fontSize: 17,
            fontWeight: 800,
            letterSpacing: 4,
            textTransform: "uppercase",
          }}
        >
          <span style={{ width: 28, height: 1, backgroundColor: accentColor }} />
          {metadata.label}
        </div>
        <div
          style={{
            maxWidth: 700,
            color: "#e8e4dc",
            fontFamily: "Georgia, 'Times New Roman', serif",
            fontSize: 66,
            fontWeight: 600,
            letterSpacing: -1.5,
            lineHeight: 1.04,
            textShadow: "0 8px 36px rgba(0,0,0,0.4)",
          }}
        >
          {metadata.headline}
        </div>
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            height: 1,
            background: "rgba(232,228,220,0.12)",
          }}
        >
          <div
            style={{
              width: `${scan}%`,
              height: "100%",
              background: accentColor,
              boxShadow: `0 0 12px ${accentColor}88`,
            }}
          />
        </div>
        {meta && (
          <div
            style={{
              position: "absolute",
              left: 64,
              bottom: 20,
              color: "#94a3b8",
              fontFamily: "Inter, Helvetica, Arial, sans-serif",
              fontSize: 17,
              fontWeight: 650,
              letterSpacing: 1.5,
              textTransform: "uppercase",
            }}
          >
            {meta}
          </div>
        )}
      </div>
    </div>
  );
};
