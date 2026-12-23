import React from "react";
import { interpolate } from "remotion";
import { sceneMotion } from "./sceneMotion";
import type { SceneGraphicProps } from "./SceneGraphicProps";

export const TimelineArcScene: React.FC<SceneGraphicProps> = ({
  metadata,
  sceneMetadata,
  sceneIndex,
  accentColor,
  frame,
  durationFrames,
  fps,
}) => {
  const motion = sceneMotion(frame, durationFrames, fps);
  const milestones = sceneMetadata
    .map((item, index) => ({ item, index, date: item.date ?? item.year }))
    .filter((milestone) => milestone.date !== undefined);
  const count = milestones.length;
  const firstX = count < 2 ? 410 : 76;
  const lastX = count < 2 ? 410 : 744;
  const reveal = interpolate(frame, [0, 24], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const lineOffset = 668 * (1 - reveal);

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
          width: 860,
          minHeight: 430,
          padding: "42px 44px",
          border: "1px solid rgba(232,228,220,0.14)",
          background: "linear-gradient(145deg, rgba(26,28,30,0.88), rgba(13,15,17,0.82))",
          opacity: motion.opacity,
          transform: `translateY(${(1 - motion.entrance) * 20}px)`,
        }}
      >
        <div
          style={{
            color: accentColor,
            fontFamily: "Inter, Helvetica, Arial, sans-serif",
            fontSize: 16,
            fontWeight: 800,
            letterSpacing: 4,
            textTransform: "uppercase",
          }}
        >
          {metadata.label}
        </div>
        <div
          style={{
            marginTop: 10,
            color: "#e8e4dc",
            fontFamily: "Georgia, 'Times New Roman', serif",
            fontSize: 42,
            lineHeight: 1.1,
          }}
        >
          {metadata.headline}
        </div>
        <svg
          width="100%"
          height="190"
          viewBox="0 0 820 190"
          style={{ marginTop: 38, overflow: "visible" }}
          aria-hidden
        >
          <path
            d={`M${firstX} 48 H${lastX}`}
            fill="none"
            stroke="rgba(232,228,220,0.2)"
            strokeWidth="2"
          />
          <path
            d={`M${firstX} 48 H${lastX}`}
            fill="none"
            stroke={accentColor}
            strokeWidth="2"
            strokeDasharray="668"
            strokeDashoffset={lineOffset}
          />
          {milestones.map(({ item, index }, milestoneIndex) => {
            const x =
              count < 2
                ? 410
                : firstX + (milestoneIndex / (count - 1)) * (lastX - firstX);
            const active = index <= sceneIndex;
            return (
              <g key={`${item.date ?? item.year}-${index}`}>
                <circle
                  cx={x}
                  cy="48"
                  r={active ? 9 : 6}
                  fill={active ? accentColor : "#34373a"}
                  stroke={active ? "#e8e4dc" : "rgba(232,228,220,0.35)"}
                  strokeWidth="2"
                />
                <text
                  x={x}
                  y="92"
                  textAnchor="middle"
                  fill={active ? "#e8e4dc" : "#94a3b8"}
                  fontSize="18"
                  fontFamily="Inter, Helvetica, Arial, sans-serif"
                  fontWeight="700"
                >
                  {String(item.date ?? item.year)}
                </text>
                <text
                  x={x}
                  y="124"
                  textAnchor="middle"
                  fill="#94a3b8"
                  fontSize="13"
                  fontFamily="Inter, Helvetica, Arial, sans-serif"
                  letterSpacing="1"
                >
                  {item.label.slice(0, 20)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};
