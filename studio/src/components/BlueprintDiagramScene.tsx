import React from "react";
import { interpolate, spring } from "remotion";
import type { SceneGraphicProps } from "./SceneGraphicProps";

export const BlueprintDiagramScene: React.FC<SceneGraphicProps> = ({
  text,
  accentColor,
  frame,
  durationFrames,
  fps,
}) => {
  const reveal = spring({
    frame: Math.max(0, frame - 4),
    fps,
    config: { damping: 24, stiffness: 62, mass: 1 },
  });
  const scanY = interpolate(frame, [0, durationFrames], [16, 404], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const labels = text.split(/\s+/).filter(Boolean).slice(0, 3);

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
          width: 820,
          height: 470,
          overflow: "hidden",
          border: "1px solid rgba(56,189,248,0.25)",
          borderRadius: 24,
          background:
            "linear-gradient(135deg, rgba(8,20,30,0.82), rgba(12,18,27,0.72))",
          boxShadow: "0 30px 90px rgba(0,0,0,0.3)",
          opacity: reveal,
          transform: `scale(${0.94 + reveal * 0.06})`,
        }}
      >
        <svg width="100%" height="100%" viewBox="0 0 820 470" aria-hidden>
          <defs>
            <pattern id="blueprint-grid" width="32" height="32" patternUnits="userSpaceOnUse">
              <path d="M 32 0 L 0 0 0 32" fill="none" stroke="rgba(148,163,184,0.08)" strokeWidth="1" />
            </pattern>
            <linearGradient id="blueprint-scan" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor={accentColor} stopOpacity="0" />
              <stop offset="0.5" stopColor={accentColor} stopOpacity="0.28" />
              <stop offset="1" stopColor={accentColor} stopOpacity="0" />
            </linearGradient>
          </defs>
          <rect width="820" height="470" fill="url(#blueprint-grid)" />
          <path
            d="M130 235 H310 L410 135 H585 M310 235 L410 335 H585"
            fill="none"
            stroke={accentColor}
            strokeWidth="3"
            strokeDasharray="900"
            strokeDashoffset={900 * (1 - reveal)}
            opacity="0.9"
          />
          {[130, 310, 410, 585].map((x, index) => {
            const y = index === 2 ? 135 : index === 3 ? 235 : 235;
            return (
              <g key={`${x}-${index}`}>
                <circle cx={x} cy={y} r="11" fill="#0b1220" stroke={accentColor} strokeWidth="3" />
                <circle cx={x} cy={y} r="3" fill="#f8fafc" />
              </g>
            );
          })}
          <path
            d="M310 235 L410 335 H585"
            fill="none"
            stroke={accentColor}
            strokeWidth="3"
            strokeDasharray="900"
            strokeDashoffset={900 * (1 - reveal)}
            opacity="0.42"
          />
          <rect x="0" y={scanY} width="820" height="24" fill="url(#blueprint-scan)" />
        </svg>
        {labels.map((label, index) => (
          <div
            key={`${label}-${index}`}
            style={{
              position: "absolute",
              left: [72, 300, 584][index],
              top: index === 1 ? 88 : 252,
              color: index === 0 ? "#cbd5e1" : accentColor,
              fontSize: 16,
              fontWeight: 750,
              letterSpacing: 2,
              textTransform: "uppercase",
              opacity: reveal,
            }}
          >
            {label.slice(0, 18)}
          </div>
        ))}
      </div>
    </div>
  );
};
