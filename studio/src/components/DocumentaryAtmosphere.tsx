import React from "react";
import type { SceneTheme } from "./sceneTheme";

interface DocumentaryAtmosphereProps {
  frame: number;
  energy: number;
  theme: SceneTheme;
}

export const DocumentaryAtmosphere: React.FC<DocumentaryAtmosphereProps> = ({
  frame,
  energy,
  theme,
}) => {
  const driftX = Math.sin(frame / 145) * 5;
  const driftY = Math.cos(frame / 190) * 7;
  const glowX = 38 + Math.sin(frame / 165) * 13;
  const glowY = 34 + Math.cos(frame / 205) * 9;
  const pulse = 0.3 + energy * 0.3;

  return (
    <>
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `linear-gradient(155deg, ${theme.background} 0%, #111b35 54%, #0a1120 100%)`,
        }}
      />
      <div
        style={{
          position: "absolute",
          inset: "-8%",
          background: `radial-gradient(ellipse at ${glowX}% ${glowY}%, ${theme.glow}77 0%, transparent 52%), radial-gradient(ellipse at 86% 74%, ${theme.accent}25 0%, transparent 40%)`,
          transform: `translate3d(${driftX}px, ${driftY}px, 0) scale(${1.03 + pulse * 0.025})`,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: "-18%",
          right: "-18%",
          bottom: "8%",
          height: "40%",
          background: `radial-gradient(ellipse at 50% 100%, ${theme.secondary}22 0%, transparent 67%)`,
          transform: `translate3d(${Math.sin(frame / 117) * 9}px, 0, 0)`,
          pointerEvents: "none",
        }}
      />
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "linear-gradient(180deg, rgba(5,9,20,0.12) 0%, transparent 26%, transparent 74%, rgba(5,9,20,0.3) 100%)",
          pointerEvents: "none",
        }}
      />
    </>
  );
};
