import React, { useEffect, useLayoutEffect, useMemo } from "react";
import { ThreeCanvas } from "@remotion/three";
import { useLoader, useThree } from "@react-three/fiber";
import {
  AnimationMixer,
  LoopRepeat,
  Mesh,
  MeshStandardMaterial,
  type Material,
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { staticFile } from "remotion";
import modelCatalog from "../../../assets/models/catalog.json";
import { HEIGHT, WIDTH } from "../constants";
import type { SceneStage } from "../types";

const STAGE_ASSETS = [
  ...modelCatalog.characters.map((character) => character.model),
  ...modelCatalog.animations.map((animation) => animation.file),
];

STAGE_ASSETS.forEach((asset) => {
  useLoader.preload(GLTFLoader, staticFile(asset));
});

interface StageSceneProps {
  stage: SceneStage;
  frame: number;
  durationFrames: number;
  energy: number;
  fps: number;
}

interface CharacterProps {
  modelFile: string;
  animationFile: string;
  animationClip: string;
  frame: number;
  fps: number;
}

interface StageWorldProps {
  environment: string;
  character: CharacterProps;
  propIds: string[];
  cameraMove: string;
  cameraTarget: string;
  frame: number;
  durationFrames: number;
  energy: number;
  fps: number;
}

const findCatalogEntry = <T extends { id: string }>(
  entries: readonly T[],
  id: string,
  category: string,
): T => {
  const entry = entries.find((candidate) => candidate.id === id);
  if (!entry) {
    throw new Error(`Unknown ${category} id "${id}" in assets/models/catalog.json`);
  }
  return entry;
};

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

const CameraRig: React.FC<{
  move: string;
  target: string;
  hasProps: boolean;
  frame: number;
  durationFrames: number;
}> = ({ move, target, hasProps, frame, durationFrames }) => {
  const camera = useThree((state) => state.camera);
  const progress = clamp01(frame / Math.max(1, durationFrames));
  const targets: Record<string, [number, number, number]> = {
    character: [0.85, -0.05, 0],
    stage_center: [0, -0.05, 0],
    primary_prop: hasProps ? [-1.1, -0.25, 0] : [0, -0.05, 0],
  };
  const targetPosition = targets[target];

  if (!targetPosition) {
    throw new Error(`Unsupported camera target "${target}" in assets/models/catalog.json`);
  }

  let xOffset = 0;
  let zOffset = 0;
  if (move === "push_in") {
    zOffset = -0.85 * progress;
  } else if (move === "pan") {
    xOffset = (progress - 0.5) * 0.7;
  } else if (move === "orbit") {
    const angle = progress * Math.PI * 0.8;
    xOffset = Math.sin(angle) * 0.55;
    zOffset = (Math.cos(angle) - 1) * 0.3;
  } else {
    throw new Error(`Unsupported camera move "${move}" in assets/models/catalog.json`);
  }

  useLayoutEffect(() => {
    camera.position.set(
      targetPosition[0] + xOffset,
      targetPosition[1] + 1.15,
      targetPosition[2] + 8.2 + zOffset,
    );
    camera.lookAt(...targetPosition);
  }, [camera, targetPosition, xOffset, zOffset]);

  return null;
};

const CharacterModel: React.FC<CharacterProps> = ({
  modelFile,
  animationFile,
  animationClip,
  frame,
  fps,
}) => {
  const model = useLoader(GLTFLoader, staticFile(modelFile));
  const animation = useLoader(GLTFLoader, staticFile(animationFile));
  const character = useMemo(() => {
    const instance = clone(model.scene);
    instance.traverse((object) => {
      if (object instanceof Mesh) {
        object.castShadow = true;
        object.receiveShadow = true;
        const tintMaterial = (material: Material): Material => {
          const tinted = material.clone();
          if (tinted instanceof MeshStandardMaterial) {
            tinted.color.set("#a79d8d");
            tinted.roughness = 0.9;
            tinted.metalness = 0.02;
          }
          return tinted;
        };
        object.material = Array.isArray(object.material)
          ? object.material.map(tintMaterial)
          : tintMaterial(object.material);
      }
    });
    return instance;
  }, [model.scene]);
  const clip = animation.animations.find((candidate) => candidate.name === animationClip);

  if (!clip) {
    throw new Error(
      `Animation clip "${animationClip}" was not found in ${animationFile}`,
    );
  }

  const mixer = useMemo(() => {
    const instance = new AnimationMixer(character);
    instance.clipAction(clip).setLoop(LoopRepeat, Infinity).play();
    return instance;
  }, [character, clip]);

  useLayoutEffect(() => {
    const time = clip.duration > 0 ? (frame / fps) % clip.duration : 0;
    mixer.setTime(time);
  }, [clip.duration, frame, fps, mixer]);

  useEffect(() => {
    return () => {
      mixer.stopAllAction();
    };
  }, [mixer]);

  return (
    <primitive
      object={character}
      position={[0.8, -0.65, 0.15]}
      rotation={[0, -0.18, 0]}
      scale={0.42}
    />
  );
};

const GlobeProp: React.FC<{ frame: number; fps: number }> = ({ frame, fps }) => (
  <group
    position={[-0.72, -0.28, 0.15]}
    rotation={[0, (frame / fps) * 0.08, 0]}
    scale={0.72}
  >
    <mesh>
      <icosahedronGeometry args={[0.48, 1]} />
      <meshStandardMaterial color="#59605d" roughness={0.85} wireframe />
    </mesh>
    <mesh rotation={[0.35, 0, 0]}>
      <torusGeometry args={[0.56, 0.012, 5, 48]} />
      <meshStandardMaterial color="#d97706" emissive="#5e2e08" />
    </mesh>
    <mesh rotation={[Math.PI / 2, 0, 0]}>
      <torusGeometry args={[0.53, 0.008, 4, 48]} />
      <meshStandardMaterial color="#94a3b8" />
    </mesh>
  </group>
);

const ArchiveMapProp: React.FC = () => (
  <group position={[-1.1, -0.72, 0.25]} rotation={[-0.18, 0.12, 0]}>
    <mesh>
      <boxGeometry args={[1.25, 0.08, 0.88]} />
      <meshStandardMaterial color="#6b5b43" roughness={0.9} />
    </mesh>
    <mesh position={[0, 0.048, 0]}>
      <boxGeometry args={[1.14, 0.012, 0.76]} />
      <meshStandardMaterial color="#b5a27c" roughness={1} />
    </mesh>
    <mesh position={[-0.08, 0.06, 0.02]} rotation={[0, -0.28, 0]}>
      <boxGeometry args={[0.78, 0.014, 0.022]} />
      <meshStandardMaterial color="#d97706" emissive="#5e2e08" />
    </mesh>
    <mesh position={[0.18, 0.066, -0.17]} rotation={[0, 0.38, 0]}>
      <boxGeometry args={[0.4, 0.014, 0.018]} />
      <meshStandardMaterial color="#424d50" />
    </mesh>
  </group>
);

const ArchiveEnvironment: React.FC = () => (
  <group>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.12, -0.6]}>
      <planeGeometry args={[30, 30]} />
      <meshStandardMaterial color="#111416" roughness={0.98} metalness={0.08} />
    </mesh>
    <mesh position={[-2.15, 0.35, -1.8]}>
      <boxGeometry args={[0.14, 2.9, 0.14]} />
      <meshStandardMaterial color="#242729" roughness={0.8} />
    </mesh>
    <mesh position={[2.05, 0.55, -2.1]}>
      <boxGeometry args={[0.12, 3.3, 0.12]} />
      <meshStandardMaterial color="#202325" roughness={0.8} />
    </mesh>
    <mesh position={[0, 1.72, -2.05]}>
      <boxGeometry args={[4.25, 0.12, 0.12]} />
      <meshStandardMaterial color="#292b2b" roughness={0.85} />
    </mesh>
  </group>
);

const StageWorld: React.FC<StageWorldProps> = ({
  environment,
  character,
  propIds,
  cameraMove,
  cameraTarget,
  frame,
  durationFrames,
  energy,
  fps,
}) => {
  if (environment !== "obsidian_archive") {
    throw new Error(`Unsupported environment "${environment}" in assets/models/catalog.json`);
  }

  return (
    <>
      <CameraRig
        move={cameraMove}
        target={cameraTarget}
        hasProps={propIds.length > 0}
        frame={frame}
        durationFrames={durationFrames}
      />
      <ambientLight intensity={1.05 + energy * 0.3} />
      <directionalLight position={[3, 5, 4]} intensity={1.5} color="#e8e4dc" />
      <pointLight
        position={[-1.3, 1.8, 2]}
        intensity={0.35 + energy * 0.5}
        distance={8}
        color="#d97706"
      />
      <ArchiveEnvironment />
      {propIds.map((id) => {
        if (id === "globe") {
          return <GlobeProp key={id} frame={frame} fps={fps} />;
        }
        if (id === "archive_map") {
          return <ArchiveMapProp key={id} />;
        }
        throw new Error(`Unsupported prop "${id}" in assets/models/catalog.json`);
      })}
      <CharacterModel {...character} />
    </>
  );
};

export const StageScene: React.FC<StageSceneProps> = ({
  stage,
  frame,
  durationFrames,
  energy,
  fps,
}) => {
  const environment = findCatalogEntry(
    modelCatalog.environments,
    stage.environment,
    "environment",
  );
  const character = findCatalogEntry(
    modelCatalog.characters,
    stage.character.id,
    "character",
  );
  const animation = findCatalogEntry(
    modelCatalog.animations,
    stage.character.animation,
    "animation",
  );
  const props = stage.props.map((id) =>
    findCatalogEntry(modelCatalog.props, id, "prop"),
  );
  const cameraMove = findCatalogEntry(
    modelCatalog.cameraMoves,
    stage.camera.move,
    "camera move",
  );
  const cameraTarget = findCatalogEntry(
    modelCatalog.cameraTargets,
    stage.camera.target,
    "camera target",
  );

  if (!character.animations.includes(animation.id)) {
    throw new Error(
      `Animation "${animation.id}" is not available for character "${character.id}"`,
    );
  }

  return (
    <ThreeCanvas
      width={WIDTH}
      height={HEIGHT}
      camera={{ fov: 34, position: [0, 1.1, 8.2] }}
      gl={{ alpha: true, antialias: true }}
      style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
    >
      <React.Suspense fallback={null}>
        <StageWorld
          environment={environment.id}
          character={{
            modelFile: character.model,
            animationFile: animation.file,
            animationClip: animation.clip,
            frame,
            fps,
          }}
          propIds={props.map((prop) => prop.id)}
          cameraMove={cameraMove.id}
          cameraTarget={cameraTarget.id}
          frame={frame}
          durationFrames={durationFrames}
          energy={energy}
          fps={fps}
        />
      </React.Suspense>
    </ThreeCanvas>
  );
};
