import { spring } from "remotion";

export const sceneMotion = (frame: number, durationFrames: number, fps: number) => {
  const entrance = spring({
    frame,
    fps,
    config: { damping: 20, stiffness: 100, mass: 0.8 },
  });
  const exit = spring({
    frame: Math.max(0, frame - (durationFrames - 18)),
    fps,
    config: { damping: 22, stiffness: 90, mass: 0.8 },
  });
  return { entrance, opacity: entrance * (1 - exit) };
};
