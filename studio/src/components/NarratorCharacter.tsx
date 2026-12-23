import React, { useEffect, useLayoutEffect, useMemo } from "react";
import { useLoader } from "@react-three/fiber";
import {
  AnimationMixer,
  BoxGeometry,
  ConeGeometry,
  CylinderGeometry,
  LoopRepeat,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  SphereGeometry,
  Vector3,
  type AnimationAction,
  type AnimationClip,
  type BufferGeometry,
  type Material,
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { staticFile } from "remotion";
import type { DocumentarySceneMetadata, NarratorCharacter as NarratorCharacterData } from "../types";

const MODEL_FILE = "models/character-medium.glb";
const IDLE_FILE = "models/idle.glb";
const WALK_FILE = "models/walk.glb";

[MODEL_FILE, IDLE_FILE, WALK_FILE].forEach((file) => {
  useLoader.preload(GLTFLoader, staticFile(file));
});

type AnimationName = "idle" | "walk";

interface AnimatedNarratorModelProps {
  character: NarratorCharacterData;
  metadata: DocumentarySceneMetadata;
  frame: number;
  sceneFrame: number;
  sceneIndex: number;
  sceneCount: number;
  energy: number;
  fps: number;
}

const OUTFIT_COLORS: Record<
  NarratorCharacterData["outfit"],
  { jacket: string; shirt: string; detail: string }
> = {
  finance_suit: { jacket: "#213858", shirt: "#f0eee7", detail: "#46d8fa" },
  tech_turtleneck: { jacket: "#154958", shirt: "#174350", detail: "#65efff" },
  history_coat: { jacket: "#38486a", shirt: "#dfd4bf", detail: "#ffc15b" },
  editorial_casual: { jacket: "#285575", shirt: "#f0eee7", detail: "#62e6d1" },
};

const findClip = (clips: AnimationClip[], name: string): AnimationClip => {
  const clip = clips.find((candidate) => candidate.name === name);
  if (!clip) {
    throw new Error(`Narrator animation "${name}" was not found in the Kenney model pack`);
  }
  return clip;
};

const smoothStep = (value: number): number => {
  const t = Math.min(1, Math.max(0, value));
  return t * t * (3 - 2 * t);
};

const boneOrThrow = (actor: Object3D, name: string): Object3D => {
  const bone = actor.getObjectByName(name);
  if (!bone) {
    throw new Error(`Narrator model is missing the "${name}" rig joint`);
  }
  return bone;
};

const attachLocal = (
  parent: Object3D,
  geometry: BufferGeometry,
  material: MeshStandardMaterial,
  position: [number, number, number],
): Mesh => {
  const mesh = new Mesh(geometry, material);
  mesh.position.set(...position);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
};

const addClothingSegment = (
  actor: Object3D,
  startName: string,
  endName: string,
  radius: number,
  material: MeshStandardMaterial,
): void => {
  const start = boneOrThrow(actor, startName);
  const end = boneOrThrow(actor, endName);
  actor.updateMatrixWorld(true);
  const startPosition = start.getWorldPosition(new Vector3());
  const endPosition = end.getWorldPosition(new Vector3());
  const axis = endPosition.clone().sub(startPosition);
  const length = axis.length();
  const segment = new Mesh(
    new CylinderGeometry(radius * 0.82, radius, length * 1.08, 8),
    material,
  );
  segment.position.copy(startPosition.add(endPosition).multiplyScalar(0.5));
  segment.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), axis.normalize());
  segment.castShadow = true;
  segment.receiveShadow = true;
  actor.add(segment);
  actor.updateMatrixWorld(true);
  start.attach(segment);
};

const createCharacterDetails = (
  actor: Object3D,
  outfit: NarratorCharacterData["outfit"],
): void => {
  const colors = OUTFIT_COLORS[outfit];
  const skinMaterial = new MeshStandardMaterial({
    color: "#d89d78",
    roughness: 0.78,
  });
  const jacketMaterial = new MeshStandardMaterial({
    color: colors.jacket,
    roughness: 0.62,
    metalness: 0.06,
  });
  const shirtMaterial = new MeshStandardMaterial({
    color: colors.shirt,
    roughness: 0.72,
  });
  const detailMaterial = new MeshStandardMaterial({
    color: colors.detail,
    emissive: colors.detail,
    emissiveIntensity: 0.18,
    roughness: 0.48,
    metalness: 0.22,
  });
  const hairMaterial = new MeshStandardMaterial({
    color: "#172438",
    roughness: 0.78,
  });
  const eyeMaterial = new MeshStandardMaterial({
    color: "#f8fbff",
    roughness: 0.35,
  });
  const pupilMaterial = new MeshStandardMaterial({
    color: "#15243d",
    roughness: 0.28,
  });
  const mouthMaterial = new MeshStandardMaterial({
    color: "#754c46",
    roughness: 0.76,
  });

  actor.traverse((object) => {
    if (!(object instanceof Mesh)) {
      return;
    }

    object.castShadow = true;
    object.receiveShadow = true;
    const tintMaterial = (material: Material): Material => {
      const tint = material.clone();
      if (tint instanceof MeshStandardMaterial) {
        tint.color.copy(skinMaterial.color);
        tint.vertexColors = false;
        tint.roughness = 0.78;
        tint.metalness = 0;
      }
      return tint;
    };
    object.material = Array.isArray(object.material)
      ? object.material.map(tintMaterial)
      : tintMaterial(object.material);
  });

  const head = boneOrThrow(actor, "Head");
  const faceZ = 0.53;
  const hair = attachLocal(
    head,
    new SphereGeometry(0.245, 16, 10),
    hairMaterial,
    [0, 0.54, 0.38],
  );
  hair.scale.set(1.05, 0.66, 0.9);
  attachLocal(
    head,
    new BoxGeometry(0.33, 0.095, 0.16),
    hairMaterial,
    [0, 0.46, 0.57],
  );
  for (const side of [-1, 1]) {
    attachLocal(
      head,
      new SphereGeometry(0.046, 12, 8),
      eyeMaterial,
      [side * 0.105, 0.31, faceZ],
    );
    attachLocal(
      head,
      new SphereGeometry(0.022, 10, 8),
      pupilMaterial,
      [side * 0.105, 0.31, faceZ + 0.045],
    );
    attachLocal(
      head,
      new BoxGeometry(0.085, 0.019, 0.027),
      hairMaterial,
      [side * 0.105, 0.38, faceZ + 0.012],
    );
  }
  attachLocal(
    head,
    new ConeGeometry(0.035, 0.095, 8),
    shirtMaterial,
    [0, 0.245, faceZ + 0.055],
  );
  attachLocal(
    head,
    new BoxGeometry(0.095, 0.018, 0.025),
    mouthMaterial,
    [0, 0.165, faceZ + 0.025],
  );

  const upperChest = boneOrThrow(actor, "UpperChest");
  attachLocal(
    upperChest,
    new CylinderGeometry(0.36, 0.44, 0.9, 10, 1),
    jacketMaterial,
    [0, -0.18, 0],
  );
  attachLocal(
    upperChest,
    new BoxGeometry(0.43, 0.72, 0.09),
    jacketMaterial,
    [0, -0.2, 0.29],
  );
  attachLocal(
    upperChest,
    new BoxGeometry(0.14, 0.47, 0.035),
    shirtMaterial,
    [0, -0.12, 0.35],
  );
  if (outfit === "tech_turtleneck") {
    attachLocal(
      upperChest,
      new CylinderGeometry(0.17, 0.21, 0.2, 10),
      detailMaterial,
      [0, 0.23, 0],
    );
  } else {
    attachLocal(
      upperChest,
      new ConeGeometry(0.075, 0.34, 4),
      detailMaterial,
      [0, -0.2, 0.38],
    );
    for (const side of [-1, 1]) {
      attachLocal(
        upperChest,
        new BoxGeometry(0.12, 0.44, 0.04),
        shirtMaterial,
        [side * 0.11, -0.12, 0.37],
      );
    }
  }

  for (const side of ["Left", "Right"] as const) {
    addClothingSegment(
      actor,
      `${side}Arm`,
      `${side}ForeArm`,
      0.115,
      jacketMaterial,
    );
    addClothingSegment(
      actor,
      `${side}ForeArm`,
      `${side}Hand`,
      0.09,
      jacketMaterial,
    );
    addClothingSegment(
      actor,
      `${side}UpLeg`,
      `${side}Leg`,
      0.15,
      jacketMaterial,
    );
    addClothingSegment(
      actor,
      `${side}Leg`,
      `${side}Foot`,
      0.11,
      jacketMaterial,
    );
  }
};

export const AnimatedNarratorModel: React.FC<AnimatedNarratorModelProps> = ({
  character,
  metadata,
  frame,
  sceneFrame,
  sceneIndex,
  sceneCount,
  energy,
  fps,
}) => {
  const model = useLoader(GLTFLoader, staticFile(MODEL_FILE));
  const idleAnimation = useLoader(GLTFLoader, staticFile(IDLE_FILE));
  const walkAnimation = useLoader(GLTFLoader, staticFile(WALK_FILE));
  const actor = useMemo(() => {
    const instance = clone(model.scene);
    createCharacterDetails(instance, character.outfit);
    return instance;
  }, [character.outfit, model.scene]);
  const clips = useMemo(
    () => ({
      idle: findClip(idleAnimation.animations, "Idle"),
      walk: findClip(walkAnimation.animations, "Walk"),
    }),
    [idleAnimation.animations, walkAnimation.animations],
  );
  const animationState = useMemo(() => {
    const mixer = new AnimationMixer(actor);
    const actions: Record<AnimationName, AnimationAction> = {
      idle: mixer.clipAction(clips.idle),
      walk: mixer.clipAction(clips.walk),
    };

    Object.values(actions).forEach((action) => {
      action.setLoop(LoopRepeat, Infinity);
      action.play();
      action.setEffectiveWeight(0);
    });

    return { mixer, actions };
  }, [actor, clips]);

  const isIntro = sceneIndex === 0;
  const isFinale = sceneIndex === sceneCount - 1;
  const introWalk = isIntro ? 1 - smoothStep(sceneFrame / 26) : 0;
  const gestureProgress = smoothStep((sceneFrame + 1) / 18);
  const wave =
    isIntro
      ? gestureProgress * (1 - smoothStep((sceneFrame - fps * 2) / 14))
      : 0;
  const presentation =
    metadata.sceneType === "stat" ||
    metadata.sceneType === "route" ||
    metadata.sceneType === "timeline";
  const pointGesture = presentation ? gestureProgress : 0;
  const analyticalBoost =
    (character.pose === "analytical" ? 0.2 : 0) + energy * 0.15;
  const finaleGesture = isFinale ? gestureProgress : 0;
  const entrance = smoothStep(sceneFrame / 26);
  const finalePush = isFinale ? smoothStep(sceneFrame / 30) : 0;

  useLayoutEffect(() => {
    const { actions, mixer } = animationState;
    actions.walk.setEffectiveWeight(introWalk);
    actions.idle.setEffectiveWeight(1 - introWalk);
    mixer.setTime(frame / fps);

    const rightArm = boneOrThrow(actor, "RightArm");
    const rightForeArm = boneOrThrow(actor, "RightForeArm");
    const leftArm = boneOrThrow(actor, "LeftArm");
    const leftForeArm = boneOrThrow(actor, "LeftForeArm");
    rightArm.rotation.z += wave * (1.18 + Math.sin(sceneFrame / 3) * 0.16);
    rightForeArm.rotation.z -= wave * (0.32 + Math.sin(sceneFrame / 3) * 0.2);
    leftArm.rotation.z -= pointGesture * (0.85 + analyticalBoost);
    leftForeArm.rotation.z += pointGesture * 0.42;
    rightArm.rotation.z += finaleGesture * 0.9;
    rightForeArm.rotation.z -= finaleGesture * 0.26;
  }, [
    actor,
    animationState,
    analyticalBoost,
    finaleGesture,
    frame,
    fps,
    introWalk,
    pointGesture,
    sceneFrame,
    wave,
  ]);

  useEffect(
    () => () => {
      animationState.mixer.stopAllAction();
    },
    [animationState],
  );

  const entryX = isIntro ? 1.62 - entrance * 0.84 : 0.78;
  const position: [number, number, number] = [
    entryX,
    -1.25,
    0.1 - finalePush * 0.58,
  ];
  const rotationY = isIntro ? 0.82 - entrance * 1.0 : -0.18;

  return (
    <primitive
      object={actor}
      position={position}
      rotation={[0, rotationY, 0]}
      scale={0.28 + finalePush * 0.035}
    />
  );
};
