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
  const progress = interpolate(frame, [0, Math.min(36, durationFrames * 0.82)], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const x = interpolate(progress, [0, 0.5, 1], [120, 370, 620]);
  const y = interpolate(progress, [0, 0.5, 1], [520, 208, 452]);
  const nodes = [
    { x: 120, y: 520, label: "ORIGIN" },
    { x: 370, y: 208, label: "DECISION" },
    { x: 620, y: 452, label: "OUTCOME" },
  ];

  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute",
          top: 184,
          left: 88,
          right: 88,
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
            textShadow: "0 2px 18px rgba(0,0,0,0.8)",
          }}
        >
          {metadata.label}
        </div>
        <div
          style={{
            marginTop: 14,
            maxWidth: 900,
            color: "#f3f8ff",
            fontFamily: "Inter, Helvetica, Arial, sans-serif",
            fontSize: 70,
            fontWeight: 800,
            letterSpacing: -2.4,
            lineHeight: 0.98,
            textShadow: "0 5px 30px rgba(0,0,0,0.78)",
          }}
        >
          {metadata.headline}
        </div>
      </div>
      <svg
        width="760"
        height="760"
        viewBox="0 0 760 760"
        style={{ position: "absolute", top: 700, left: 330, overflow: "visible" }}
        aria-hidden
      >
          <path
            d="M120 520 C195 510 285 255 370 208 C455 160 545 455 620 452"
            fill="none"
            stroke="rgba(213,229,255,0.22)"
            strokeWidth="2"
            strokeDasharray="7 12"
          />
          <path
            d="M120 520 C195 510 285 255 370 208 C455 160 545 455 620 452"
            fill="none"
            stroke={accentColor}
            strokeWidth="3"
            strokeDasharray="1180"
            strokeDashoffset={1180 * (1 - progress)}
            style={{ filter: `drop-shadow(0 0 10px ${accentColor})` }}
          />
          {nodes.map((node) => (
            <g key={node.label}>
              <circle
                cx={node.x}
                cy={node.y}
                r="22"
                fill="rgba(10,18,35,0.35)"
                stroke={accentColor}
                strokeWidth="2"
              />
              <circle cx={node.x} cy={node.y} r="5" fill="#f5f2eb" />
              <text
                x={node.x}
                y={node.y + 58}
                textAnchor="middle"
                fill="#e7f2ff"
                fontFamily="Inter, Helvetica, Arial, sans-serif"
                fontSize="16"
                fontWeight="800"
                letterSpacing="2.5"
              >
                {node.label}
              </text>
            </g>
          ))}
          <circle
            cx={x}
            cy={y}
            r="10"
            fill="#f5f2eb"
            stroke={accentColor}
            strokeWidth="5"
            style={{ filter: `drop-shadow(0 0 10px ${accentColor})` }}
          />
        </svg>
    </div>
  );
};
