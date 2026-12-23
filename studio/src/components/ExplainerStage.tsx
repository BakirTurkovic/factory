import React, { useLayoutEffect, useMemo } from "react";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import {
  Color,
  GridHelper,
} from "three";
import type { DocumentarySceneMetadata, NarratorCharacter } from "../types";
import { HEIGHT, WIDTH } from "../constants";
import { AnimatedNarratorModel } from "./NarratorCharacter";
import type { SceneTheme } from "./sceneTheme";

interface ExplainerStageProps {
  character: NarratorCharacter;
  metadata: DocumentarySceneMetadata;
  frame: number;
  sceneFrame: number;
  sceneIndex: number;
  sceneCount: number;
  durationFrames: number;
  energy: number;
  fps: number;
  theme: SceneTheme;
}

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

const easeOut = (value: number): number => {
  const t = clamp01(value);
  return 1 - (1 - t) ** 3;
};

const CameraRig: React.FC<{
  frame: number;
  sceneFrame: number;
  sceneIndex: number;
  sceneCount: number;
  durationFrames: number;
}> = ({ frame, sceneFrame, sceneIndex, sceneCount, durationFrames }) => {
  const camera = useThree((state) => state.camera);
  const progress = clamp01(sceneFrame / Math.max(1, durationFrames));
  const orbit = sceneIndex % 4;
  const angle = orbit * (Math.PI / 3) + Math.sin(frame / 74) * 0.09;
  const finalePush = sceneIndex === sceneCount - 1 ? easeOut(progress) * 0.9 : 0;
  const cameraX = Math.sin(angle) * 0.62 + (progress - 0.5) * 0.2;
  const cameraY = 1.05 + Math.cos(frame / 106) * 0.08;
  const cameraZ = 8.6 - Math.sin(progress * Math.PI) * 0.42 - finalePush;

  useLayoutEffect(() => {
    camera.position.set(cameraX, cameraY, cameraZ);
    camera.lookAt(-0.12, -0.15, 0);
  }, [camera, cameraX, cameraY, cameraZ]);

  return null;
};

const StageFloor: React.FC<{ theme: SceneTheme; energy: number }> = ({
  theme,
  energy,
}) => {
  const grid = useMemo(() => {
    const helper = new GridHelper(22, 44, new Color(theme.grid), new Color(theme.grid));
    helper.material.transparent = true;
    helper.material.opacity = 0.2;
    return helper;
  }, [theme.grid]);

  return (
    <>
      <mesh position={[0, -1.38, -1.2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[32, 32]} />
        <meshStandardMaterial
          color={theme.floor}
          roughness={0.42}
          metalness={0.42}
          emissive={theme.glow}
          emissiveIntensity={0.08 + energy * 0.07}
        />
      </mesh>
      <primitive object={grid} position={[0, -1.34, -1.2]} />
      <mesh position={[0.78, -1.31, 0.06]} rotation={[-Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.6, 0.68, 0.09, 48]} />
        <meshStandardMaterial
          color="#1a2944"
          roughness={0.38}
          metalness={0.58}
          emissive={theme.accent}
          emissiveIntensity={0.08 + energy * 0.1}
        />
      </mesh>
      <mesh position={[0.78, -1.235, 0.06]} rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.52, 0.014, 6, 48]} />
        <meshStandardMaterial
          color={theme.accent}
          emissive={theme.accent}
          emissiveIntensity={0.9 + energy * 0.8}
          metalness={0.62}
          roughness={0.28}
        />
      </mesh>
    </>
  );
};

const AnimatedBars: React.FC<{
  frame: number;
  sceneIndex: number;
  theme: SceneTheme;
  metadata: DocumentarySceneMetadata;
}> = ({ frame, sceneIndex, theme, metadata }) => {
  const reveal = easeOut(frame / 26);
  const heights = [0.62, 1.02, 0.78, 1.42, 1.08].map(
    (height, index) => height * (0.78 + ((sceneIndex + index) % 4) * 0.12),
  );
  const x = [-1.34, -1.02, -0.7, -0.38, -0.06];

  return (
    <group position={[0, -0.82, -0.22]} rotation={[0.05, 0.12, -0.04]}>
      <mesh position={[-0.7, 0, 0]}>
        <boxGeometry args={[1.8, 0.045, 0.28]} />
        <meshStandardMaterial
          color="#9ab4d6"
          emissive={theme.secondary}
          emissiveIntensity={0.18}
          metalness={0.76}
          roughness={0.34}
        />
      </mesh>
      {heights.map((height, index) => {
        const shownHeight = height * reveal;
        const color = index === 3 ? theme.accent : theme.secondary;
        return (
          <group key={index} position={[x[index], shownHeight / 2, 0]}>
            <mesh scale={[1, reveal, 1]}>
              <boxGeometry args={[0.19, height, 0.2]} />
              <meshStandardMaterial
                color={color}
                emissive={color}
                emissiveIntensity={0.34 + (index === 3 ? 0.24 : 0)}
                metalness={0.48}
                roughness={0.3}
              />
            </mesh>
            <mesh position={[0, shownHeight / 2 + 0.035, 0]}>
              <sphereGeometry args={[0.055, 12, 8]} />
              <meshStandardMaterial
                color="#f4fbff"
                emissive={color}
                emissiveIntensity={0.95}
              />
            </mesh>
          </group>
        );
      })}
      <mesh position={[-0.7, 0.05, 0.2]}>
        <boxGeometry args={[1.85, 0.012, 0.012]} />
        <meshStandardMaterial
          color={theme.accent}
          emissive={theme.accent}
          emissiveIntensity={0.72}
        />
      </mesh>
      {metadata.metric && (
        <mesh position={[-0.7, 1.32, 0]}>
          <sphereGeometry args={[0.12, 12, 8]} />
          <meshStandardMaterial
            color={theme.accent}
            emissive={theme.accent}
            emissiveIntensity={1.2}
            transparent
            opacity={0.76}
          />
        </mesh>
      )}
    </group>
  );
};

const RotatingGlobe: React.FC<{ frame: number; theme: SceneTheme }> = ({
  frame,
  theme,
}) => (
  <group position={[-0.85, 0.06, -0.62]} rotation={[0.12, frame * 0.012, -0.08]}>
    <mesh>
      <icosahedronGeometry args={[0.68, 2]} />
      <meshStandardMaterial
        color="#285d91"
        emissive={theme.glow}
        emissiveIntensity={0.34}
        roughness={0.32}
        metalness={0.42}
        transparent
        opacity={0.9}
      />
    </mesh>
    <mesh rotation={[0.2, 0, 0.18]}>
      <icosahedronGeometry args={[0.694, 2]} />
      <meshStandardMaterial
        color={theme.accent}
        wireframe
        transparent
        opacity={0.38}
        emissive={theme.accent}
        emissiveIntensity={0.32}
      />
    </mesh>
    <mesh rotation={[Math.PI / 2, 0, 0.2]}>
      <torusGeometry args={[0.85, 0.018, 6, 64]} />
      <meshStandardMaterial
        color={theme.accent}
        emissive={theme.accent}
        emissiveIntensity={0.88}
        metalness={0.6}
      />
    </mesh>
    <mesh rotation={[0.25, 0.25, Math.PI / 2]}>
      <torusGeometry args={[0.98, 0.009, 5, 64]} />
      <meshStandardMaterial color={theme.secondary} emissive={theme.secondary} emissiveIntensity={0.58} />
    </mesh>
    {[-0.55, -0.08, 0.42].map((x, index) => (
      <mesh key={x} position={[x, 0.45 - index * 0.22, 0.42]}>
        <sphereGeometry args={[0.055, 12, 8]} />
        <meshStandardMaterial
          color="#f5fbff"
          emissive={theme.accent}
          emissiveIntensity={1.1}
        />
      </mesh>
    ))}
  </group>
);

const CoinStack: React.FC<{ frame: number; theme: SceneTheme }> = ({
  frame,
  theme,
}) => (
  <group position={[-0.88, -0.42, -0.38]} rotation={[0.08, frame * 0.006, -0.12]} scale={0.78}>
    {[0, 1, 2].map((index) => (
      <group key={index} position={[index === 1 ? 0.42 : 0, index * 0.13, index === 2 ? -0.26 : 0]}>
        <mesh rotation={[Math.PI / 2, 0.12, 0]}>
          <cylinderGeometry args={[0.29, 0.29, 0.075, 32]} />
          <meshStandardMaterial
            color={index === 1 ? "#b9772a" : "#dfaa55"}
            emissive={theme.accent}
            emissiveIntensity={0.24}
            metalness={0.82}
            roughness={0.22}
          />
        </mesh>
        <mesh position={[0, 0.045, 0]}>
          <torusGeometry args={[0.21, 0.014, 6, 32]} />
          <meshStandardMaterial
            color={theme.secondary}
            emissive={theme.secondary}
            emissiveIntensity={0.55}
            metalness={0.8}
          />
        </mesh>
      </group>
    ))}
  </group>
);

const AtomModel: React.FC<{ frame: number; theme: SceneTheme }> = ({
  frame,
  theme,
}) => (
  <group position={[-0.82, 0.04, -0.35]} rotation={[0.18, frame * 0.009, -0.12]}>
    <mesh>
      <icosahedronGeometry args={[0.24, 2]} />
      <meshStandardMaterial
        color={theme.secondary}
        emissive={theme.secondary}
        emissiveIntensity={0.62}
        metalness={0.32}
        roughness={0.25}
      />
    </mesh>
    {[0, Math.PI / 3, (Math.PI * 2) / 3].map((rotation, index) => (
      <group key={index} rotation={[rotation, rotation * 0.65, 0]}>
        <mesh>
          <torusGeometry args={[0.72, 0.016, 6, 48]} />
          <meshStandardMaterial
            color={index === 1 ? theme.secondary : theme.accent}
            emissive={index === 1 ? theme.secondary : theme.accent}
            emissiveIntensity={0.74}
            metalness={0.62}
          />
        </mesh>
        <mesh position={[Math.cos(frame * 0.025 + index) * 0.72, Math.sin(frame * 0.025 + index) * 0.72, 0]}>
          <sphereGeometry args={[0.09, 12, 8]} />
          <meshStandardMaterial
            color="#f6fbff"
            emissive={theme.accent}
            emissiveIntensity={1.2}
          />
        </mesh>
      </group>
    ))}
  </group>
);

const FloatingBlocks: React.FC<{ frame: number; theme: SceneTheme }> = ({
  frame,
  theme,
}) => {
  const blocks = [
    { position: [-1.05, 0.28, -0.5] as [number, number, number], rotation: [0.2, 0.15, -0.3] as [number, number, number], size: [0.74, 0.5, 0.13] as [number, number, number] },
    { position: [-0.46, -0.16, -0.72] as [number, number, number], rotation: [-0.1, 0.4, 0.2] as [number, number, number], size: [0.56, 0.68, 0.15] as [number, number, number] },
    { position: [-1.24, -0.46, -0.35] as [number, number, number], rotation: [0.3, -0.2, 0.1] as [number, number, number], size: [0.48, 0.34, 0.18] as [number, number, number] },
  ];

  return (
    <group>
      {blocks.map((block, index) => (
        <mesh
          key={index}
          position={[
            block.position[0],
            block.position[1] + Math.sin(frame / 24 + index) * 0.08,
            block.position[2],
          ]}
          rotation={[
            block.rotation[0],
            block.rotation[1] + frame * 0.004,
            block.rotation[2],
          ]}
        >
          <boxGeometry args={block.size} />
          <meshStandardMaterial
            color={index === 1 ? theme.secondary : "#1d3153"}
            emissive={index === 1 ? theme.secondary : theme.glow}
            emissiveIntensity={index === 1 ? 0.4 : 0.24}
            metalness={0.66}
            roughness={0.3}
          />
        </mesh>
      ))}
    </group>
  );
};

const TimelineNodes: React.FC<{ frame: number; theme: SceneTheme }> = ({
  frame,
  theme,
}) => {
  const nodes = [-1.34, -0.94, -0.54, -0.14];
  const reveal = easeOut(frame / 20);
  return (
    <group position={[0, -0.14, -0.55]} rotation={[0.08, -0.14, 0.1]}>
      <mesh position={[-0.74, 0, 0]}>
        <boxGeometry args={[1.42, 0.018, 0.018]} />
        <meshStandardMaterial
          color={theme.accent}
          emissive={theme.accent}
          emissiveIntensity={0.85}
        />
      </mesh>
      {nodes.map((x, index) => (
        <mesh
          key={index}
          position={[x, Math.sin(index * 0.9) * 0.22, 0.02]}
          scale={reveal * (1 + Math.sin(frame / 8 + index) * 0.08)}
        >
          <icosahedronGeometry args={[0.09, 1]} />
          <meshStandardMaterial
            color={index === nodes.length - 1 ? theme.secondary : theme.accent}
            emissive={theme.accent}
            emissiveIntensity={0.9}
            metalness={0.62}
          />
        </mesh>
      ))}
    </group>
  );
};

const BackgroundPrimitives: React.FC<{
  frame: number;
  theme: SceneTheme;
}> = ({ frame, theme }) => {
  const accents = [theme.secondary, theme.accent, "#90a8ff"];
  return (
    <group>
      {Array.from({ length: 8 }, (_, index) => {
        const angle = index * 2.4 + frame * 0.002;
        return (
          <mesh
            key={index}
            position={[
              Math.sin(angle) * (1.7 + (index % 2) * 0.3),
              -0.2 + Math.cos(angle * 1.6) * 1.5,
              -2.6 - (index % 3) * 0.65,
            ]}
            rotation={[angle * 0.4, angle, angle * 0.3]}
            scale={0.035 + (index % 3) * 0.02}
          >
            <icosahedronGeometry args={[1, 0]} />
            <meshStandardMaterial
              color={accents[index % accents.length]}
              emissive={accents[index % accents.length]}
              emissiveIntensity={0.8}
              metalness={0.8}
              roughness={0.24}
            />
          </mesh>
        );
      })}
    </group>
  );
};

const SceneObjects: React.FC<{
  frame: number;
  sceneIndex: number;
  metadata: DocumentarySceneMetadata;
  theme: SceneTheme;
}> = ({ frame, sceneIndex, metadata, theme }) => {
  if (metadata.sceneType === "stat") {
    return <AnimatedBars frame={frame} sceneIndex={sceneIndex} theme={theme} metadata={metadata} />;
  }
  if (metadata.sceneType === "timeline") {
    return <TimelineNodes frame={frame} theme={theme} />;
  }
  if (metadata.sceneType === "route" || theme.kind === "geopolitics") {
    return <RotatingGlobe frame={frame} theme={theme} />;
  }
  if (theme.kind === "science") {
    return <AtomModel frame={frame} theme={theme} />;
  }
  if (theme.kind === "finance") {
    return (
      <>
        <CoinStack frame={frame} theme={theme} />
        <AnimatedBars frame={frame} sceneIndex={sceneIndex} theme={theme} metadata={metadata} />
      </>
    );
  }
  if (theme.kind === "business") {
    return (
      <>
        <FloatingBlocks frame={frame} theme={theme} />
        <AnimatedBars frame={frame} sceneIndex={sceneIndex} theme={theme} metadata={metadata} />
      </>
    );
  }
  return <FloatingBlocks frame={frame} theme={theme} />;
};

const StageLighting: React.FC<{ theme: SceneTheme; energy: number }> = ({
  theme,
  energy,
}) => (
  <>
    <ambientLight intensity={0.72} color="#cddaff" />
    <directionalLight
      position={[-3, 5, 5]}
      intensity={2.2}
      color="#eaf7ff"
    />
    <pointLight
      position={[3, 1.4, 3]}
      intensity={1.05 + energy * 0.65}
      distance={8}
      color={theme.secondary}
    />
    <pointLight
      position={[-1.4, 3.2, -3.4]}
      intensity={1.35 + energy * 0.6}
      distance={9}
      color={theme.accent}
    />
    <spotLight
      position={[0, 6, 3]}
      angle={0.72}
      penumbra={0.8}
      intensity={1.6}
      color="#f6fbff"
    />
  </>
);

export const ExplainerStage: React.FC<ExplainerStageProps> = (props) => {
  const {
    character,
    metadata,
    frame,
    sceneFrame,
    sceneIndex,
    sceneCount,
    durationFrames,
    energy,
    fps,
    theme,
  } = props;

  return (
    <ThreeCanvas
      width={WIDTH}
      height={HEIGHT}
      camera={{ fov: 34, position: [0, 1.05, 8.6] }}
      gl={{ alpha: true, antialias: true }}
      style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
    >
      <React.Suspense fallback={null}>
        <fog attach="fog" args={[theme.background, 6, 18]} />
        <CameraRig
          frame={frame}
          sceneFrame={sceneFrame}
          sceneIndex={sceneIndex}
          sceneCount={sceneCount}
          durationFrames={durationFrames}
        />
        <StageLighting theme={theme} energy={energy} />
        <StageFloor theme={theme} energy={energy} />
        <BackgroundPrimitives frame={frame} theme={theme} />
        <SceneObjects
          frame={sceneFrame}
          sceneIndex={sceneIndex}
          metadata={metadata}
          theme={theme}
        />
        <AnimatedNarratorModel
          character={character}
          metadata={metadata}
          frame={frame}
          sceneFrame={sceneFrame}
          sceneIndex={sceneIndex}
          sceneCount={sceneCount}
          energy={energy}
          fps={fps}
        />
      </React.Suspense>
    </ThreeCanvas>
  );
};
