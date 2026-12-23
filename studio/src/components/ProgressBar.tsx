import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { SAFE } from "../constants";

export const ProgressBar: React.FC<{
  durationFrames: number;
  accentColor: string;
}> = ({ durationFrames, accentColor }) => {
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
        background: "rgba(222,235,255,0.18)",
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          width: `${progress}%`,
          height: "100%",
          background: accentColor,
          boxShadow: `0 0 14px ${accentColor}bb`,
        }}
      />
    </div>
  );
};
