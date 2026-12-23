import React, { useMemo } from "react";
import {
  AbsoluteFill,
  Sequence,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type {
  DocumentarySceneMetadata,
  NarratorCharacter as NarratorCharacterData,
  RenderScene,
  RenderTimeline,
} from "./types";
import { AudioTrack } from "./components/AudioTrack";
import { DocumentaryAtmosphere } from "./components/DocumentaryAtmosphere";
import { ExplainerStage } from "./components/ExplainerStage";
import { KineticCaption } from "./components/KineticCaption";
import { ProgressBar } from "./components/ProgressBar";
import { SceneArtwork } from "./components/SceneArtwork";
import { sceneCameraBeat } from "./components/sceneMotion";
import { getSceneTheme } from "./components/sceneTheme";
import { SAFE } from "./constants";

const TRANSITION_FRAMES = 14;
const DEFAULT_SCENE_METADATA: DocumentarySceneMetadata = {
  label: "THE ARCHIVE",
  headline: "The story takes shape",
  sceneType: "dossier",
};
const DEFAULT_NARRATOR_CHARACTER: NarratorCharacterData = {
  outfit: "editorial_casual",
  pose: "explaining",
};

export interface ReelProps extends Record<string, unknown> {
  timeline: RenderTimeline;
  audioEnergy?: number[];
  audioAvailable?: boolean;
  sceneMetadata?: DocumentarySceneMetadata[];
}

interface SceneLayerProps {
  scene: RenderScene;
  sceneIndex: number;
  metadata: DocumentarySceneMetadata;
  sceneMetadata: DocumentarySceneMetadata[];
  topic: string;
  frame: number;
  energy: number;
  totalFrames: number;
  fps: number;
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
  metadata,
  sceneMetadata,
  frame,
  energy,
  totalFrames,
  fps,
  topic,
}) => {
  const start = scene.startFrame;
  const end = start + scene.durationFrames;
  const localFrame = frame - start;
  const entrance = spring({
    frame: Math.max(0, localFrame + TRANSITION_FRAMES),
    fps,
    config: { damping: 22, stiffness: 95, mass: 0.8 },
  });
  const exit =
    end < totalFrames
      ? spring({
          frame: Math.max(0, frame - (end - TRANSITION_FRAMES)),
          fps,
          config: { damping: 22, stiffness: 95, mass: 0.8 },
        })
      : 0;
  const opacity = entrance * (1 - exit);
  const progress = interpolate(localFrame, [0, scene.durationFrames], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const cutPulse = interpolate(localFrame, [0, 3, 18], [0, 0.1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const scale = 1 + progress * 0.08 + energy * 0.006 + cutPulse * 0.08;
  const driftX = Math.sin((frame + sceneIndex * 19) / 82) * 9;
  const driftY = Math.cos((frame + sceneIndex * 23) / 118) * 6;
  const camera = sceneCameraBeat(Math.max(0, localFrame), fps, sceneIndex);
  const theme = getSceneTheme(topic, metadata);
  const background =
    scene.visual.type === "color" ? scene.visual.ref : theme.background;
  const timeSeconds = Math.floor(frame / fps);
  const timecode = `${String(Math.floor(timeSeconds / 60)).padStart(2, "0")}:${String(timeSeconds % 60).padStart(2, "0")}`;

  return (
    <AbsoluteFill
      style={{
        overflow: "hidden",
        backgroundColor: "transparent",
        opacity,
        transform: `perspective(1600px) translate3d(${driftX + camera.x}px, ${driftY + camera.y}px, 0) rotateY(${camera.rotateY}deg) rotateZ(${camera.rotateZ}deg) scale(${scale})`,
        transformOrigin: "50% 50%",
      }}
    >
      {!scene.stage && (
        <AbsoluteFill style={{ backgroundColor: background, opacity: 0.16 }} />
      )}
      <SceneArtwork
        metadata={metadata}
        sceneMetadata={sceneMetadata}
        sceneIndex={sceneIndex}
        accentColor={theme.accent}
        frame={Math.max(0, localFrame)}
        durationFrames={scene.durationFrames}
        fps={fps}
      />
      <div
        style={{
          position: "absolute",
          top: SAFE.top + 32,
          left: SAFE.side,
          right: SAFE.side,
          display: "flex",
          justifyContent: "space-between",
          color: "rgba(220,234,255,0.68)",
          fontFamily: "Inter, Helvetica, Arial, sans-serif",
          fontSize: 13,
          fontWeight: 700,
          letterSpacing: 2,
          textTransform: "uppercase",
          opacity: 0.9,
          pointerEvents: "none",
        }}
      >
        <span>
          FIELD {String(sceneIndex + 1).padStart(2, "0")} / {String(sceneMetadata.length).padStart(2, "0")}
        </span>
        <span>{timecode}</span>
      </div>
      <svg
        width="100%"
        height="100%"
        viewBox="0 0 1080 1920"
        preserveAspectRatio="none"
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
        aria-hidden
      >
        <path
          d="M80 238 H110 M80 238 V268 M1000 238 H970 M1000 238 V268 M80 1365 H110 M80 1365 V1335 M1000 1365 H970 M1000 1365 V1335"
          fill="none"
          stroke={theme.accent}
          strokeWidth="1.5"
        />
      </svg>
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse at 50% 52%, ${theme.accent}${Math.round(cutPulse * 0.7 * 255).toString(16).padStart(2, "0")}, transparent 62%)`,
          pointerEvents: "none",
        }}
      />
    </AbsoluteFill>
  );
};

export const Reel: React.FC<ReelProps> = ({
  timeline,
  audioEnergy = [],
  audioAvailable = false,
  sceneMetadata = [],
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const smoothedEnergy = useMemo(
    () => smoothAudioEnergy(audioEnergy, fps),
    [audioEnergy, fps],
  );
  const energy = smoothedEnergy[frame] ?? 0;
  const durationFrames = timeline.meta.durationFrames;
  const completeMetadata = useMemo(
    () =>
      timeline.scenes.map(
        (_, index) => sceneMetadata[index] ?? DEFAULT_SCENE_METADATA,
      ),
    [sceneMetadata, timeline.scenes],
  );
  const character = timeline.character ?? DEFAULT_NARRATOR_CHARACTER;
  const parallaxX = Math.sin(frame / 110) * 8;
  const parallaxY = Math.cos(frame / 145) * 6;
  const activeSceneIndex = timeline.scenes.findIndex(
    (scene) =>
      frame >= scene.startFrame &&
      frame < scene.startFrame + scene.durationFrames,
  );
  const activeScene = timeline.scenes[activeSceneIndex];
  const activeMetadata =
    activeSceneIndex >= 0
      ? completeMetadata[activeSceneIndex]
      : DEFAULT_SCENE_METADATA;
  const activeTheme = getSceneTheme(timeline.meta.title, activeMetadata);
  const sceneCueText = useMemo(() => {
    if (!activeScene) {
      return `${timeline.meta.title} ${activeMetadata.label} ${activeMetadata.headline}`;
    }

    const sceneEnd = activeScene.startFrame + activeScene.durationFrames;
    const narration = timeline.captions
      .filter(
        (caption) =>
          caption.startFrame < sceneEnd &&
          caption.endFrame > activeScene.startFrame,
      )
      .map((caption) => caption.word)
      .join(" ");

    return [
      timeline.meta.title,
      activeMetadata.label,
      activeMetadata.headline,
      activeMetadata.metric ?? "",
      activeMetadata.year ?? "",
      activeMetadata.date ?? "",
      narration,
      activeScene.layout,
      activeScene.visual.ref,
      activeScene.overlay ?? "",
    ].join(" ");
  }, [activeMetadata, activeScene, timeline.captions, timeline.meta.title]);
  return (
    <AbsoluteFill style={{ backgroundColor: activeTheme.background, overflow: "hidden" }}>
      <DocumentaryAtmosphere frame={frame} energy={energy} theme={activeTheme} />
      <AbsoluteFill
        style={{
          transform: `translate3d(${parallaxX}px, ${parallaxY}px, 0) scale(${1 + energy * 0.01})`,
          transformOrigin: "50% 50%",
        }}
      >
        {activeScene && (
          <ExplainerStage
            character={character}
            metadata={activeMetadata}
            frame={frame}
            sceneFrame={frame - activeScene.startFrame}
            sceneIndex={activeSceneIndex}
            sceneCount={timeline.scenes.length}
            durationFrames={activeScene.durationFrames}
            energy={energy}
            fps={fps}
            theme={activeTheme}
            cueText={sceneCueText}
          />
        )}
        {timeline.scenes.map((scene, index) => {
          const from = Math.max(0, scene.startFrame - TRANSITION_FRAMES);
          const end = scene.startFrame + scene.durationFrames;
          const to = Math.min(
            durationFrames,
            end + (end < durationFrames ? TRANSITION_FRAMES : 0),
          );
          return (
            <Sequence key={scene.id} from={from} durationInFrames={to - from}>
              <SceneLayer
                scene={scene}
                sceneIndex={index}
                metadata={completeMetadata[index]}
                sceneMetadata={completeMetadata}
                frame={frame}
                energy={energy}
                totalFrames={durationFrames}
                fps={fps}
                topic={timeline.meta.title}
              />
            </Sequence>
          );
        })}
      </AbsoluteFill>
      <KineticCaption captions={timeline.captions} accentColor={activeTheme.accent} />
      <ProgressBar durationFrames={durationFrames} accentColor={activeTheme.accent} />
      <AudioTrack available={audioAvailable} />
    </AbsoluteFill>
  );
};
