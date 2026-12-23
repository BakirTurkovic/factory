import React from "react";
import { interpolate, useCurrentFrame } from "remotion";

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
        top: 0,
        left: 0,
        right: 0,
        height: 1,
        overflow: "hidden",
        background: "rgba(222,235,255,0.1)",
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          width: `${progress}%`,
          height: "100%",
          background: accentColor,
          boxShadow: `0 0 6px ${accentColor}88`,
        }}
      />
    </div>
  );
};
