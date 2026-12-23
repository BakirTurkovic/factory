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
    .filter((milestone) => milestone.date !== undefined)
    .slice(0, 5);
  const count = milestones.length;
  const firstX = count < 2 ? 380 : 110;
  const lastX = count < 2 ? 380 : 650;
  const reveal = interpolate(frame, [0, Math.min(16, durationFrames)], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const lineOffset = (lastX - firstX) * (1 - reveal);
  const scannerX = firstX + ((frame % (fps * 3)) / (fps * 3)) * (lastX - firstX);

  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute",
          top: 545,
          left: 92,
          right: 92,
          opacity: motion.opacity,
          transform: `translateY(${(1 - motion.entrance) * 18}px)`,
        }}
      >
        <div
          style={{
            color: accentColor,
            fontFamily: "Inter, Helvetica, Arial, sans-serif",
            fontSize: 17,
            fontWeight: 800,
            letterSpacing: 4,
            textTransform: "uppercase",
            textShadow: "0 2px 18px rgba(0,0,0,0.75)",
          }}
        >
          {metadata.label}
        </div>
        <div
          style={{
            marginTop: 22,
            maxWidth: 850,
            color: "#f3f8ff",
            fontFamily: "Inter, Helvetica, Arial, sans-serif",
            fontSize: 78,
            fontWeight: 800,
            lineHeight: 1,
            textShadow: "0 5px 30px rgba(0,0,0,0.75)",
          }}
        >
          {metadata.headline}
        </div>
      </div>
      <svg
        width="760"
        height="520"
        viewBox="0 0 760 520"
        style={{ position: "absolute", top: 835, left: 0, overflow: "visible" }}
        aria-hidden
      >
        <path
          d={`M${firstX} 190 H${lastX}`}
          fill="none"
          stroke="rgba(213,229,255,0.25)"
          strokeWidth="2"
        />
        <path
          d={`M${firstX} 190 H${lastX}`}
          fill="none"
          stroke={accentColor}
          strokeWidth="2"
          strokeDasharray={String(lastX - firstX)}
          strokeDashoffset={lineOffset}
          style={{ filter: `drop-shadow(0 0 8px ${accentColor})` }}
        />
        {milestones.map(({ item, index, date }, milestoneIndex) => {
          const x =
            count < 2
              ? 380
              : firstX + (milestoneIndex / (count - 1)) * (lastX - firstX);
          const anchor =
            count < 2
              ? "middle"
              : milestoneIndex === 0
                ? "start"
                : milestoneIndex === count - 1
                  ? "end"
                  : "middle";
          const active = index <= sceneIndex;
          return (
            <g key={`${date}-${index}`}>
              <circle
                cx={x}
                cy="190"
                r={active ? 11 : 7}
                fill={active ? accentColor : "#55534f"}
                stroke="#e7f2ff"
                strokeWidth="2"
              />
              <circle
                cx={x}
                cy="190"
                r="24"
                fill="none"
                stroke={active ? accentColor : "rgba(213,229,255,0.16)"}
                strokeWidth="1"
              />
              <text
                x={x}
                y="252"
                textAnchor={anchor}
                fill={active ? "#f5f2eb" : "#94a3b8"}
                fontSize="20"
                fontFamily="Inter, Helvetica, Arial, sans-serif"
                fontWeight="750"
              >
                {String(date)}
              </text>
              <text
                x={x}
                y="290"
                textAnchor={anchor}
                fill="#b9b3a8"
                fontSize="14"
                fontFamily="Inter, Helvetica, Arial, sans-serif"
                fontWeight="600"
                letterSpacing="1.2"
              >
                {item.label.toUpperCase()}
              </text>
            </g>
          );
        })}
        <path
          d={`M${firstX + (lastX - firstX) * reveal} 152 V228`}
          fill="none"
          stroke="#f5f2eb"
          strokeWidth="1"
          opacity="0.72"
        />
        <circle
          cx={scannerX}
          cy="190"
          r="5"
          fill="#f5f2eb"
          style={{ filter: `drop-shadow(0 0 8px ${accentColor})` }}
        />
      </svg>
    </div>
  );
};
