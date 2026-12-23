import React from "react";
import { DossierCardScene } from "./DossierCardScene";
import { RouteDiagramScene } from "./RouteDiagramScene";
import { StatHighlightScene } from "./StatHighlightScene";
import { TimelineArcScene } from "./TimelineArcScene";
import type { SceneGraphicProps } from "./SceneGraphicProps";

const hasNumericMetric = (metric?: string): boolean =>
  metric !== undefined && /[+-]?(?:[$€£])?\d/.test(metric);

export const SceneArtwork: React.FC<SceneGraphicProps> = (props) => {
  const { metadata, sceneMetadata } = props;
  if (metadata.sceneType === "stat" && hasNumericMetric(metadata.metric)) {
    return <StatHighlightScene {...props} />;
  }
  if (
    metadata.sceneType === "timeline" &&
    sceneMetadata.some((item) => item.date !== undefined || item.year !== undefined)
  ) {
    return <TimelineArcScene {...props} />;
  }
  if (metadata.sceneType === "route") {
    return <RouteDiagramScene {...props} />;
  }
  return <DossierCardScene {...props} />;
};
