// ── Cross-era character roster (shared pipeline) ──────────────────────────────
//
// Warlords, Nexus (toon), Voxel, and Armada all expose spar/studio opponents
// through ONE roster shape. Mesh loading still uses CharacterAnimProfile in
// character-kit; this module only names who can be picked and which anim pack /
// pipeline they share — no per-era animation forks.

import type { AnimPackId } from "./animDefaults";

/** Mirrors character-viewer GameEra without importing the viewer leaf. */
export type SharedGameEra = "warlords" | "nexus" | "voxel" | "armada";

/** Render / load pipeline — Nexus uses "toon"; never a separate anim bank. */
export type SharedRenderPipeline =
  | "grudge6"
  | "toon"
  | "voxel"
  | "armada"
  | "mixamorig";

export type SharedAnimProfile =
  | "baked-bip001"
  | "mixamorig-fbx"
  | "gltf-native";

export interface EraRosterEntry {
  /** Stable id: `${era}:${slug}` */
  id: string;
  era: SharedGameEra;
  slug: string;
  label: string;
  /** Fleet / race kit id when grudge6/toon modular. */
  raceKitId?: string;
  /** ARPG / kit character id when applicable (heavy, race-*, soldier). */
  gameCharacterId?: string;
  pipeline: SharedRenderPipeline;
  animProfile: SharedAnimProfile;
  /** Default weapon anim pack — shared bank, not era-specific. */
  defaultAnimPack: AnimPackId;
  /** Accent for studio UI. */
  color: string;
}

const WARLORDS_RACES: Array<{
  slug: string;
  label: string;
  raceKitId: string;
  color: string;
}> = [
  { slug: "human", label: "Warlords · Human", raceKitId: "western-kingdoms", color: "#1d4ed8" },
  { slug: "barbarian", label: "Warlords · Barbarian", raceKitId: "barbarians", color: "#c2410c" },
  { slug: "dwarf", label: "Warlords · Dwarf", raceKitId: "dwarves", color: "#a16207" },
  { slug: "elf", label: "Warlords · Elf", raceKitId: "elves", color: "#0e7490" },
  { slug: "orc", label: "Warlords · Orc", raceKitId: "orcs", color: "#15803d" },
  { slug: "undead", label: "Warlords · Undead", raceKitId: "undead", color: "#7e22ce" },
];

/** Nexus era = toon pipeline on the same Bip001 / Toon RTS kits (no one-off anim path). */
const NEXUS_SQUAD: Array<{
  slug: string;
  label: string;
  raceKitId: string;
  pack: AnimPackId;
  color: string;
}> = [
  { slug: "striker", label: "Nexus · Striker", raceKitId: "western-kingdoms", pack: "unarmed", color: "#f97316" },
  { slug: "mage", label: "Nexus · Mage", raceKitId: "elves", pack: "magic", color: "#a855f7" },
  { slug: "ranger", label: "Nexus · Ranger", raceKitId: "barbarians", pack: "longbow", color: "#22c55e" },
  { slug: "guardian", label: "Nexus · Guardian", raceKitId: "dwarves", pack: "sword_shield", color: "#38bdf8" },
];

/** Toon playable aliases — same pipeline as Nexus (era normalize maps toon→nexus). */
const TOON_ALIASES: Array<{
  slug: string;
  label: string;
  raceKitId: string;
  pack: AnimPackId;
  color: string;
}> = [
  { slug: "toon-fighter", label: "Toon · Fighter", raceKitId: "orcs", pack: "unarmed", color: "#84cc16" },
  { slug: "toon-caster", label: "Toon · Caster", raceKitId: "undead", pack: "magic", color: "#e879f9" },
];

const VOXEL_BAND: Array<{ slug: string; label: string; color: string }> = [
  { slug: "explorer", label: "Voxel · Explorer", color: "#65a30d" },
  { slug: "brute", label: "Voxel · Brute", color: "#b45309" },
  { slug: "striker", label: "Voxel · Striker", color: "#dc2626" },
  { slug: "skeleton", label: "Voxel · Skeleton", color: "#a3a3a3" },
];

const ARMADA_CREW: Array<{ slug: string; label: string; color: string; pack: AnimPackId }> = [
  { slug: "captain", label: "Armada · Captain", color: "#fbbf24", pack: "sword_shield" },
  { slug: "gunner", label: "Armada · Gunner", color: "#94a3b8", pack: "rifle" },
  { slug: "swash", label: "Armada · Swashbuckler", color: "#38bdf8", pack: "unarmed" },
  { slug: "cannoneer", label: "Armada · Cannoneer", color: "#f87171", pack: "pistol" },
];

function warlordsEntries(): EraRosterEntry[] {
  return WARLORDS_RACES.map((r) => ({
    id: `warlords:${r.slug}`,
    era: "warlords" as const,
    slug: r.slug,
    label: r.label,
    raceKitId: r.raceKitId,
    gameCharacterId: `race-${r.raceKitId}`,
    pipeline: "grudge6" as const,
    animProfile: "baked-bip001" as const,
    defaultAnimPack: "sword_shield" as AnimPackId,
    color: r.color,
  }));
}

function nexusEntries(): EraRosterEntry[] {
  const nexus = NEXUS_SQUAD.map((r) => ({
    id: `nexus:${r.slug}`,
    era: "nexus" as const,
    slug: r.slug,
    label: r.label,
    raceKitId: r.raceKitId,
    gameCharacterId: `race-${r.raceKitId}`,
    pipeline: "toon" as const,
    animProfile: "baked-bip001" as const,
    defaultAnimPack: r.pack,
    color: r.color,
  }));
  const toons = TOON_ALIASES.map((r) => ({
    id: `nexus:${r.slug}`,
    era: "nexus" as const,
    slug: r.slug,
    label: r.label,
    raceKitId: r.raceKitId,
    gameCharacterId: `race-${r.raceKitId}`,
    pipeline: "toon" as const,
    animProfile: "baked-bip001" as const,
    defaultAnimPack: r.pack,
    color: r.color,
  }));
  return [...nexus, ...toons];
}

function voxelEntries(): EraRosterEntry[] {
  return VOXEL_BAND.map((r) => ({
    id: `voxel:${r.slug}`,
    era: "voxel" as const,
    slug: r.slug,
    label: r.label,
    // Voxel kits still drive through the shared bank via Bip001 proxies in studio Spar.
    raceKitId: "western-kingdoms",
    gameCharacterId: "race-western-kingdoms",
    pipeline: "voxel" as const,
    animProfile: "baked-bip001" as const,
    defaultAnimPack: "unarmed" as AnimPackId,
    color: r.color,
  }));
}

function armadaEntries(): EraRosterEntry[] {
  return ARMADA_CREW.map((r) => ({
    id: `armada:${r.slug}`,
    era: "armada" as const,
    slug: r.slug,
    label: r.label,
    raceKitId: "western-kingdoms",
    gameCharacterId: r.slug === "gunner" ? "heavy" : "race-western-kingdoms",
    pipeline: "armada" as const,
    animProfile: r.slug === "gunner" ? ("mixamorig-fbx" as const) : ("baked-bip001" as const),
    defaultAnimPack: r.pack,
    color: r.color,
  }));
}

export const ERA_CHARACTER_ROSTER: readonly EraRosterEntry[] = [
  ...warlordsEntries(),
  ...nexusEntries(),
  ...voxelEntries(),
  ...armadaEntries(),
];

export const ERA_ROSTER_BY_ID: Record<string, EraRosterEntry> = Object.fromEntries(
  ERA_CHARACTER_ROSTER.map((e) => [e.id, e]),
);

export function rosterForEra(era: SharedGameEra): EraRosterEntry[] {
  return ERA_CHARACTER_ROSTER.filter((e) => e.era === era);
}

export function allSparOpponentIds(): string[] {
  return ERA_CHARACTER_ROSTER.map((e) => e.id);
}

/**
 * Pipeline every era must use for animation / blend / AI.
 * Nexus and toon aliases resolve here — never a separate anim director.
 */
export const SHARED_ANIM_PIPELINE = {
  bank: "studioAnimBank",
  blend: "animBlendGraph",
  ai: "sparAi",
  director: "AnimationDirector+BlendLayer",
} as const;

/** True when an era entry uses the shared Bip001 baked bank (not a legacy fork). */
export function usesSharedBip001Bank(entry: EraRosterEntry): boolean {
  return entry.animProfile === "baked-bip001";
}
