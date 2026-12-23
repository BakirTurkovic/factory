import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { SAFE } from "../constants";
import type { Caption } from "../types";

const isNumericOrYear = (word: string): boolean =>
  /^[~+-]?(?:[$€£¥])?\d[\d,.]*(?:\s?(?:%|[MBK]))?$/.test(word);

export const KineticCaption: React.FC<{
  captions: Caption[];
  accentColor: string;
}> = ({ captions, accentColor }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const activeIndex = captions.findIndex(
    (caption) => frame >= caption.startFrame && frame < caption.endFrame,
  );
  if (activeIndex < 0) return null;

  const groupSize = Math.min(4, captions.length);
  const firstIndex = Math.min(
    Math.max(0, activeIndex - 1),
    Math.max(0, captions.length - groupSize),
  );
  const visible = captions.slice(firstIndex, firstIndex + groupSize);

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "center",
        paddingLeft: SAFE.side,
        paddingRight: SAFE.side,
        paddingBottom: SAFE.bottom,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "center",
          columnGap: 16,
          rowGap: 4,
          maxWidth: 940,
          textAlign: "center",
          textTransform: "uppercase",
          fontFamily: "Inter, Helvetica, Arial, sans-serif",
          fontSize: 46,
          fontWeight: 720,
          lineHeight: 1.05,
          letterSpacing: 0.2,
          textShadow: "0 2px 14px rgba(0,0,0,0.88)",
        }}
      >
        {visible.map((caption, index) => {
          const captionIndex = firstIndex + index;
          const isActive = captionIndex === activeIndex;
          const pop = spring({
            frame: Math.max(0, frame - caption.startFrame),
            fps,
            durationInFrames: 7,
            config: { damping: 16, stiffness: 170, mass: 0.55 },
          });
          const emphasis = caption.highlight || isNumericOrYear(caption.word);

          return (
            <span
              key={`${caption.startFrame}-${caption.word}`}
              style={{
                color: isActive ? accentColor : "#f3f8ff",
                opacity: isActive ? 1 : emphasis ? 0.82 : 0.68,
                transform: `translateY(${isActive ? (1 - pop) * 5 : 0}px) scale(${isActive ? 0.98 + pop * 0.02 : 1})`,
                textShadow: isActive
                  ? `0 0 18px ${accentColor}66, 0 2px 14px rgba(0,0,0,0.82)`
                  : "0 2px 14px rgba(0,0,0,0.88)",
              }}
            >
              {caption.word}
            </span>
          );
        })}
      </div>
    </div>
  );
};
