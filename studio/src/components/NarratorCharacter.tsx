import React from "react";
import {
  CanvasTexture,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  MeshStandardMaterial,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  SRGBColorSpace,
} from "three";
import type {
  DocumentarySceneMetadata,
  NarratorCharacter as NarratorCharacterData,
  VisualTheme,
} from "../types";

export type CountryCode = "US" | "DE" | "JP" | "GB" | "FR";

const flagTextures = new Map<CountryCode, CanvasTexture>();

export const getCountryFlagTexture = (country: CountryCode): CanvasTexture => {
  const cached = flagTextures.get(country);
  if (cached) return cached;

  const canvas = document.createElement("canvas");
  canvas.width = 384;
  canvas.height = 240;
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Could not create a canvas context for a country flag");
  }

  const width = canvas.width;
  const height = canvas.height;
  context.fillStyle = "#f8fafc";
  context.fillRect(0, 0, width, height);

  if (country === "US") {
    const stripeHeight = height / 13;
    for (let stripe = 0; stripe < 13; stripe += 1) {
      if (stripe % 2 === 0) {
        context.fillStyle = "#c83e49";
        context.fillRect(0, stripe * stripeHeight, width, stripeHeight);
      }
    }
    context.fillStyle = "#244376";
    context.fillRect(0, 0, width * 0.43, stripeHeight * 7);
    context.fillStyle = "#fff";
    for (let row = 0; row < 4; row += 1) {
      for (let column = 0; column < 5; column += 1) {
        context.beginPath();
        context.arc(
          18 + column * 25 + (row % 2) * 12,
          14 + row * 22,
          3.2,
          0,
          Math.PI * 2,
        );
        context.fill();
      }
    }
  } else if (country === "DE") {
    context.fillStyle = "#17191e";
    context.fillRect(0, 0, width, height / 3);
    context.fillStyle = "#c73d45";
    context.fillRect(0, height / 3, width, height / 3);
    context.fillStyle = "#e7b64f";
    context.fillRect(0, (height * 2) / 3, width, height / 3);
  } else if (country === "JP") {
    context.beginPath();
    context.arc(width / 2, height / 2, 58, 0, Math.PI * 2);
    context.fillStyle = "#c93d4b";
    context.fill();
  } else if (country === "FR") {
    context.fillStyle = "#244a85";
    context.fillRect(0, 0, width / 3, height);
    context.fillStyle = "#c83e49";
    context.fillRect((width * 2) / 3, 0, width / 3, height);
  } else {
    context.fillStyle = "#173873";
    context.fillRect(0, 0, width, height);
    context.lineCap = "square";
    context.strokeStyle = "#f8fafc";
    context.lineWidth = 66;
    context.beginPath();
    context.moveTo(0, 0);
    context.lineTo(width, height);
    context.moveTo(width, 0);
    context.lineTo(0, height);
    context.stroke();
    context.strokeStyle = "#c73d49";
    context.lineWidth = 26;
    context.beginPath();
    context.moveTo(0, 0);
    context.lineTo(width, height);
    context.moveTo(width, 0);
    context.lineTo(0, height);
    context.stroke();
    context.fillStyle = "#f8fafc";
    context.fillRect(width * 0.4, 0, width * 0.2, height);
    context.fillRect(0, height * 0.36, width, height * 0.28);
    context.fillStyle = "#c73d49";
    context.fillRect(width * 0.455, 0, width * 0.09, height);
    context.fillRect(0, height * 0.425, width, height * 0.15);
  }

  context.strokeStyle = "rgba(255,255,255,0.28)";
  context.lineWidth = 4;
  context.strokeRect(2, 2, width - 4, height - 4);

  const texture = new CanvasTexture(canvas);
  texture.name = `country-flag-${country}`;
  texture.flipY = true;
  texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  flagTextures.set(country, texture);
  return texture;
};

interface AnimatedNarratorModelProps {
  character: NarratorCharacterData;
  visualCharacter?: VisualTheme["character"];
  metadata: DocumentarySceneMetadata;
  country?: CountryCode;
  showcase?: boolean;
  frame: number;
  sceneFrame: number;
  sceneIndex: number;
  sceneCount: number;
  energy: number;
  fps: number;
}

interface OutfitPalette {
  jacket: string;
  shirt: string;
  tie: string;
}

const OUTFITS: Record<NarratorCharacterData["outfit"], OutfitPalette> = {
  finance_suit: { jacket: "#1d3151", shirt: "#f7f5ec", tie: "#43c8ea" },
  tech_turtleneck: { jacket: "#164653", shirt: "#164653", tie: "#68e5ed" },
  history_coat: { jacket: "#3b4b68", shirt: "#e7dcc8", tie: "#e7ad55" },
  editorial_casual: { jacket: "#285575", shirt: "#f7f5ec", tie: "#62d8c5" },
};

const VISUAL_PRESETS: Record<
  VisualTheme["character"]["preset"],
  OutfitPalette
> = {
  executive: { jacket: "#172d4a", shirt: "#f7f5ec", tie: "#d3a94a" },
  engineer: { jacket: "#263c4b", shirt: "#dce8ee", tie: "#47c9df" },
  historian: { jacket: "#514535", shirt: "#e8dcc5", tie: "#d0a04c" },
  scientist: { jacket: "#23505b", shirt: "#edf5f4", tie: "#62dbe8" },
  diplomat: { jacket: "#1d3151", shirt: "#f7f5ec", tie: "#bd9a56" },
};

const polygon = (points: [number, number][]): Shape => {
  const shape = new Shape();
  points.forEach(([x, y], index) => {
    if (index === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  });
  shape.closePath();
  return shape;
};

const blazerShape = polygon([
  [-0.31, 0],
  [-0.47, 0.22],
  [-0.39, 0.98],
  [-0.28, 1.18],
  [0.28, 1.18],
  [0.39, 0.98],
  [0.47, 0.22],
  [0.31, 0],
]);
const shirtShape = polygon([
  [-0.11, 1.14],
  [0, 1.01],
  [0.11, 1.14],
  [0.1, 0.32],
  [0, 0.2],
  [-0.1, 0.32],
]);
const leftLapelShape = polygon([
  [-0.28, 1.14],
  [-0.04, 1.02],
  [-0.14, 0.78],
]);
const rightLapelShape = polygon([
  [0.28, 1.14],
  [0.04, 1.02],
  [0.14, 0.78],
]);
const tieShape = polygon([
  [0, 1.03],
  [0.07, 0.88],
  [0, 0.24],
  [-0.07, 0.88],
]);

const blazerGeometry = new ExtrudeGeometry(blazerShape, {
  depth: 0.3,
  bevelEnabled: true,
  bevelSegments: 2,
  steps: 1,
  bevelSize: 0.025,
  bevelThickness: 0.025,
});
blazerGeometry.translate(0, 0, -0.15);
const shirtGeometry = new ShapeGeometry(shirtShape);
const leftLapelGeometry = new ShapeGeometry(leftLapelShape);
const rightLapelGeometry = new ShapeGeometry(rightLapelShape);
const tieGeometry = new ShapeGeometry(tieShape);

const easeOut = (value: number): number => {
  const progress = Math.min(1, Math.max(0, value));
  return 1 - (1 - progress) ** 3;
};

export const getNarratorStageMark = (
  sceneIndex: number,
  metadata: DocumentarySceneMetadata,
  showcase: boolean,
): number => {
  if (showcase) return sceneIndex % 2 === 0 ? -1.15 : -1.1;
  if (
    metadata.sceneType === "stat" ||
    metadata.sceneType === "route" ||
    metadata.sceneType === "timeline"
  ) {
    return sceneIndex % 2 === 0 ? -1.14 : -1.08;
  }
  return [-1.15, -1.08, -1.02][sceneIndex % 3];
};

export const getNarratorStagePosition = (
  sceneIndex: number,
  sceneFrame: number,
  fps: number,
  metadata: DocumentarySceneMetadata,
  showcase: boolean,
): number => {
  const targetX = getNarratorStageMark(sceneIndex, metadata, showcase);
  const previousX =
    sceneIndex === 0
      ? -1.3
      : getNarratorStageMark(sceneIndex - 1, metadata, showcase);
  const travelFrames = Math.max(1, Math.round(fps * 0.82));
  const travel = easeOut(sceneFrame / travelFrames);
  return previousX + (targetX - previousX) * travel;
};

const HandheldPropModel: React.FC<{
  prop: NonNullable<VisualTheme["character"]["handheld_prop"]>;
  accent: string;
}> = ({ prop, accent }) => {
  if (prop === "none") return null;

  if (prop === "briefcase") {
    return (
      <group position={[0.06, -0.61, 0.06]}>
        <mesh>
          <boxGeometry args={[0.42, 0.28, 0.1]} />
          <meshStandardMaterial color="#27364a" metalness={0.42} roughness={0.36} />
        </mesh>
        <mesh position={[0, 0.17, 0]}>
          <torusGeometry args={[0.09, 0.018, 6, 16, Math.PI]} />
          <meshStandardMaterial color={accent} metalness={0.66} roughness={0.28} />
        </mesh>
        <mesh position={[0, 0, 0.055]}>
          <boxGeometry args={[0.1, 0.06, 0.012]} />
          <meshStandardMaterial color={accent} metalness={0.7} roughness={0.24} />
        </mesh>
      </group>
    );
  }

  if (prop === "tablet") {
    return (
      <group position={[0.04, -0.56, 0.07]} rotation={[0.12, -0.12, -0.08]}>
        <mesh>
          <boxGeometry args={[0.3, 0.42, 0.045]} />
          <meshStandardMaterial color="#172334" metalness={0.72} roughness={0.24} />
        </mesh>
        <mesh position={[0, 0, 0.026]}>
          <planeGeometry args={[0.26, 0.37]} />
          <meshBasicMaterial color={accent} toneMapped={false} />
        </mesh>
      </group>
    );
  }

  if (prop === "document") {
    return (
      <group position={[0.04, -0.58, 0.07]} rotation={[0.04, -0.12, -0.12]}>
        <mesh>
          <boxGeometry args={[0.3, 0.43, 0.025]} />
          <meshStandardMaterial color="#eee4ce" roughness={0.78} />
        </mesh>
        {[0.1, 0.02, -0.06].map((y) => (
          <mesh key={y} position={[0, y, 0.014]}>
            <boxGeometry args={[0.21, 0.012, 0.005]} />
            <meshBasicMaterial color={accent} />
          </mesh>
        ))}
      </group>
    );
  }

  return (
    <group position={[0.04, -0.59, 0.08]} rotation={[0.08, 0, -0.08]}>
      <mesh position={[0, 0.04, 0]}>
        <cylinderGeometry args={[0.025, 0.025, 0.27, 10]} />
        <meshStandardMaterial color="#26384a" metalness={0.5} roughness={0.3} />
      </mesh>
      <mesh position={[0, 0.2, 0]}>
        <sphereGeometry args={[0.09, 12, 10]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.35} />
      </mesh>
    </group>
  );
};

const Arm: React.FC<{
  side: -1 | 1;
  shoulderRotation: number;
  elbowRotation: number;
  skinColor: string;
  jacketColor: string;
  cuffColor: string;
  handheldProp?: VisualTheme["character"]["handheld_prop"];
  accentColor: string;
}> = ({
  side,
  shoulderRotation,
  elbowRotation,
  skinColor,
  jacketColor,
  cuffColor,
  handheldProp = "none",
  accentColor,
}) => (
  <group
    position={[side * 0.41, 2.0, 0]}
    rotation={[0, 0, shoulderRotation]}
  >
    <mesh position={[side * 0.08, -0.28, 0]}>
      <capsuleGeometry args={[0.14, 0.48, 4, 10]} />
      <meshStandardMaterial color={jacketColor} roughness={0.68} />
    </mesh>
    <group
      position={[side * 0.16, -0.53, 0]}
      rotation={[0, 0, elbowRotation]}
    >
      <mesh position={[side * 0.02, -0.22, 0]}>
        <capsuleGeometry args={[0.12, 0.4, 4, 10]} />
        <meshStandardMaterial color={jacketColor} roughness={0.68} />
      </mesh>
      <mesh position={[side * 0.025, -0.49, 0.01]}>
        <sphereGeometry args={[0.13, 12, 10]} />
        <meshStandardMaterial color={skinColor} roughness={0.8} />
      </mesh>
      {side === 1 && (
        <HandheldPropModel prop={handheldProp} accent={accentColor} />
      )}
      <mesh position={[side * 0.02, -0.12, 0.015]}>
        <cylinderGeometry args={[0.125, 0.125, 0.07, 10]} />
        <meshStandardMaterial color={cuffColor} roughness={0.72} />
      </mesh>
    </group>
  </group>
);

const Leg: React.FC<{
  side: -1 | 1;
  swing: number;
  jacketColor: string;
}> = ({ side, swing, jacketColor }) => (
  <group
    position={[side * 0.22, 0.96, 0]}
    rotation={[swing, 0, 0]}
  >
    <mesh position={[0, -0.4, 0]}>
      <capsuleGeometry args={[0.155, 0.48, 4, 10]} />
      <meshStandardMaterial color={jacketColor} roughness={0.7} />
    </mesh>
    <mesh position={[0, -0.78, 0.12]}>
      <boxGeometry args={[0.32, 0.17, 0.49]} />
      <meshStandardMaterial color="#111b2b" roughness={0.5} metalness={0.08} />
    </mesh>
  </group>
);

export const AnimatedNarratorModel: React.FC<AnimatedNarratorModelProps> = ({
  character,
  visualCharacter,
  metadata,
  country,
  showcase = false,
  frame,
  sceneFrame,
  sceneIndex,
  sceneCount,
  energy,
  fps,
}) => {
  const outfit = visualCharacter
    ? {
        ...VISUAL_PRESETS[visualCharacter.preset],
        tie: visualCharacter.tie_or_accent_hex,
      }
    : OUTFITS[character.outfit];
  const isIntro = sceneIndex === 0;
  const isFinale = sceneIndex === sceneCount - 1;
  const wave = isIntro
    ? easeOut(sceneFrame / Math.max(1, fps * 0.35)) *
      (1 - easeOut((sceneFrame - fps * 1.35) / Math.max(1, fps * 0.3)))
    : 0;
  const presenting =
    metadata.sceneType === "stat" ||
    metadata.sceneType === "route" ||
    metadata.sceneType === "timeline" ||
    showcase;
  const finale = isFinale ? easeOut(sceneFrame / 30) : 0;
  const time = frame / fps;
  const localTime = sceneFrame / fps;
  const stageX = getNarratorStagePosition(
    sceneIndex,
    sceneFrame,
    fps,
    metadata,
    showcase,
  );
  const targetX = showcase ? 1.35 : presenting ? 1.2 : 1.05;
  const targetYaw = Math.atan2(targetX - stageX, 1.2);
  const glance = 0.5 - Math.cos((localTime * Math.PI) / 2.2) * 0.5;
  const introTurn = isIntro
    ? Math.sin(Math.min(1, localTime / 1.15) * Math.PI) * 0.38
    : 0;
  const bodyYaw = targetYaw * (0.18 + glance * 0.82) + introTurn;
  const beat = Math.max(
    0,
    Math.sin(localTime * Math.PI * 1.25 + sceneIndex * 0.9),
  ) ** 6;
  const bob = Math.sin(time * Math.PI * 0.56) * 0.016 + energy * 0.02;
  const sway = Math.sin(localTime * Math.PI * 0.72 + sceneIndex) * 0.035;
  const movementDuration = Math.max(1, fps * 0.82);
  const walking = 1 - easeOut(sceneFrame / movementDuration);
  const depth = 0.1 - finale * 0.45;
  const rightShoulder =
    wave * (0.95 + Math.sin(localTime * Math.PI * 7) * 0.12) +
    (0.16 + beat * 0.3) +
    finale * 0.42 +
    sway;
  const leftShoulder =
    -(presenting ? 0.36 : 0.2) -
    beat * (presenting ? 0.56 : 0.3) -
    (character.pose === "analytical" ? 0.12 : 0) +
    (character.pose === "explaining" ? Math.sin(localTime * Math.PI * 1.1) * 0.13 : 0) +
    sway;
  const rightElbow = -wave * 0.55 - beat * 0.18 - finale * 0.2;
  const leftElbow = (presenting ? 0.18 : 0.08) + beat * 0.28;
  const step = Math.sin(localTime * Math.PI * 3.2);
  const leftLeg = step * 0.34 * walking + Math.sin(localTime * Math.PI * 0.7) * 0.025;
  const rightLeg = -step * 0.34 * walking - Math.sin(localTime * Math.PI * 0.7) * 0.025;
  const characterScale = 0.407 + finale * 0.0275;

  return (
    <group
      position={[stageX + Math.sin(localTime * 1.1) * 0.018, -1.28 + bob, depth]}
      rotation={[0, bodyYaw, sway * 0.28]}
      scale={characterScale}
    >
      <Leg side={-1} swing={leftLeg} jacketColor={outfit.jacket} />
      <Leg side={1} swing={rightLeg} jacketColor={outfit.jacket} />

      <mesh position={[0, 2.07, 0]}>
        <cylinderGeometry args={[0.14, 0.16, 0.3, 12]} />
        <meshStandardMaterial color="#d79672" roughness={0.82} />
      </mesh>

      <group position={[0, 0.94, 0]}>
        <mesh geometry={blazerGeometry} castShadow receiveShadow>
          <meshStandardMaterial
            color={outfit.jacket}
            roughness={0.68}
            metalness={0.04}
          />
        </mesh>
        <mesh geometry={shirtGeometry} position={[0, 0, 0.163]}>
          <meshStandardMaterial color={outfit.shirt} roughness={0.72} />
        </mesh>
        <mesh geometry={leftLapelGeometry} position={[0, 0, 0.17]}>
          <meshStandardMaterial color={outfit.jacket} roughness={0.64} />
        </mesh>
        <mesh geometry={rightLapelGeometry} position={[0, 0, 0.17]}>
          <meshStandardMaterial color={outfit.jacket} roughness={0.64} />
        </mesh>
        {character.outfit !== "tech_turtleneck" && (
          <mesh geometry={tieGeometry} position={[0, 0, 0.18]}>
            <meshStandardMaterial
              color={outfit.tie}
              emissive={outfit.tie}
              emissiveIntensity={0.08 + energy * 0.18}
              roughness={0.48}
            />
          </mesh>
        )}
        {country && (
          <mesh position={[-0.27, 0.94, 0.185]}>
            <planeGeometry args={[0.14, 0.09]} />
            <meshBasicMaterial
              map={getCountryFlagTexture(country)}
              side={DoubleSide}
              toneMapped={false}
            />
          </mesh>
        )}
        {visualCharacter && (
          <mesh position={[0.27, 0.94, 0.19]}>
            <icosahedronGeometry args={[0.052, 1]} />
            <meshStandardMaterial
              color={visualCharacter.tie_or_accent_hex}
              emissive={visualCharacter.tie_or_accent_hex}
              emissiveIntensity={0.2 + energy * 0.16}
              metalness={0.6}
              roughness={0.26}
            />
          </mesh>
        )}
      </group>

      <Arm
        side={-1}
        shoulderRotation={leftShoulder}
        elbowRotation={leftElbow}
        skinColor="#d79672"
        jacketColor={outfit.jacket}
        cuffColor={outfit.shirt}
        accentColor={outfit.tie}
      />
      <Arm
        side={1}
        shoulderRotation={rightShoulder}
        elbowRotation={rightElbow}
        skinColor="#d79672"
        jacketColor={outfit.jacket}
        cuffColor={outfit.shirt}
        accentColor={outfit.tie}
        handheldProp={visualCharacter?.handheld_prop}
      />

      <group
        position={[0, 2.45, 0]}
        rotation={[
          Math.sin(localTime * Math.PI * 1.7 + sceneIndex) * 0.035 + beat * 0.09,
          -bodyYaw * 0.24 + Math.sin(localTime * Math.PI * 0.42) * 0.08,
          Math.sin(localTime * Math.PI * 0.52) * 0.025,
        ]}
      >
        <mesh scale={[0.42, 0.49, 0.36]}>
          <sphereGeometry args={[1, 20, 16]} />
          <meshStandardMaterial color="#d99a76" roughness={0.82} />
        </mesh>
        <mesh position={[-0.405, -0.01, 0]}>
          <sphereGeometry args={[0.105, 12, 10]} />
          <meshStandardMaterial color="#c98264" roughness={0.82} />
        </mesh>
        <mesh position={[0.405, -0.01, 0]}>
          <sphereGeometry args={[0.105, 12, 10]} />
          <meshStandardMaterial color="#c98264" roughness={0.82} />
        </mesh>
        <mesh scale={[0.84, 1, 0.7]}>
          <sphereGeometry args={[0.52, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.32]} />
          <meshStandardMaterial color="#172438" roughness={0.78} />
        </mesh>

        {[-1, 1].map((side) => (
          <React.Fragment key={side}>
            <mesh position={[side * 0.145, 0.12, 0.322]}>
              <sphereGeometry args={[0.068, 14, 10]} />
              <meshStandardMaterial color="#fffdf7" roughness={0.34} />
            </mesh>
            <mesh position={[side * 0.145, 0.12, 0.379]}>
              <sphereGeometry args={[0.034, 12, 8]} />
              <meshStandardMaterial color="#172438" roughness={0.32} />
            </mesh>
            <mesh
              position={[side * 0.145, 0.215, 0.326]}
              rotation={[0, 0, side * -0.08]}
            >
              <boxGeometry args={[0.14, 0.035, 0.045]} />
              <meshStandardMaterial color="#172438" roughness={0.78} />
            </mesh>
          </React.Fragment>
        ))}
        <mesh position={[0, -0.005, 0.36]}>
          <sphereGeometry args={[0.057, 10, 8]} />
          <meshStandardMaterial color="#c98264" roughness={0.76} />
        </mesh>
        <mesh position={[0, -0.12, 0.342]} rotation={[0, 0, Math.PI / 2]}>
          <capsuleGeometry args={[0.014, 0.1, 3, 8]} />
          <meshStandardMaterial color="#713f3b" roughness={0.8} />
        </mesh>
        {visualCharacter?.preset === "scientist" &&
          [-1, 1].map((side) => (
            <mesh
              key={side}
              position={[side * 0.145, 0.12, 0.411]}
              rotation={[0, 0, 0]}
            >
              <torusGeometry args={[0.073, 0.009, 6, 20]} />
              <meshStandardMaterial
                color={visualCharacter.tie_or_accent_hex}
                metalness={0.68}
                roughness={0.22}
              />
            </mesh>
          ))}
      </group>
    </group>
  );
};
