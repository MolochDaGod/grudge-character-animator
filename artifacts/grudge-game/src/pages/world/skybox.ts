// Atmosphere presets for the /world scene. Each preset is pure data: it drives
// the gradient sky dome, scene fog, the three lights, and an optional lightweight
// weather particle layer (see Atmosphere.tsx). Purely visual — no physics, no
// collision. Persisted per-browser so a chosen vibe survives a reload.

export type SkyPresetId =
  | "day"
  | "night"
  | "storm"
  | "winter"
  | "strangetime"
  | "etherealfalls"
  | "volcanic"
  | "paradise";

export type WeatherKind = "none" | "rain" | "snow" | "ash" | "sparkle";

export interface SkyPreset {
  id: SkyPresetId;
  label: string;
  /** Sky dome gradient (top = zenith, bottom = horizon). */
  topColor: string;
  bottomColor: string;
  /** Scene fog (the dome ignores fog so it stays crisp behind faded geometry). */
  fogColor: string;
  fogNear: number;
  fogFar: number;
  /** Lights. */
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  ambientIntensity: number;
  sunColor: string;
  sunIntensity: number;
  sunPos: [number, number, number];
  /** Weather particle layer. */
  weather: WeatherKind;
  weatherDensity: number; // 0..1 scales particle count
  weatherColor: string;
}

export const SKY_PRESETS: Record<SkyPresetId, SkyPreset> = {
  day: {
    id: "day",
    label: "Day",
    topColor: "#3f6db0",
    bottomColor: "#bcd4ea",
    fogColor: "#cfdcee",
    fogNear: 30,
    fogFar: 80,
    hemiSky: "#dcebff",
    hemiGround: "#5a4a36",
    hemiIntensity: 0.8,
    ambientIntensity: 0.35,
    sunColor: "#fff4d6",
    sunIntensity: 1.5,
    sunPos: [8, 16, 6],
    weather: "none",
    weatherDensity: 0,
    weatherColor: "#ffffff",
  },
  night: {
    id: "night",
    label: "Night",
    topColor: "#05070f",
    bottomColor: "#1a2236",
    fogColor: "#0a0d18",
    fogNear: 16,
    fogFar: 54,
    hemiSky: "#2a3358",
    hemiGround: "#090c14",
    hemiIntensity: 0.5,
    ambientIntensity: 0.18,
    sunColor: "#8fa6d8",
    sunIntensity: 0.55,
    sunPos: [-6, 14, -4],
    weather: "sparkle",
    weatherDensity: 0.25,
    weatherColor: "#cfd8ff",
  },
  storm: {
    id: "storm",
    label: "Storm",
    topColor: "#23262c",
    bottomColor: "#43474d",
    fogColor: "#2b2e34",
    fogNear: 12,
    fogFar: 44,
    hemiSky: "#6b7280",
    hemiGround: "#1f242a",
    hemiIntensity: 0.6,
    ambientIntensity: 0.22,
    sunColor: "#c7ccd6",
    sunIntensity: 0.7,
    sunPos: [6, 12, -5],
    weather: "rain",
    weatherDensity: 0.9,
    weatherColor: "#9fb6d8",
  },
  winter: {
    id: "winter",
    label: "Winter",
    topColor: "#9fb4c9",
    bottomColor: "#dfe9f2",
    fogColor: "#d2dde8",
    fogNear: 18,
    fogFar: 58,
    hemiSky: "#e8f1fb",
    hemiGround: "#aab4c0",
    hemiIntensity: 0.85,
    ambientIntensity: 0.4,
    sunColor: "#eaf2ff",
    sunIntensity: 1.1,
    sunPos: [5, 15, 6],
    weather: "snow",
    weatherDensity: 0.7,
    weatherColor: "#ffffff",
  },
  strangetime: {
    id: "strangetime",
    label: "Strange Time",
    topColor: "#26103d",
    bottomColor: "#7a2b86",
    fogColor: "#3a1550",
    fogNear: 16,
    fogFar: 52,
    hemiSky: "#d08bff",
    hemiGround: "#2a1142",
    hemiIntensity: 0.7,
    ambientIntensity: 0.3,
    sunColor: "#b06bff",
    sunIntensity: 1.0,
    sunPos: [4, 13, -6],
    weather: "sparkle",
    weatherDensity: 0.8,
    weatherColor: "#e0a8ff",
  },
  etherealfalls: {
    id: "etherealfalls",
    label: "Ethereal Falls",
    topColor: "#103539",
    bottomColor: "#4fd6c4",
    fogColor: "#1d5a5c",
    fogNear: 18,
    fogFar: 60,
    hemiSky: "#aef7ec",
    hemiGround: "#13494e",
    hemiIntensity: 0.8,
    ambientIntensity: 0.35,
    sunColor: "#d6fff6",
    sunIntensity: 1.2,
    sunPos: [6, 15, 5],
    weather: "sparkle",
    weatherDensity: 0.6,
    weatherColor: "#9ff7ec",
  },
  volcanic: {
    id: "volcanic",
    label: "Volcanic",
    topColor: "#180b08",
    bottomColor: "#5a1d10",
    fogColor: "#2a0f08",
    fogNear: 11,
    fogFar: 40,
    hemiSky: "#ff7a3c",
    hemiGround: "#1f0905",
    hemiIntensity: 0.7,
    ambientIntensity: 0.25,
    sunColor: "#ff8a4a",
    sunIntensity: 1.1,
    sunPos: [5, 12, -5],
    weather: "ash",
    weatherDensity: 0.8,
    weatherColor: "#ff7a3c",
  },
  paradise: {
    id: "paradise",
    label: "Paradise",
    topColor: "#2f7fd0",
    bottomColor: "#d9f3ff",
    fogColor: "#cdeeff",
    fogNear: 32,
    fogFar: 88,
    hemiSky: "#e6f7ff",
    hemiGround: "#6a7a4a",
    hemiIntensity: 0.9,
    ambientIntensity: 0.42,
    sunColor: "#fff0cf",
    sunIntensity: 1.5,
    sunPos: [8, 16, 6],
    weather: "sparkle",
    weatherDensity: 0.35,
    weatherColor: "#ffe9a8",
  },
};

export const SKY_PRESET_LIST: SkyPreset[] = [
  SKY_PRESETS.day,
  SKY_PRESETS.night,
  SKY_PRESETS.storm,
  SKY_PRESETS.winter,
  SKY_PRESETS.strangetime,
  SKY_PRESETS.etherealfalls,
  SKY_PRESETS.volcanic,
  SKY_PRESETS.paradise,
];

export const DEFAULT_SKY: SkyPresetId = "day";

const SKY_KEY = "grudge-world-sky";

export function loadSkyPreset(): SkyPresetId {
  if (typeof localStorage === "undefined") return DEFAULT_SKY;
  try {
    const raw = localStorage.getItem(SKY_KEY);
    if (raw && raw in SKY_PRESETS) return raw as SkyPresetId;
  } catch {
    /* ignore privacy-mode failures */
  }
  return DEFAULT_SKY;
}

export function saveSkyPreset(id: SkyPresetId): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(SKY_KEY, id);
  } catch {
    /* ignore quota / privacy-mode failures */
  }
}
