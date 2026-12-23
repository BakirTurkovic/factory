import React from "react";
import { interpolate } from "remotion";
import { sceneMotion } from "./sceneMotion";
import type { SceneGraphicProps } from "./SceneGraphicProps";

export const RouteDiagramScene: React.FC<SceneGraphicProps> = ({
  metadata,
  accentColor,
  frame,
  durationFrames,
  fps,
}) => {
  const motion = sceneMotion(frame, durationFrames, fps);
  const progress = interpolate(frame, [0, durationFrames * 0.82], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const x = interpolate(progress, [0, 0.25, 0.5, 0.75, 1], [92, 250, 410, 570, 728]);
  const y = interpolate(progress, [0, 0.25, 0.5, 0.75, 1], [302, 280, 164, 196, 252]);
  const nodes = [
    { x: 92, y: 302, label: "ORIGIN" },
    { x: 410, y: 164, label: "DECISION" },
    { x: 728, y: 252, label: "OUTCOME" },
  ];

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
          boxSizing: "border-box",
          width: 860,
          minHeight: 460,
          padding: "40px 42px",
          border: "1px solid rgba(232,228,220,0.14)",
          background: "linear-gradient(145deg, rgba(24,26,28,0.88), rgba(12,14,16,0.76))",
          opacity: motion.opacity,
          transform: `translateY(${(1 - motion.entrance) * 18}px)`,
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
            fontSize: 40,
            lineHeight: 1.1,
          }}
        >
          {metadata.headline}
        </div>
        <svg width="100%" height="330" viewBox="0 0 820 330" style={{ marginTop: 14 }} aria-hidden>
          <path
            d="M92 302 C218 296 263 190 410 164 C559 138 601 251 728 252"
            fill="none"
            stroke="rgba(232,228,220,0.18)"
            strokeWidth="3"
          />
          <path
            d="M92 302 C218 296 263 190 410 164 C559 138 601 251 728 252"
            fill="none"
            stroke={accentColor}
            strokeWidth="3"
            strokeDasharray="900"
            strokeDashoffset={900 * (1 - progress)}
          />
          {nodes.map((node) => (
            <g key={node.label}>
              <circle cx={node.x} cy={node.y} r="14" fill="#0b0d10" stroke={accentColor} strokeWidth="2" />
              <circle cx={node.x} cy={node.y} r="4" fill="#e8e4dc" />
              <text
                x={node.x}
                y={node.y + 38}
                textAnchor="middle"
                fill="#94a3b8"
                fontFamily="Inter, Helvetica, Arial, sans-serif"
                fontSize="14"
                fontWeight="700"
                letterSpacing="2"
              >
                {node.label}
              </text>
            </g>
          ))}
          <circle
            cx={x}
            cy={y}
            r="8"
            fill="#f5f2eb"
            stroke={accentColor}
            strokeWidth="4"
            style={{ filter: `drop-shadow(0 0 10px ${accentColor})` }}
          />
        </svg>
      </div>
    </div>
  );
};
