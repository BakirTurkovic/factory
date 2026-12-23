import { interpolate, spring } from "remotion";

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

const cameraViews = [
  { x: -18, y: 7, rotateY: -0.5, rotateZ: -0.18 },
  { x: 16, y: -9, rotateY: 0.45, rotateZ: 0.12 },
  { x: 2, y: 4, rotateY: -0.2, rotateZ: 0.2 },
] as const;

export const sceneCameraBeat = (
  frame: number,
  fps: number,
  sceneIndex: number,
) => {
  const period = Math.max(1, fps * 4);
  const beat = Math.floor(frame / period);
  const viewAt = (index: number) =>
    cameraViews[((index % cameraViews.length) + cameraViews.length) % cameraViews.length];
  const current = viewAt(sceneIndex + beat);
  if (beat === 0) return current;

  const previous = viewAt(sceneIndex + beat - 1);
  const progress = interpolate(frame % period, [0, 12], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return {
    x: interpolate(progress, [0, 1], [previous.x, current.x]),
    y: interpolate(progress, [0, 1], [previous.y, current.y]),
    rotateY: interpolate(progress, [0, 1], [previous.rotateY, current.rotateY]),
    rotateZ: interpolate(progress, [0, 1], [previous.rotateZ, current.rotateZ]),
  };
};
