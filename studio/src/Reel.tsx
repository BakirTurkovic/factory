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
import { AudioTrack } from "./components/AudioTrack";
import { SceneArtwork } from "./components/SceneArtwork";
import type { Caption, Scene, Timeline } from "./types";

const TRANSITION_FRAMES = 10;
const DARK = "#0a0c10";
const BLUE = "#38bdf8";
const GREEN = "#22c55e";

export interface ReelProps extends Record<string, unknown> {
  timeline: Timeline;
  audioEnergy?: number[];
  audioAvailable?: boolean;
}

interface SceneLayerProps {
  scene: Scene;
  sceneIndex: number;
  text: string;
  frame: number;
  energy: number;
  totalFrames: number;
  fps: number;
  accentColor: string;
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
  sceneIndex,
  text,
  frame,
  energy,
  totalFrames,
  fps,
  accentColor,
}) => {
  const start = scene.startFrame;
  const end = start + scene.durationFrames;
  const transitionStart = Math.max(0, start - TRANSITION_FRAMES);
  const enter =
    start === 0
      ? interpolate(frame, [0, TRANSITION_FRAMES], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : interpolate(frame, [transitionStart, start], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
  const exit =
    end < totalFrames
      ? interpolate(frame, [Math.max(0, end - TRANSITION_FRAMES), end], [1, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 1;
  const slideIn =
    start > 0
      ? interpolate(frame, [transitionStart, start], [24, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 0;
  const slideOut =
    end < totalFrames
      ? interpolate(frame, [Math.max(0, end - TRANSITION_FRAMES), end], [0, -16], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 0;

  const camera = scene.camera ?? {};
  const localFrame = frame - start;
  const cameraZoom = interpolate(
    localFrame,
    [0, scene.durationFrames],
    [camera.zoomFrom ?? 1, camera.zoomTo ?? 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const scale = cameraZoom + energy * 0.025;
  const background = scene.visual.type === "color" ? scene.visual.ref : DARK;

  return (
    <AbsoluteFill
      style={{
        overflow: "hidden",
        backgroundColor: background,
        opacity: Math.min(enter, exit),
        transform: `translate3d(${slideIn + slideOut}px, 0, 0) scale(${scale})`,
        transformOrigin: "50% 50%",
      }}
    >
      <SceneArtwork
        sceneIndex={sceneIndex}
        text={text}
        accentColor={accentColor}
        frame={Math.max(0, localFrame)}
        durationFrames={scene.durationFrames}
        fps={fps}
      />
    </AbsoluteFill>
  );
};

const AmbientLayer: React.FC<{ frame: number; energy: number }> = ({
  frame,
  energy,
}) => {
  const drift = (frame * 0.36) % 80;
  return (
    <>
      <AbsoluteFill
        style={{
          perspective: 900,
          overflow: "hidden",
          pointerEvents: "none",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: "48%",
            left: "-35%",
            width: "170%",
            height: "82%",
            transform: `rotateX(68deg) translateY(${drift}px) scale(${1 + energy * 0.025})`,
            transformOrigin: "50% 0",
            backgroundImage:
              "linear-gradient(rgba(148,163,184,0.12) 1px, transparent 1px), " +
              "linear-gradient(90deg, rgba(148,163,184,0.12) 1px, transparent 1px)",
            backgroundSize: "80px 80px",
            backgroundPosition: `${drift}px ${drift}px`,
            maskImage:
              "linear-gradient(to bottom, transparent 0%, black 18%, black 76%, transparent 100%)",
          }}
        />
      </AbsoluteFill>
      <AbsoluteFill
        style={{
          background:
            `radial-gradient(ellipse at 50% 42%, rgba(56,189,248,${0.025 + energy * 0.075}), transparent 64%)`,
          pointerEvents: "none",
        }}
      />
    </>
  );
};

const ParallaxStage: React.FC<{ frame: number; energy: number; children: React.ReactNode }> = ({
  frame,
  energy,
  children,
}) => {
  const x = Math.sin(frame / 110) * 5;
  const y = Math.cos(frame / 145) * 4;
  return (
    <AbsoluteFill
      style={{
        transform: `translate3d(${x}px, ${y}px, 0) scale(${1 + energy * 0.012})`,
        transformOrigin: "50% 50%",
      }}
    >
      {children}
    </AbsoluteFill>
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
  const exit = interpolate(
    frame,
    [timeline.meta.durationFrames - 20, timeline.meta.durationFrames],
    [1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const sourceHost = fact.sourceUrl.replace(/^https?:\/\//, "").split(/[/?#]/)[0];

  return (
    <AbsoluteFill
      style={{
        alignItems: "center",
        paddingTop: SAFE.top + 26,
        paddingLeft: SAFE.side,
        paddingRight: SAFE.side,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          boxSizing: "border-box",
          width: "100%",
          maxWidth: 920,
          padding: "20px 24px",
          border: "1px solid rgba(148,163,184,0.3)",
          borderLeft: `3px solid ${BLUE}`,
          borderRadius: 12,
          background: "linear-gradient(125deg, rgba(15,23,42,0.88), rgba(8,12,16,0.76))",
          boxShadow: "0 16px 48px rgba(0,0,0,0.28)",
          color: "#e2e8f0",
          fontFamily: "Inter, Helvetica, Arial, sans-serif",
          opacity: entrance * exit,
          transform: `translateY(${interpolate(entrance, [0, 1], [-20, 0])}px)`,
          backdropFilter: "blur(14px)",
        }}
      >
        <div
          style={{
            marginBottom: 8,
            color: BLUE,
            fontSize: 18,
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
            fontSize: 27,
            fontWeight: 650,
            lineHeight: 1.24,
          }}
        >
          {fact.claim}
        </div>
        <div
          style={{
            marginTop: 10,
            color: "#94a3b8",
            fontSize: 16,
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
  const numeric = /^[~+-]?(?:[$€£¥])?\d[\d,.]*(?:\s?(?:%|[MBK]))?$/.test(active.word);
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
  const baseFontSize = numeric ? 164 : highImpact ? 142 : 120;
  const fontSize = Math.min(baseFontSize, 900 / Math.max(1, active.word.length) * 1.7);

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
          maxWidth: 920,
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

const ProgressBar: React.FC<{ durationFrames: number }> = ({ durationFrames }) => {
  const frame = useCurrentFrame();
  const progress = interpolate(frame, [0, durationFrames - 1], [0, 100], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return (
    <div
      style={{
        position: "absolute",
        top: SAFE.top - 10,
        left: SAFE.side,
        right: SAFE.side,
        height: 3,
        overflow: "hidden",
        borderRadius: 4,
        background: "rgba(148,163,184,0.2)",
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          width: `${progress}%`,
          height: "100%",
          background: `linear-gradient(90deg, ${BLUE}, ${GREEN})`,
          boxShadow: `0 0 14px ${BLUE}bb`,
        }}
      />
    </div>
  );
};

export const Reel: React.FC<ReelProps> = ({
  timeline,
  audioEnergy = [],
  audioAvailable = false,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const smoothedEnergy = useMemo(
    () => smoothAudioEnergy(audioEnergy, fps),
    [audioEnergy, fps],
  );
  const energy = smoothedEnergy[frame] ?? 0;
  const durationFrames = timeline.meta.durationFrames;

  return (
    <AbsoluteFill style={{ backgroundColor: DARK, overflow: "hidden" }}>
      <AmbientLayer frame={frame} energy={energy} />
      <ParallaxStage frame={frame} energy={energy}>
        {timeline.scenes.map((scene, index) => {
          const from = Math.max(0, scene.startFrame - TRANSITION_FRAMES);
          const to = Math.min(
            durationFrames,
            scene.startFrame + scene.durationFrames + TRANSITION_FRAMES,
          );
          const sceneCaptions = timeline.captions
            .filter(
              (caption) =>
                caption.startFrame >= scene.startFrame &&
                caption.startFrame < scene.startFrame + scene.durationFrames,
            )
            .map((caption) => caption.word)
            .join(" ");

          return (
            <Sequence key={scene.id} from={from} durationInFrames={to - from}>
              <SceneLayer
                scene={scene}
                sceneIndex={index}
                text={sceneCaptions}
                frame={frame}
                energy={energy}
                totalFrames={durationFrames}
                fps={fps}
                accentColor={timeline.meta.accentColor}
              />
            </Sequence>
          );
        })}
      </ParallaxStage>
      <FactBadge timeline={timeline} />
      <KineticCaption captions={timeline.captions} accent={timeline.meta.accentColor} />
      <ProgressBar durationFrames={durationFrames} />
      <AudioTrack available={audioAvailable} />
    </AbsoluteFill>
  );
};
