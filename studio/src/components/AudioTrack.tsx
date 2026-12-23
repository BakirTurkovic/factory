import React from "react";
import { Audio, interpolate, staticFile } from "remotion";

const DEFAULT_BGM_PATH = "audio/bgm/fallback-pulse.wav";
const BGM_VOLUME = 0.075;

export const AudioTrack: React.FC<{
  available: boolean;
  audioEnergy: number[];
  durationFrames: number;
  fps: number;
  bgmPath?: string;
}> = ({ available, audioEnergy, durationFrames, fps, bgmPath }) => (
  <>
    {available && <Audio src={staticFile("narration.mp3")} />}
    <Audio
      src={staticFile(bgmPath ?? DEFAULT_BGM_PATH)}
      loop
      volume={(frame) => {
        const fadeIn = interpolate(frame, [0, fps * 0.5], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        const fadeOut = interpolate(
          frame,
          [durationFrames - fps * 1.5, durationFrames],
          [1, 0],
          {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          },
        );
        const energy = audioEnergy[Math.floor(frame)] ?? 0;
        const duck = available ? 1 - 0.65 * Math.min(1, Math.max(0, energy)) : 1;
        return BGM_VOLUME * fadeIn * fadeOut * duck;
      }}
    />
  </>
);
