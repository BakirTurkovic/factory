import React from "react";
import { interpolate } from "remotion";
import { sceneMotion } from "./sceneMotion";
import type { SceneGraphicProps } from "./SceneGraphicProps";

export const EditorialScene: React.FC<SceneGraphicProps> = ({
  metadata,
  accentColor,
  frame,
  durationFrames,
  fps,
  sceneIndex,
}) => {
  const motion = sceneMotion(frame, durationFrames, fps);
  const reveal = interpolate(frame, [0, Math.min(18, durationFrames)], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const year =
    metadata.year?.toString() ?? metadata.date?.match(/\b\d{4}\b/)?.[0];
  const displayMark = year ?? metadata.metric;
  const orbitRotation = frame * 0.035 + sceneIndex * 18;
  const railStart = 88;
  const railLength = 610;
  const railEnd = railStart + railLength;
  const tickCount = 7;

  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
      <svg
        width="100%"
        height="100%"
        viewBox="0 0 1080 1920"
        preserveAspectRatio="none"
        style={{ position: "absolute", inset: 0 }}
        aria-hidden
      >
        <circle
          cx="820"
          cy="925"
          r="260"
          fill="none"
          stroke={accentColor}
          opacity="0.22"
          strokeWidth="1.5"
          strokeDasharray="2 13"
          strokeDashoffset={-frame * 0.45}
        />
        <g transform={`rotate(${orbitRotation} 820 925)`}>
          <path
            d="M820 604 A321 321 0 0 1 1137 874"
            fill="none"
            stroke={accentColor}
            strokeWidth="2"
            strokeDasharray="510"
            strokeDashoffset={510 * (1 - reveal)}
            opacity="0.62"
          />
          <circle cx="1137" cy="874" r="5" fill="#e7f2ff" />
        </g>
        <path
          d="M64 1135 C290 1050 420 1140 650 1060 C820 1000 910 1050 1080 985"
          fill="none"
          stroke="rgba(232,228,220,0.15)"
          strokeWidth="1"
          strokeDasharray="5 12"
          strokeDashoffset={frame}
        />
        <path
          d={`M${railStart} 1325 H${railEnd}`}
          fill="none"
          stroke="rgba(232,228,220,0.2)"
          strokeWidth="1"
        />
        <path
          d={`M${railStart} 1325 H${railEnd}`}
          fill="none"
          stroke={accentColor}
          strokeWidth="2"
          strokeDasharray={String(railLength)}
          strokeDashoffset={railLength * (1 - reveal)}
          style={{ filter: `drop-shadow(0 0 7px ${accentColor})` }}
        />
        {Array.from({ length: tickCount }, (_, index) => {
          const x = railStart + index * (railLength / (tickCount - 1));
          const lit = index / (tickCount - 1) <= reveal;
          return (
            <g key={index}>
              <path
                d={`M${x} 1314 V1336`}
                stroke={lit ? accentColor : "rgba(232,228,220,0.35)"}
                strokeWidth="1.5"
              />
              <circle
                cx={x}
                cy="1325"
                r={lit ? 4 : 2}
                fill={lit ? "#f5f2eb" : "#94a3b8"}
              />
            </g>
          );
        })}
        <circle
          cx={railStart + railLength * reveal}
          cy="1325"
          r="7"
          fill="#f5f2eb"
          stroke={accentColor}
          strokeWidth="3"
          style={{ filter: `drop-shadow(0 0 9px ${accentColor})` }}
        />
        {displayMark && (
          <text
            x="986"
            y="510"
            textAnchor="end"
            fill="rgba(213,229,255,0.16)"
            fontFamily="Inter, Helvetica, Arial, sans-serif"
            fontSize="180"
            fontWeight="700"
          >
            {displayMark}
          </text>
        )}
      </svg>
      <div
        style={{
          position: "absolute",
          top: 710,
          left: 92,
          right: 92,
          opacity: motion.opacity,
          transform: `translateY(${(1 - motion.entrance) * 22}px)`,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 18,
            marginBottom: 32,
            color: accentColor,
            fontFamily: "Inter, Helvetica, Arial, sans-serif",
            fontSize: 17,
            fontWeight: 800,
            letterSpacing: 4,
            textTransform: "uppercase",
            textShadow: "0 2px 18px rgba(0,0,0,0.75)",
          }}
        >
          <span
            style={{
              width: 40,
              height: 1,
              background: accentColor,
              boxShadow: `0 0 12px ${accentColor}88`,
            }}
          />
          {metadata.label}
        </div>
        <div
          style={{
            maxWidth: 860,
            color: "#f3f8ff",
            fontFamily: "Inter, Helvetica, Arial, sans-serif",
            fontSize: 88,
            fontWeight: 820,
            letterSpacing: -3,
            lineHeight: 0.99,
            textShadow: "0 5px 32px rgba(0,0,0,0.72)",
          }}
        >
          {metadata.headline}
        </div>
        {metadata.date && !year && (
          <div
            style={{
              marginTop: 28,
              color: "#d6c6a9",
              fontFamily: "Inter, Helvetica, Arial, sans-serif",
              fontSize: 21,
              fontWeight: 700,
              letterSpacing: 2,
              textTransform: "uppercase",
              textShadow: "0 2px 16px rgba(0,0,0,0.8)",
            }}
          >
            {metadata.date}
          </div>
        )}
      </div>
    </div>
  );
};
