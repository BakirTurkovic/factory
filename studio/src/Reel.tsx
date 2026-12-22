import React, { useMemo } from "react";
import {
  AbsoluteFill,
  Sequence,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { SAFE } from "./constants";
import type { Caption, Scene, Timeline } from "./types";

const TRANSITION_FRAMES = 8;
const DARK = "#0a0c10";
const BLUE = "#38bdf8";
const GREEN = "#22c55e";

export interface ReelProps extends Record<string, unknown> {
  timeline: Timeline;
  audioEnergy?: number[];
}

interface SceneLayerProps {
  scene: Scene;
  frame: number;
  energy: number;
  totalFrames: number;
}

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

const smoothAudioEnergy = (values: number[], fps: number): number[] => {
  let position = 0;
  let velocity = 0;
  const delta = 1 / fps;
  const stiffness = 120;
  const damping = 22;

  return values.map((value) => {
    const target = Number.isFinite(value) ? clamp01(value) : 0;
    const acceleration = (target - position) * stiffness - velocity * damping;
    velocity += acceleration * delta;
    position = clamp01(position + velocity * delta);
    return position;
  });
};

const SceneLayer: React.FC<SceneLayerProps> = ({
  scene,
  frame,
  energy,
  totalFrames,
}) => {
  const start = scene.startFrame;
  const end = start + scene.durationFrames;
  const transitionStart = Math.max(0, start - TRANSITION_FRAMES);
  const enter = start === 0
    ? interpolate(frame, [0, TRANSITION_FRAMES], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      })
    : interpolate(frame, [transitionStart, start], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });
  const exit = end < totalFrames
    ? interpolate(
        frame,
        [Math.max(0, end - TRANSITION_FRAMES), end],
        [1, 0],
        { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
      )
    : 1;
  const slideIn = start > 0
    ? interpolate(frame, [transitionStart, start], [18, 0], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      })
    : 0;
  const slideOut = end < totalFrames
    ? interpolate(
        frame,
        [Math.max(0, end - TRANSITION_FRAMES), end],
        [0, -12],
        { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
      )
    : 0;

  const camera = scene.camera ?? {};
  const sceneFrame = frame - start;
  const cameraZoom = interpolate(
    sceneFrame,
    [0, scene.durationFrames],
    [camera.zoomFrom ?? 1, camera.zoomTo ?? 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const scale = cameraZoom + energy * 0.035;
  const background = scene.visual.type === "color" ? scene.visual.ref : DARK;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: background,
        opacity: Math.min(enter, exit),
        transform: `translateX(${slideIn + slideOut}px) scale(${scale})`,
        transformOrigin: "50% 50%",
      }}
    />
  );
};

const AmbientLayer: React.FC<{ frame: number; energy: number }> = ({
  frame,
  energy,
}) => {
  const offset = (frame * 0.35) % 80;
  return (
    <>
      <AbsoluteFill
        style={{
          backgroundImage:
            "linear-gradient(rgba(148,163,184,0.045) 1px, transparent 1px), " +
            "linear-gradient(90deg, rgba(148,163,184,0.045) 1px, transparent 1px)",
          backgroundSize: "80px 80px",
          backgroundPosition: `${offset}px ${offset}px`,
          opacity: 0.7,
          pointerEvents: "none",
        }}
      />
      <AbsoluteFill
        style={{
          background:
            `radial-gradient(ellipse at 50% 42%, rgba(56,189,248,${0.025 + energy * 0.07}), transparent 64%)`,
          pointerEvents: "none",
        }}
      />
    </>
  );
};

const FactBadge: React.FC<{ timeline: Timeline }> = ({ timeline }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fact = timeline.facts.find((item) => item.verified);
  if (!fact) return null;

  const entrance = spring({
    frame,
    fps,
    config: { damping: 18, stiffness: 120, mass: 0.7 },
  });
  const sourceHost = fact.sourceUrl.replace(/^https?:\/\//, "").split(/[/?#]/)[0];

  return (
    <AbsoluteFill
      style={{
        alignItems: "center",
        paddingTop: SAFE.top + 28,
        paddingLeft: SAFE.side,
        paddingRight: SAFE.side,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 920,
          boxSizing: "border-box",
          padding: "20px 24px",
          border: "1px solid rgba(148,163,184,0.28)",
          borderLeft: `3px solid ${BLUE}`,
          borderRadius: 12,
          backgroundColor: "rgba(10,12,16,0.78)",
          boxShadow: "0 16px 48px rgba(0,0,0,0.24)",
          color: "#e2e8f0",
          fontFamily: "Inter, Helvetica, Arial, sans-serif",
          opacity: entrance,
          transform: `translateY(${interpolate(entrance, [0, 1], [-20, 0])}px)`,
        }}
      >
        <div
          style={{
            marginBottom: 8,
            color: BLUE,
            fontSize: 20,
            fontWeight: 800,
            letterSpacing: 3,
            textTransform: "uppercase",
          }}
        >
          Verified fact
        </div>
        <div
          style={{
            display: "-webkit-box",
            WebkitBoxOrient: "vertical",
            WebkitLineClamp: 3,
            overflow: "hidden",
            fontSize: 28,
            fontWeight: 600,
            lineHeight: 1.25,
          }}
        >
          {fact.claim}
        </div>
        <div
          style={{
            marginTop: 10,
            color: "#94a3b8",
            fontSize: 17,
            letterSpacing: 0.5,
          }}
        >
          {sourceHost}
        </div>
      </div>
    </AbsoluteFill>
  );
};

const KineticCaption: React.FC<{
  captions: Caption[];
  accent: string;
}> = ({ captions, accent }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const active = captions.find(
    (caption) => frame >= caption.startFrame && frame < caption.endFrame,
  );
  if (!active) return null;

  const localFrame = frame - active.startFrame;
  const pop = spring({
    frame: localFrame,
    fps,
    durationInFrames: 8,
    config: { damping: 12, stiffness: 180, mass: 0.55 },
  });
  const numeric = /^[+-]?(?:[$€£¥])?\d[\d,]*(?:\.\d+)?%?$/.test(active.word);
  const currencyOrPercent = /^[$€£¥]/.test(active.word) || /%$/.test(active.word);
  const highImpact =
    active.word.length <= 6 &&
    active.word === active.word.toUpperCase() &&
    /[A-Z]/.test(active.word);
  const color = numeric
    ? currencyOrPercent
      ? GREEN
      : BLUE
    : active.highlight
      ? accent
      : "#f8fafc";
  const blur = highImpact ? interpolate(pop, [0, 1], [10, 0]) : 0;
  const fontSize = numeric ? 164 : highImpact ? 142 : 120;

  return (
    <AbsoluteFill
      style={{
        justifyContent: "flex-end",
        alignItems: "center",
        paddingBottom: SAFE.bottom,
        paddingLeft: SAFE.side,
        paddingRight: SAFE.side,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          color,
          fontFamily: "Inter, Helvetica, Arial, sans-serif",
          fontWeight: highImpact ? 950 : 850,
          fontSize,
          lineHeight: 1,
          letterSpacing: highImpact ? 5 : -2,
          textAlign: "center",
          textTransform: "uppercase",
          textShadow: "0 3px 18px rgba(0,0,0,0.72)",
          filter: `blur(${blur}px)`,
          transform: `scale(${(numeric ? 0.84 : 0.88) + 0.12 * pop})`,
          WebkitTextStroke: "1px rgba(0,0,0,0.24)",
        }}
      >
        {active.word}
      </div>
    </AbsoluteFill>
  );
};

export const Reel: React.FC<ReelProps> = ({ timeline, audioEnergy = [] }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const smoothedEnergy = useMemo(() => smoothAudioEnergy(audioEnergy, fps), [audioEnergy, fps]);
  const energy = smoothedEnergy[frame] ?? 0;
  const durationFrames = timeline.meta.durationFrames;

  return (
    <AbsoluteFill style={{ backgroundColor: DARK, overflow: "hidden" }}>
      {timeline.scenes.map((scene) => {
        const from = Math.max(0, scene.startFrame - TRANSITION_FRAMES);
        const to = Math.min(
          durationFrames,
          scene.startFrame + scene.durationFrames + TRANSITION_FRAMES,
        );
        return (
          <Sequence
            key={scene.id}
            from={from}
            durationInFrames={to - from}
          >
            <SceneLayer
              scene={scene}
              frame={frame}
              energy={energy}
              totalFrames={durationFrames}
            />
          </Sequence>
        );
      })}
      <AmbientLayer frame={frame} energy={energy} />
      <FactBadge timeline={timeline} />
      <KineticCaption captions={timeline.captions} accent={timeline.meta.accentColor} />
    </AbsoluteFill>
  );
};
