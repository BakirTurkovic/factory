import React from "react";
import type { SceneGraphicProps } from "./SceneGraphicProps";
import { BlueprintDiagramScene } from "./BlueprintDiagramScene";
import { KineticFocusScene } from "./KineticFocusScene";
import { SplitCompareScene } from "./SplitCompareScene";
import { StatCalloutScene } from "./StatCalloutScene";

const SCENE_TYPES = [
  StatCalloutScene,
  BlueprintDiagramScene,
  SplitCompareScene,
  KineticFocusScene,
] as const;

export const SceneArtwork: React.FC<SceneGraphicProps & { sceneIndex: number }> = ({
  sceneIndex,
  ...props
}) => {
  const Component = SCENE_TYPES[sceneIndex % SCENE_TYPES.length];
  return <Component {...props} />;
};
