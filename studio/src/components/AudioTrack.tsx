import React from "react";
import { Audio, staticFile } from "remotion";

export const AudioTrack: React.FC<{ available: boolean }> = ({ available }) => {
  if (!available) return null;
  return <Audio src={staticFile("narration.mp3")} />;
};
