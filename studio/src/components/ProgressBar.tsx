import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { SAFE } from "../constants";

export const ProgressBar: React.FC<{ durationFrames: number }> = ({ durationFrames }) => {
  const frame = useCurrentFrame();
  const progress = interpolate(frame, [0, durationFrames - 1], [0, 100], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div
      style={{
        position: "absolute",
        top: SAFE.top - 10,
        left: SAFE.side,
        right: SAFE.side,
        height: 2,
        overflow: "hidden",
        background: "rgba(232,228,220,0.16)",
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          width: `${progress}%`,
          height: "100%",
          background: "#d97706",
          boxShadow: "0 0 12px rgba(217,119,6,0.6)",
        }}
      />
    </div>
  );
};
