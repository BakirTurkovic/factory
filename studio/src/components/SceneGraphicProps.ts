import type { DocumentarySceneMetadata } from "../types";

export interface SceneGraphicProps {
  metadata: DocumentarySceneMetadata;
  sceneMetadata: DocumentarySceneMetadata[];
  accentColor: string;
  frame: number;
  durationFrames: number;
  fps: number;
  sceneIndex: number;
}
