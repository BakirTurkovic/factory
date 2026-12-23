import React, { useEffect, useLayoutEffect, useMemo } from "react";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import {
  CanvasTexture,
  Color,
  DoubleSide,
  GridHelper,
  PlaneGeometry,
  SRGBColorSpace,
} from "three";
import type {
  DocumentarySceneMetadata,
  HeroProp,
  NarratorCharacter,
  VisualTheme,
} from "../types";
import { HEIGHT, WIDTH } from "../constants";
import {
  AnimatedNarratorModel,
  getCountryFlagTexture,
  getNarratorStagePosition,
  type CountryCode,
} from "./NarratorCharacter";
import type { SceneTheme } from "./sceneTheme";

interface ExplainerStageProps {
  character: NarratorCharacter;
  visualCharacter?: VisualTheme["character"];
  metadata: DocumentarySceneMetadata;
  frame: number;
  sceneFrame: number;
  sceneIndex: number;
  sceneCount: number;
  durationFrames: number;
  energy: number;
  fps: number;
  theme: SceneTheme;
  cueText: string;
}

type CurrencyCode = "USD" | "DM" | "JPY" | "EUR" | "GBP";
interface SceneCues {
  countries: CountryCode[];
  currencies: CurrencyCode[];
}

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

const easeOut = (value: number): number => {
  const t = clamp01(value);
  return 1 - (1 - t) ** 3;
};

const COUNTRY_PATTERNS: [CountryCode, RegExp][] = [
  ["US", /\b(?:united states|u\.?s\.?a?\.?|american|usa)\b|\$/i],
  ["DE", /\b(?:germany|german|deutsche mark|dm)\b/i],
  ["JP", /\b(?:japan|japanese|yen|jpy)\b|¥/i],
  ["GB", /\b(?:united kingdom|britain|british|england|sterling|gbp|pounds?)\b|£/i],
  ["FR", /\b(?:france|french)\b/i],
];
const G5_COUNTRIES: CountryCode[] = ["US", "DE", "JP", "GB", "FR"];

const CURRENCY_PATTERNS: [CurrencyCode, RegExp][] = [
  ["USD", /\b(?:usd|u\.?s\.?\s*dollars?|dollars?)\b|\$/i],
  ["DM", /\b(?:deutsche mark|german mark|dm|mark)\b/i],
  ["JPY", /\b(?:japanese yen|yen|jpy)\b|¥/i],
  ["EUR", /\b(?:euro|euros|eur)\b|€/i],
  ["GBP", /\b(?:british pound|pound sterling|sterling|gbp|pounds?)\b|£/i],
];

const parseSceneCues = (text: string): SceneCues => {
  const countries = new Set<CountryCode>();
  const currencies = CURRENCY_PATTERNS
    .filter(([, pattern]) => pattern.test(text))
    .map(([currency]) => currency);

  COUNTRY_PATTERNS.forEach(([country, pattern]) => {
    if (pattern.test(text)) countries.add(country);
  });
  if (/\b(?:g5|five (?:powerful )?(?:nations|countries|global powers))\b/i.test(text)) {
    G5_COUNTRIES.forEach((country) => countries.add(country));
  }
  if (currencies.includes("USD")) countries.add("US");
  if (currencies.includes("DM")) countries.add("DE");
  if (currencies.includes("JPY")) countries.add("JP");
  if (currencies.includes("GBP")) countries.add("GB");

  return {
    countries: G5_COUNTRIES.filter((country) => countries.has(country)),
    currencies,
  };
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
  const cameraX = Math.sin(angle) * 0.14 + (progress - 0.5) * 0.08;
  const cameraY = 1.05 + Math.cos(frame / 106) * 0.08;
  const cameraZ = 8.6 - Math.sin(progress * Math.PI) * 0.42 - finalePush;

  useLayoutEffect(() => {
    camera.position.set(cameraX, cameraY, cameraZ);
    camera.lookAt(0, -0.15, 0);
  }, [camera, cameraX, cameraY, cameraZ]);

  return null;
};

const HERO_POSITION_X = 0.72;

const StageFloor: React.FC<{
  theme: SceneTheme;
  energy: number;
  positionX: number;
}> = ({
  theme,
  energy,
  positionX,
}) => {
  const grid = useMemo(() => {
    const helper = new GridHelper(22, 44, new Color(theme.grid), new Color(theme.grid));
    helper.material.transparent = true;
    helper.material.opacity = 0.13;
    return helper;
  }, [theme.grid]);

  return (
    <>
      <mesh position={[0, -1.33, -1.2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[32, 32]} />
        <meshStandardMaterial
          color={theme.floor}
          roughness={0.42}
          metalness={0.42}
          emissive={theme.glow}
          emissiveIntensity={0.08 + energy * 0.07}
        />
      </mesh>
      <primitive object={grid} position={[0, -1.29, -1.2]} />
      <group position={[positionX, 0.05, 0.06]}>
        <mesh position={[0, -1.345, 0]}>
          <cylinderGeometry args={[0.4, 0.46, 0.07, 64]} />
          <meshStandardMaterial
            color="#1b2b42"
            roughness={0.34}
            metalness={0.72}
            emissive={theme.glow}
            emissiveIntensity={0.04 + energy * 0.05}
          />
        </mesh>
        <mesh position={[0, -1.298, 0]}>
          <cylinderGeometry args={[0.36, 0.4, 0.025, 64]} />
          <meshStandardMaterial
            color="#34445a"
            roughness={0.3}
            metalness={0.78}
          />
        </mesh>
        <mesh position={[0, -1.281, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.36, 0.009, 6, 64]} />
          <meshStandardMaterial
            color={theme.accent}
            emissive={theme.accent}
            emissiveIntensity={0.28 + energy * 0.18}
            metalness={0.72}
            roughness={0.24}
          />
        </mesh>
      </group>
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
  const x = [-0.64, -0.32, 0, 0.32, 0.64];

  return (
    <group
      position={[0.82, -0.2, -0.22]}
      rotation={[0.05, 0.12, -0.04]}
      scale={[0.9, 0.7, 0.9]}
    >
      <mesh position={[0, 0, 0]}>
        <boxGeometry args={[1.5, 0.045, 0.28]} />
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
      <mesh position={[0, 0.05, 0.2]}>
        <boxGeometry args={[1.5, 0.012, 0.012]} />
        <meshStandardMaterial
          color={theme.accent}
          emissive={theme.accent}
          emissiveIntensity={0.72}
        />
      </mesh>
      {metadata.metric && (
        <mesh position={[0, 1.32, 0]}>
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
  <group
    position={[HERO_POSITION_X, 0.82, -0.62]}
    rotation={[0.12, frame * 0.012, -0.08]}
    scale={0.61}
  >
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
  <group position={[1.2, 0.5, -0.38]} rotation={[0.08, frame * 0.006, -0.12]} scale={0.5}>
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

const CURRENCY_INFO: Record<
  CurrencyCode,
  { label: string; symbol: string; color: string; edge: string }
> = {
  USD: { label: "USD", symbol: "$", color: "#2b805f", edge: "#a9e3be" },
  DM: { label: "GERMAN MARK", symbol: "DM", color: "#456b9a", edge: "#c5d8f2" },
  JPY: { label: "JPY", symbol: "¥", color: "#a8384a", edge: "#ffd4d8" },
  EUR: { label: "EUR", symbol: "€", color: "#326b9a", edge: "#d8e9ff" },
  GBP: { label: "GBP", symbol: "£", color: "#5b4c91", edge: "#ded7ff" },
};

const currencyFromLabel = (label: string): CurrencyCode | undefined => {
  const normalized = label.trim().toUpperCase();
  if (/\bUSD\b|\$/.test(normalized)) return "USD";
  if (/\bDM\b|DEUTSCHE MARK/.test(normalized)) return "DM";
  if (/\bJPY\b|\bYEN\b|¥/.test(normalized)) return "JPY";
  if (/\bEUR\b|\bEURO\b|€/.test(normalized)) return "EUR";
  if (/\bGBP\b|\bPOUND\b|£/.test(normalized)) return "GBP";
  return undefined;
};

const countryFromLabel = (label: string): CountryCode | undefined => {
  const normalized = label.trim().toUpperCase();
  if (/\bUS\b|\bUSA\b|UNITED STATES/.test(normalized)) return "US";
  if (/\bDE\b|GERMANY|GERMAN/.test(normalized)) return "DE";
  if (/\bJP\b|JAPAN|JAPANESE/.test(normalized)) return "JP";
  if (/\bGB\b|\bUK\b|BRITAIN|UNITED KINGDOM/.test(normalized)) return "GB";
  if (/\bFR\b|FRANCE|FRENCH/.test(normalized)) return "FR";
  return undefined;
};

const currencyTextures = new Map<CurrencyCode, CanvasTexture>();
const heroPropTextures = new Map<string, CanvasTexture>();

const getCurrencyTexture = (code: CurrencyCode): CanvasTexture => {
  const cached = currencyTextures.get(code);
  if (cached) return cached;

  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Could not create a canvas context for a currency token");
  }

  const info = CURRENCY_INFO[code];
  const gradient = context.createRadialGradient(180, 155, 20, 256, 256, 245);
  gradient.addColorStop(0, "#f5e2a2");
  gradient.addColorStop(0.52, info.color);
  gradient.addColorStop(1, "#17263b");
  context.beginPath();
  context.arc(256, 256, 244, 0, Math.PI * 2);
  context.fillStyle = gradient;
  context.fill();
  context.strokeStyle = info.edge;
  context.lineWidth = 15;
  context.stroke();
  context.beginPath();
  context.arc(256, 256, 213, 0, Math.PI * 2);
  context.strokeStyle = "rgba(255,255,255,0.42)";
  context.lineWidth = 4;
  context.stroke();
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillStyle = "#fff8e7";
  context.shadowColor = "rgba(0,0,0,0.55)";
  context.shadowBlur = 12;
  context.font = info.label.length > 6
    ? "700 45px Arial, sans-serif"
    : "700 74px Arial, sans-serif";
  context.fillText(info.label, 256, 205, 360);
  context.font = "700 118px Arial, sans-serif";
  context.fillText(info.symbol, 256, 330, 340);

  const texture = new CanvasTexture(canvas);
  texture.name = `currency-token-${code}`;
  texture.flipY = true;
  texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  currencyTextures.set(code, texture);
  return texture;
};

const getHeroPropTexture = (
  label: string,
  accent: string,
  kind: "badge" | "document",
): CanvasTexture => {
  const cacheKey = `${kind}:${label}:${accent}`;
  const cached = heroPropTextures.get(cacheKey);
  if (cached) return cached;

  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 512;
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Could not create a canvas context for a labeled 3D prop");
  }

  const paper = kind === "document";
  const background = context.createLinearGradient(0, 0, canvas.width, canvas.height);
  background.addColorStop(0, paper ? "#f5f0e5" : "#274266");
  background.addColorStop(1, paper ? "#ddd2bd" : "#0d182a");
  context.fillStyle = background;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = paper ? "rgba(77,65,46,0.28)" : `${accent}cc`;
  context.lineWidth = 12;
  context.strokeRect(16, 16, canvas.width - 32, canvas.height - 32);
  context.fillStyle = accent;
  context.fillRect(48, 62, 120, 10);
  context.textAlign = "left";
  context.textBaseline = "middle";
  context.fillStyle = paper ? "#263247" : "#f4f7fc";
  context.font = `800 ${label.length > 12 ? 48 : 68}px Arial, sans-serif`;
  context.fillText(label.toUpperCase(), 48, 200, 660);
  context.fillStyle = paper ? "rgba(38,50,71,0.52)" : "rgba(226,237,251,0.55)";
  context.fillRect(48, 298, 520, 8);
  context.fillRect(48, 330, 430, 8);
  context.fillRect(48, 362, 480, 8);

  const texture = new CanvasTexture(canvas);
  texture.name = `hero-prop-${cacheKey}`;
  texture.flipY = true;
  texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  heroPropTextures.set(cacheKey, texture);
  return texture;
};

const LabeledHeroProp: React.FC<{
  frame: number;
  theme: SceneTheme;
  heroProp: HeroProp;
  kind: "badge" | "document";
}> = ({ frame, theme, heroProp, kind }) => {
  const texture = getHeroPropTexture(heroProp.label, theme.accent, kind);
  const isDocument = kind === "document";
  const width = isDocument ? 0.88 : 1.2;
  const height = isDocument ? 1.16 : 0.78;
  const entrance = easeOut(frame / 18);

  return (
    <group
      position={[HERO_POSITION_X, 0.86, -0.5]}
      rotation={[0.03, -0.14, -0.08 + Math.sin(frame * 0.035) * 0.025]}
      scale={entrance * 0.9 * (0.9 + Math.sin(frame * 0.055) * 0.018)}
    >
      <mesh>
        <boxGeometry args={[width, height, isDocument ? 0.035 : 0.09]} />
        <meshStandardMaterial
          color={isDocument ? "#f4ecda" : "#506882"}
          emissive={theme.accent}
          emissiveIntensity={isDocument ? 0.035 : 0.22}
          metalness={isDocument ? 0.08 : 0.72}
          roughness={isDocument ? 0.72 : 0.24}
          transparent={!isDocument}
          opacity={isDocument ? 1 : 0.94}
        />
      </mesh>
      <mesh position={[0, 0, isDocument ? 0.02 : 0.047]}>
        <planeGeometry args={[width - 0.06, height - 0.06]} />
        <meshBasicMaterial
          map={texture}
          side={DoubleSide}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
};

const CurrencyTokens: React.FC<{
  currencies: CurrencyCode[];
  frame: number;
  theme: SceneTheme;
}> = ({ currencies, frame, theme }) => {
  const entrance = easeOut(frame / 18);
  const spacing = currencies.length > 1
    ? Math.min(0.1, 0.4 / (currencies.length - 1))
    : 0;
  const firstX = 1.24 - (spacing * (currencies.length - 1)) / 2;

  return (
    <>
      {currencies.map((currency, index) => {
        const info = CURRENCY_INFO[currency];
        const texture = getCurrencyTexture(currency);
        const float = Math.sin(frame * 0.1 + index * 1.7) * 0.09;
        const yaw = Math.sin(frame * 0.035 + index * 0.8) * 0.16;

        return (
          <group
            key={currency}
            position={[
              firstX + spacing * index,
              1.12 + float * 0.2,
              0.35 + index * 0.04,
            ]}
            rotation={[0.08, yaw, -0.05]}
            scale={entrance * 0.58 * (0.92 + Math.sin(frame * 0.08 + index) * 0.035)}
          >
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.25, 0.25, 0.075, 32]} />
              <meshStandardMaterial
                color={info.color}
                emissive={theme.accent}
                emissiveIntensity={0.14}
                metalness={0.78}
                roughness={0.24}
              />
            </mesh>
            <mesh position={[0, 0, 0.041]}>
              <planeGeometry args={[0.46, 0.46]} />
              <meshBasicMaterial
                map={texture}
                transparent
                side={DoubleSide}
                toneMapped={false}
              />
            </mesh>
          </group>
        );
      })}
    </>
  );
};

const CountryFlag: React.FC<{
  country: CountryCode;
  index: number;
  count: number;
  frame: number;
}> = ({ country, index, count, frame }) => {
  const geometry = useMemo(() => new PlaneGeometry(0.58, 0.36, 16, 10), []);
  const positionAttribute = geometry.getAttribute("position");
  for (let vertex = 0; vertex < positionAttribute.count; vertex += 1) {
    const u = (positionAttribute.getX(vertex) + 0.29) / 0.58;
    positionAttribute.setZ(
      vertex,
      Math.sin(frame * 0.15 + u * 6.2) * u * 0.065,
    );
  }
  positionAttribute.needsUpdate = true;
  geometry.computeVertexNormals();

  useEffect(() => () => geometry.dispose(), [geometry]);

  const spacing = count > 1 ? Math.min(0.08, 0.32 / (count - 1)) : 0;
  const x = count > 1 ? 1.05 + spacing * index : 1.2;
  const arc = count > 1 ? Math.sin((index / (count - 1)) * Math.PI) : 0.18;
  const y = 1.34 + arc * 0.1 + Math.sin(frame * 0.08 + index) * 0.015;
  const entrance = easeOut(frame / 14);

  return (
    <group
      position={[x, y, 0.16]}
      rotation={[0, Math.sin(frame * 0.035 + index) * 0.09, 0]}
      scale={entrance * 0.45}
    >
      <mesh position={[-0.31, -0.03, -0.015]}>
        <cylinderGeometry args={[0.012, 0.016, 0.58, 8]} />
        <meshStandardMaterial color="#d7c18d" metalness={0.48} roughness={0.38} />
      </mesh>
      <mesh
        geometry={geometry}
        position={[0, 0.12, 0]}
      >
        <meshBasicMaterial
          map={getCountryFlagTexture(country)}
          side={DoubleSide}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
};

const CountryFlags: React.FC<{
  countries: CountryCode[];
  frame: number;
}> = ({ countries, frame }) => (
  <>
    {countries.map((country, index) => (
      <CountryFlag
        key={country}
        country={country}
        index={index}
        count={countries.length}
        frame={frame}
      />
    ))}
  </>
);

const GenericFlag: React.FC<{
  frame: number;
  theme: SceneTheme;
  label: string;
}> = ({ frame, theme, label }) => {
  const texture = getHeroPropTexture(label, theme.accent, "badge");
  return (
    <group
      position={[1.2, 1.34, 0.16]}
      rotation={[0, Math.sin(frame * 0.035) * 0.09, 0]}
      scale={0.45 * easeOut(frame / 14)}
    >
      <mesh position={[-0.31, -0.03, -0.015]}>
        <cylinderGeometry args={[0.012, 0.016, 0.58, 8]} />
        <meshStandardMaterial color="#d7c18d" metalness={0.48} roughness={0.38} />
      </mesh>
      <mesh position={[0, 0.12, 0]}>
        <planeGeometry args={[0.58, 0.36, 16, 10]} />
        <meshBasicMaterial
          map={texture}
          side={DoubleSide}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
};

const GenericCurrencyToken: React.FC<{
  frame: number;
  theme: SceneTheme;
  label: string;
}> = ({ frame, theme, label }) => {
  const texture = getHeroPropTexture(label, theme.accent, "badge");
  return (
    <group
      position={[1.24, 1.12, 0.35]}
      rotation={[0.08, Math.sin(frame * 0.035) * 0.16, -0.05]}
      scale={0.58 * (0.92 + Math.sin(frame * 0.08) * 0.035)}
    >
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.25, 0.25, 0.075, 32]} />
        <meshStandardMaterial
          color="#b9843c"
          emissive={theme.accent}
          emissiveIntensity={0.2}
          metalness={0.8}
          roughness={0.22}
        />
      </mesh>
      <mesh position={[0, 0, 0.041]}>
        <planeGeometry args={[0.46, 0.46]} />
        <meshBasicMaterial map={texture} transparent side={DoubleSide} toneMapped={false} />
      </mesh>
    </group>
  );
};

const TrendArrow: React.FC<{ frame: number; theme: SceneTheme }> = ({
  frame,
  theme,
}) => (
  <group
    position={[HERO_POSITION_X, 0.86, -0.32]}
    rotation={[0, 0, Math.sin(frame * 0.04) * 0.025]}
    scale={easeOut(frame / 18) * 0.74}
  >
    {[0, 1, 2].map((index) => (
      <mesh key={index} position={[-0.38 + index * 0.28, -0.18 + index * 0.12, -0.04]}>
        <boxGeometry args={[0.1, 0.35 + index * 0.16, 0.12]} />
        <meshStandardMaterial
          color={index === 2 ? theme.accent : theme.secondary}
          emissive={index === 2 ? theme.accent : theme.secondary}
          emissiveIntensity={0.45}
          metalness={0.54}
          roughness={0.27}
        />
      </mesh>
    ))}
    <mesh position={[0.05, 0.1, 0.04]} rotation={[0, 0, -0.72]}>
      <cylinderGeometry args={[0.045, 0.045, 1.16, 12]} />
      <meshStandardMaterial
        color={theme.accent}
        emissive={theme.accent}
        emissiveIntensity={0.8}
        metalness={0.62}
        roughness={0.24}
      />
    </mesh>
    <mesh position={[0.45, 0.42, 0.04]} rotation={[0, 0, -0.72]}>
      <coneGeometry args={[0.13, 0.3, 4]} />
      <meshStandardMaterial
        color={theme.accent}
        emissive={theme.accent}
        emissiveIntensity={0.8}
        metalness={0.62}
        roughness={0.24}
      />
    </mesh>
  </group>
);

const AtomModel: React.FC<{ frame: number; theme: SceneTheme }> = ({
  frame,
  theme,
}) => (
  <group position={[0.95, 0.38, -0.35]} rotation={[0.18, frame * 0.009, -0.12]} scale={0.65}>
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
    <group position={[1.2, 0.15, 0]}>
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
    <group position={[0, -0.56, -0.55]} rotation={[0.08, -0.14, 0.1]}>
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
      {Array.from({ length: 6 }, (_, index) => {
        const angle = index * 2.4 + frame * 0.0014;
        return (
          <mesh
            key={index}
            position={[
              Math.sin(angle) * (1.55 + (index % 2) * 0.35),
              -0.8 + Math.cos(angle * 1.6) * 0.55,
              -2.8 - (index % 3) * 0.7,
            ]}
            rotation={[angle * 0.4, angle, angle * 0.3]}
            scale={0.025 + (index % 3) * 0.012}
          >
            <icosahedronGeometry args={[1, 0]} />
            <meshStandardMaterial
              color={accents[index % accents.length]}
              emissive={accents[index % accents.length]}
              emissiveIntensity={0.48}
              metalness={0.8}
              roughness={0.24}
              transparent
              opacity={0.54}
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
  cues: SceneCues;
}> = ({ frame, sceneIndex, metadata, theme, cues }) => {
  const includesCurrency = cues.currencies.length > 0;
  const heroProp = metadata.hero_prop;
  if (heroProp) {
    switch (heroProp.type) {
      case "globe":
        return <RotatingGlobe frame={frame} theme={theme} />;
      case "flag": {
        const country =
          heroProp.country_code ?? countryFromLabel(heroProp.label) ?? cues.countries[0];
        return country ? (
          <CountryFlag country={country} index={0} count={1} frame={frame} />
        ) : (
          <GenericFlag frame={frame} theme={theme} label={heroProp.label} />
        );
      }
      case "currency": {
        const currency = currencyFromLabel(heroProp.label) ?? cues.currencies[0];
        return currency ? (
          <CurrencyTokens currencies={[currency]} frame={frame} theme={theme} />
        ) : (
          <GenericCurrencyToken frame={frame} theme={theme} label={heroProp.label} />
        );
      }
      case "company_badge":
        return (
          <LabeledHeroProp
            frame={frame}
            theme={theme}
            heroProp={heroProp}
            kind="badge"
          />
        );
      case "bar_chart":
        return (
          <AnimatedBars
            frame={frame}
            sceneIndex={sceneIndex}
            theme={theme}
            metadata={metadata}
          />
        );
      case "trend_arrow":
        return <TrendArrow frame={frame} theme={theme} />;
      case "document":
        return (
          <LabeledHeroProp
            frame={frame}
            theme={theme}
            heroProp={heroProp}
            kind="document"
          />
        );
    }
  }

  const content =
    metadata.sceneType === "timeline" ? null : metadata.sceneType === "stat" ? (
      <AnimatedBars
        frame={frame}
        sceneIndex={sceneIndex}
        theme={theme}
        metadata={metadata}
      />
    ) : theme.kind === "science" ? (
      <AtomModel frame={frame} theme={theme} />
    ) : theme.kind === "business" ? (
      <>
        <FloatingBlocks frame={frame} theme={theme} />
        <AnimatedBars
          frame={frame}
          sceneIndex={sceneIndex}
          theme={theme}
          metadata={metadata}
        />
      </>
    ) : theme.kind === "finance" && !includesCurrency ? (
      <>
        <CoinStack frame={frame} theme={theme} />
        <AnimatedBars
          frame={frame}
          sceneIndex={sceneIndex}
          theme={theme}
          metadata={metadata}
        />
      </>
    ) : theme.kind === "finance" ? null : (
      <FloatingBlocks frame={frame} theme={theme} />
    );
  const showGlobe =
    metadata.sceneType === "route" ||
    theme.kind === "geopolitics" ||
    cues.countries.length > 0;

  return (
    <>
      {content}
      {showGlobe && <RotatingGlobe frame={frame} theme={theme} />}
      {includesCurrency && (
        <CurrencyTokens
          currencies={cues.currencies}
          frame={frame}
          theme={theme}
        />
      )}
      {cues.countries.length > 0 && (
        <CountryFlags countries={cues.countries} frame={frame} />
      )}
    </>
  );
};

const StageLighting: React.FC<{ theme: SceneTheme; energy: number }> = ({
  theme,
  energy,
}) => (
  <>
    <ambientLight intensity={0.62} color="#cddaff" />
    <directionalLight
      position={[-3, 5, 5]}
      intensity={2}
      color="#eaf7ff"
    />
    <pointLight
      position={[3, 1.4, 3]}
      intensity={0.82 + energy * 0.5}
      distance={8}
      color={theme.secondary}
    />
    <pointLight
      position={[-1.4, 3.2, -3.4]}
      intensity={1.08 + energy * 0.46}
      distance={9}
      color={theme.accent}
    />
    <spotLight
      position={[0, 6, 3]}
      angle={0.72}
      penumbra={0.8}
      intensity={1.4}
      color="#f6fbff"
    />
  </>
);

export const ExplainerStage: React.FC<ExplainerStageProps> = (props) => {
  const {
    character,
    visualCharacter,
    metadata,
    frame,
    sceneFrame,
    sceneIndex,
    sceneCount,
    durationFrames,
    energy,
    fps,
    theme,
    cueText,
  } = props;
  const cues = useMemo(() => parseSceneCues(cueText), [cueText]);
  const showcase = cues.countries.length > 0 || cues.currencies.length > 0;
  const narratorX = getNarratorStagePosition(
    sceneIndex,
    sceneFrame,
    fps,
    metadata,
    showcase,
  );

  return (
    <ThreeCanvas
      width={WIDTH}
      height={HEIGHT}
      camera={{ fov: 46, position: [0, 1.05, 8.6] }}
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
        <StageFloor theme={theme} energy={energy} positionX={narratorX} />
        <BackgroundPrimitives frame={frame} theme={theme} />
        <SceneObjects
          frame={sceneFrame}
          sceneIndex={sceneIndex}
          metadata={metadata}
          theme={theme}
          cues={cues}
        />
        <AnimatedNarratorModel
          character={character}
          visualCharacter={visualCharacter}
          metadata={metadata}
          country={cues.countries[0]}
          showcase={showcase}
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
