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
  RenderScene,
  RenderTimeline,
} from "./types";
import { AudioTrack } from "./components/AudioTrack";
import { DocumentaryAtmosphere } from "./components/DocumentaryAtmosphere";
import { FactCitationCard } from "./components/FactCitationCard";
import { KineticCaption } from "./components/KineticCaption";
import { ProgressBar } from "./components/ProgressBar";
import { SceneArtwork } from "./components/SceneArtwork";
import { StageScene } from "./components/StageScene";

const TRANSITION_FRAMES = 14;
const DEFAULT_SCENE_METADATA: DocumentarySceneMetadata = {
  label: "THE ARCHIVE",
  headline: "The story takes shape",
  sceneType: "dossier",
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
  metadata,
  sceneMetadata,
  frame,
  energy,
  totalFrames,
  fps,
  accentColor,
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
  const scale = 1 + progress * 0.06 + energy * 0.004;
  const driftX = Math.sin((frame + sceneIndex * 19) / 88) * 3;
  const background = scene.visual.type === "color" ? scene.visual.ref : "#0b0d10";

  return (
    <AbsoluteFill
      style={{
        overflow: "hidden",
        backgroundColor: scene.stage ? "transparent" : background,
        opacity,
        transform: `translate3d(${driftX}px, 0, 0) scale(${scale})`,
        transformOrigin: "50% 50%",
      }}
    >
      <SceneArtwork
        metadata={metadata}
        sceneMetadata={sceneMetadata}
        sceneIndex={sceneIndex}
        accentColor={accentColor}
        frame={Math.max(0, localFrame)}
        durationFrames={scene.durationFrames}
        fps={fps}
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
  const parallaxX = Math.sin(frame / 110) * 4;
  const parallaxY = Math.cos(frame / 145) * 3;
  const activeStageScene = timeline.scenes.find(
    (scene) =>
      scene.stage !== undefined &&
      frame >= scene.startFrame &&
      frame < scene.startFrame + scene.durationFrames,
  );

  return (
    <AbsoluteFill style={{ backgroundColor: "#0b0d10", overflow: "hidden" }}>
      <DocumentaryAtmosphere frame={frame} energy={energy} />
      <AbsoluteFill
        style={{
          transform: `translate3d(${parallaxX}px, ${parallaxY}px, 0) scale(${1 + energy * 0.006})`,
          transformOrigin: "50% 50%",
        }}
      >
        {activeStageScene?.stage && (
          <StageScene
            stage={activeStageScene.stage}
            frame={frame - activeStageScene.startFrame}
            durationFrames={activeStageScene.durationFrames}
            energy={energy}
            fps={fps}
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
                accentColor={timeline.meta.accentColor}
              />
            </Sequence>
          );
        })}
      </AbsoluteFill>
      <FactCitationCard timeline={timeline} />
      <KineticCaption captions={timeline.captions} />
      <ProgressBar durationFrames={durationFrames} />
      <AudioTrack available={audioAvailable} />
    </AbsoluteFill>
  );
};
