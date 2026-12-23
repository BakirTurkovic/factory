import React from "react";
import { interpolate, spring } from "remotion";
import type { SceneGraphicProps } from "./SceneGraphicProps";

export const SplitCompareScene: React.FC<SceneGraphicProps> = ({
  text,
  accentColor,
  frame,
  fps,
}) => {
  const enter = spring({
    frame,
    fps,
    config: { damping: 18, stiffness: 90, mass: 0.8 },
  });
  const rotate = interpolate(frame, [0, 22], [-7, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const words = text.split(/\s+/).filter(Boolean);
  const split = Math.max(1, Math.ceil(words.length / 2));
  const cards = [
    { title: "SYSTEM", body: words.slice(0, split).join(" ") || "Signal in" },
    { title: "RESULT", body: words.slice(split).join(" ") || "Context out" },
  ];

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        perspective: 1100,
        pointerEvents: "none",
      }}
    >
      <div style={{ display: "flex", gap: 24, transform: `rotateY(${rotate}deg)` }}>
        {cards.map((card, index) => (
          <div
            key={card.title}
            style={{
              boxSizing: "border-box",
              width: 360,
              minHeight: 310,
              padding: "34px 32px",
              border: `1px solid ${index === 0 ? "rgba(148,163,184,0.28)" : `${accentColor}77`}`,
              borderRadius: 22,
              background:
                index === 0
                  ? "linear-gradient(145deg, rgba(30,41,59,0.82), rgba(10,15,23,0.8))"
                  : `linear-gradient(145deg, ${accentColor}22, rgba(10,15,23,0.86))`,
              boxShadow: "0 28px 70px rgba(0,0,0,0.28)",
              opacity: enter,
              transform: `translateY(${(1 - enter) * (index ? 36 : 20)}px)`,
            }}
          >
            <div
              style={{
                marginBottom: 24,
                color: index === 0 ? "#94a3b8" : accentColor,
                fontSize: 17,
                fontWeight: 800,
                letterSpacing: 3,
              }}
            >
              {card.title}
            </div>
            <div
              style={{
                color: "#f8fafc",
                fontSize: 34,
                fontWeight: 700,
                lineHeight: 1.24,
                overflowWrap: "anywhere",
              }}
            >
              {card.body}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
