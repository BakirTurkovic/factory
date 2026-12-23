import React from "react";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { SAFE } from "../constants";
import type { Caption } from "../types";

const isNumericOrYear = (word: string): boolean =>
  /^[~+-]?(?:[$€£¥])?\d[\d,.]*(?:\s?(?:%|[MBK]))?$/.test(word);

export const KineticCaption: React.FC<{ captions: Caption[] }> = ({ captions }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const active = captions.find(
    (caption) => frame >= caption.startFrame && frame < caption.endFrame,
  );
  if (!active) return null;

  const pop = spring({
    frame: frame - active.startFrame,
    fps,
    durationInFrames: 8,
    config: { damping: 13, stiffness: 170, mass: 0.6 },
  });
  const emphasis = active.highlight || isNumericOrYear(active.word);
  const blur = active.word.length <= 6 && active.word === active.word.toUpperCase()
    ? interpolate(pop, [0, 1], [6, 0])
    : 0;
  const size = Math.min(116, 860 / Math.max(active.word.length, 1) * 1.55);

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
          maxWidth: 920,
          color: emphasis ? "#d97706" : "#f5f2eb",
          fontFamily: "Inter, Helvetica, Arial, sans-serif",
          fontSize: size,
          fontWeight: 850,
          lineHeight: 1,
          letterSpacing: -1.5,
          textAlign: "center",
          textTransform: "uppercase",
          textShadow: "0 3px 20px rgba(0,0,0,0.8)",
          filter: `blur(${blur}px)`,
          transform: `translateY(${(1 - pop) * 12}px) scale(${0.9 + pop * 0.1})`,
        }}
      >
        {active.word}
      </div>
    </div>
  );
};
