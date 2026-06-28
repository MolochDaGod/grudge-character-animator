// ── Weapon-skill VFX config (the /world VFX editor's data model) ───────────────
//
// Every weapon skill (WEAPON_SKILL_TREES) can be given an authored VFX + impact
// profile here: cast timer, wind-up (charge) particles, release flash, weapon
// slash trail, projectile/AoE travel, impact burst, ground decal, AoE radius, and
// an explosion knockback impulse (radial, with falloff) that shoves the NPC
// dummies. Configs are keyed by skill id and persisted to localStorage so a
// dialed-in look survives a refresh — exactly like the anim-test bindings.
//
// DEFAULTS ARE DERIVED FROM THE SKILL'S DEFINED EFFECT IDS. A node like
// `staff.bolt` carries `effects: ["fx.mage.firebolt"]`; we read that, classify it
// as a magical *fire* projectile, and seed a fire-coloured travelling burst. A
// physical `fx.warrior.cleave` instead seeds a steel slash trail with no travel.
// This is the "match the defined ability to the effect + animation" pass: skills
// that are clearly magical light up; mundane ones stay grounded.

import {
  ALL_API_WEAPON_SKILLS,
  ANIM_BY_KEY,
  WEAPON_SKILL_TREES,
  type WeaponSkillNode,
} from "@workspace/game-content";

export type TravelMode = "none" | "directional" | "spline";

/** Where on the caster a skill's VFX emits from (the start position anchor). */
export type StartAnchor = "feet" | "hand" | "chest" | "weaponTip";
/** Where the travel path ends / the impact lands (the end position anchor). */
export type EndAnchor = "forward" | "ground" | "atPlayer";

export interface SkillVfxConfig {
  /** Wind-up time (ms) before the skill resolves; charge VFX plays during it. */
  castTimeMs: number;
  /** Wind-up particles gathered at the hands during the cast timer. */
  charge: { enabled: boolean; color: string; size: number };
  /** Release flash burst at the player when the cast resolves. */
  cast: { enabled: boolean; color: string; size: number };
  /**
   * Weapon arc — a bright crescent swept on release that trails the blade and,
   * when `wave` is on, travels outward as a force wave that knocks back dummies
   * as its front passes them. `reach` is how far the crescent extends in metres:
   * ~0.3 = blade-only (a foot), ~2 = mid wave, ~4 = long attack wave.
   */
  slashTrail: {
    enabled: boolean;
    color: string;
    /** Metres the crescent extends/travels outward (0.3 blade … 4 wave). */
    reach: number;
    /** Angular width of the crescent in degrees (how wide the sweep reads). */
    arcDeg: number;
    /** When on, the crescent travels out as a force wave and shoves dummies. */
    wave: boolean;
    /** Outward impulse applied to dummies as the wave front reaches them. */
    knockback: number;
  };
  /** Projectile / AoE travel from the player. */
  travel: {
    mode: TravelMode;
    /** Forward distance (units) to the end position. */
    distance: number;
    /** Arc apex height (units) for the spline path. */
    arc: number;
    /** Travel speed (units/sec). */
    speed: number;
    color: string;
    /** Start position: where on the caster the projectile/wave emits from. */
    startAnchor: StartAnchor;
    /** End position: where the path ends / the impact lands. */
    endAnchor: EndAnchor;
  };
  /** Impact burst at the travel end (or at the player for non-travelling AoE). */
  impact: { enabled: boolean; color: string; size: number };
  /** Flat ground ring decal at the impact point. */
  ground: { enabled: boolean; color: string };
  /** Area of effect for impact physics. */
  aoe: {
    radius: number;
    /** Centre the AoE on the player instead of the travel end. */
    aroundPlayer: boolean;
  };
  /** Explosion physics: radial knockback applied to dummies inside the AoE. */
  physics: {
    /** Peak outward impulse magnitude at the blast centre. */
    impulse: number;
    /** Extra upward impulse bias (so bodies pop up, not just slide). */
    up: number;
    /** Scale the impulse down with distance from the centre. */
    falloff: boolean;
  };
}

// ── Element classification (drives the magical-vs-mundane defaults) ────────────

export type VfxElement =
  | "fire"
  | "frost"
  | "arcane"
  | "nature"
  | "shadow"
  | "arrow"
  | "physical"
  | "earth";

interface ElementProfile {
  label: string;
  color: string;
  /** Magical elements get charge wind-up + brighter casts. */
  magical: boolean;
  /** Default travel behaviour for a *base* (rank-1) skill of this element. */
  travel: TravelMode;
}

const ELEMENT: Record<VfxElement, ElementProfile> = {
  fire: { label: "Fire", color: "#ff7a1a", magical: true, travel: "directional" },
  frost: { label: "Frost", color: "#5fd6ff", magical: true, travel: "none" },
  arcane: { label: "Arcane", color: "#b06bff", magical: true, travel: "directional" },
  nature: { label: "Nature", color: "#7fe06b", magical: true, travel: "spline" },
  shadow: { label: "Shadow", color: "#9a5cff", magical: true, travel: "none" },
  arrow: { label: "Arrow", color: "#e8d9a0", magical: false, travel: "directional" },
  physical: { label: "Physical", color: "#d8c38a", magical: false, travel: "none" },
  earth: { label: "Earth", color: "#c79a5b", magical: false, travel: "none" },
};

// Map a defined effect id (or, as a fallback, the skill label) to an element.
// Effect ids look like `fx.<class>.<ability>` — we key off the ability suffix so
// the visual matches the *named* ability (firebolt → fire, frost_nova → frost…).
const EFFECT_ELEMENT: Record<string, VfxElement> = {
  "fx.mage.firebolt": "fire",
  "fx.mage.frost_nova": "frost",
  "fx.mage.arcane": "arcane",
  "fx.warrior.cleave": "physical",
  "fx.warrior.ground_slam": "earth",
  "fx.ranger.piercing_shot": "arrow",
  "fx.ranger.volley": "arrow",
  "fx.ranger.camouflage": "shadow",
};

function elementFromLabel(label: string): VfxElement {
  const k = label.toLowerCase();
  if (/fire|flame|ember|scorch|burn|bolt/.test(k)) return "fire";
  if (/frost|ice|nova|chill|freeze|glaci/.test(k)) return "frost";
  if (/arcane|magic|rune|spell/.test(k)) return "arcane";
  if (/nature|leaf|thorn|poison|venom/.test(k)) return "nature";
  if (/shadow|stealth|camou|vanish/.test(k)) return "shadow";
  if (/shot|arrow|volley|pierc|snipe/.test(k)) return "arrow";
  if (/slam|quake|earth|ground|crush/.test(k)) return "earth";
  return "physical";
}

/** Classify a skill node into a VFX element from its defined effects, else label. */
export function elementForSkill(node: WeaponSkillNode): VfxElement {
  for (const e of node.effects) {
    const hit = EFFECT_ELEMENT[e];
    if (hit) return hit;
  }
  return elementFromLabel(node.label);
}

/** True when a skill's defined ability is clearly magical (drives auto-VFX). */
export function isMagicalSkill(node: WeaponSkillNode): boolean {
  return ELEMENT[elementForSkill(node)].magical;
}

export function elementProfile(el: VfxElement): { label: string; color: string } {
  return { label: ELEMENT[el].label, color: ELEMENT[el].color };
}

// ── Default config derivation ─────────────────────────────────────────────────

/**
 * Build a sensible default VFX profile for a skill from its defined ability.
 * Magical skills get a charge wind-up, a vivid cast flash, travel, and a real
 * AoE explosion; mundane melee gets a slash trail and a tight, weak impact.
 * Deeper-rank skills (finishers, novas) get bigger radius + harder knockback.
 */
export function defaultVfxForSkill(node: WeaponSkillNode): SkillVfxConfig {
  const el = elementForSkill(node);
  const prof = ELEMENT[el];
  const magical = prof.magical;
  const color = prof.color;
  // Rank scales intensity: a rank-3 finisher hits harder than a rank-1 jab.
  const rank = Math.max(1, node.rank);
  const power = 1 + (rank - 1) * 0.45;

  // Frost/earth read as point-blank novas centred on the caster; others travel.
  const aroundPlayer = el === "frost" || el === "earth";
  const travelMode: TravelMode = aroundPlayer ? "none" : prof.travel;

  return {
    castTimeMs: magical ? Math.round(350 + (rank - 1) * 150) : 120,
    charge: {
      enabled: magical,
      color,
      size: 0.07 + 0.01 * rank,
    },
    cast: {
      enabled: true,
      color,
      size: magical ? 0.1 : 0.06,
    },
    slashTrail: {
      // Melee/arrow swings get a weapon trail; pure casts (frost nova) don't.
      enabled: !magical || el === "arcane",
      color: magical ? color : "#fff0c0",
      // Reach scales with rank: a rank-1 jab barely passes the blade; finishers
      // throw a wide attack wave. Arcane slashes reach a touch further.
      reach: Math.min(5, (el === "arcane" ? 1.6 : 1.1) + (rank - 1) * 1.1),
      arcDeg: 150,
      // Melee/arcane swings send a force wave; arrows just streak (no wave).
      wave: el !== "arrow",
      knockback: (magical ? 7 : 5) * power,
    },
    travel: {
      mode: travelMode,
      distance: travelMode === "none" ? 0 : 7 + rank,
      arc: travelMode === "spline" ? 3.5 : 0,
      speed: el === "arrow" ? 26 : 16,
      color,
      // Casters emit from the hand; melee/arrows from the weapon tip. Frost/earth
      // novas resolve at the caster; everything else flies downrange.
      startAnchor: magical ? "hand" : "weaponTip",
      endAnchor: aroundPlayer ? "atPlayer" : "forward",
    },
    impact: {
      enabled: true,
      color,
      size: (magical ? 0.12 : 0.08) * power,
    },
    ground: {
      enabled: magical || el === "earth",
      color,
    },
    aoe: {
      radius: (aroundPlayer ? 4 : magical ? 3 : 2) * (0.85 + 0.15 * rank),
      aroundPlayer,
    },
    physics: {
      impulse: (magical ? 9 : 5) * power,
      up: magical ? 3 : 1.5,
      falloff: true,
    },
  };
}

// ── Persistence (localStorage singleton, mirrored like animBindings) ───────────

const STORAGE_KEY = "grudge:world:skillVfx";

/** Sparse per-skill overrides. Absent id = use the derived default. */
const overrides: Record<string, SkillVfxConfig> = {};

/** Bumps on every change so editor UI can re-read without prop drilling. */
export const skillVfxRev = { token: 0 };

export function loadSkillVfx(): void {
  if (typeof localStorage === "undefined") return;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    for (const [id, cfg] of Object.entries(parsed)) {
      if (cfg && typeof cfg === "object") overrides[id] = cfg as SkillVfxConfig;
    }
  } catch {
    // ignore malformed storage
  }
  skillVfxRev.token++;
}

function persist(): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(overrides));
  } catch {
    // ignore quota / serialization errors
  }
}

/** Effective config for a skill: stored override, else the derived default. */
export function vfxConfigFor(node: WeaponSkillNode): SkillVfxConfig {
  return overrides[node.id] ?? defaultVfxForSkill(node);
}

/** True when the skill has a user-saved override (vs the derived default). */
export function hasVfxOverride(id: string): boolean {
  return id in overrides;
}

/** Save (override) a skill's config and persist. */
export function setVfxConfig(id: string, cfg: SkillVfxConfig): void {
  overrides[id] = cfg;
  skillVfxRev.token++;
  persist();
}

/** Drop a skill's override back to the derived default and persist. */
export function resetVfxConfig(id: string): void {
  delete overrides[id];
  skillVfxRev.token++;
  persist();
}

/** Snapshot all user VFX overrides (for durable backend persistence). */
export function snapshotVfxOverrides(): Record<string, SkillVfxConfig> {
  return { ...overrides };
}

/**
 * Merge VFX overrides from a snapshot (e.g. hydrated from the durable backend),
 * bump the rev, and mirror to localStorage so they survive offline reloads.
 */
export function applyVfxSnapshot(
  map: Record<string, SkillVfxConfig>,
  persistLocal = true,
): void {
  for (const [id, cfg] of Object.entries(map)) {
    if (cfg && typeof cfg === "object") overrides[id] = cfg;
  }
  skillVfxRev.token++;
  if (persistLocal) persist();
}

/**
 * Authoritatively replace the entire override set (used when hydrating a
 * different GRUDGE ID's durable VFX): drops every existing override, then
 * applies the supplied ones, bumping the rev + persisting once. Keeps runtime
 * state scoped per character — switching loadout never leaks the prior config.
 */
export function replaceAllVfxOverrides(
  next: Record<string, SkillVfxConfig>,
): void {
  for (const id of Object.keys(overrides)) delete overrides[id];
  for (const [id, cfg] of Object.entries(next)) overrides[id] = cfg;
  skillVfxRev.token++;
  persist();
}

function num(v: unknown): number | undefined {
  return typeof v === "number" && Number.isFinite(v) ? v : undefined;
}

/**
 * Apply the AI assistant's flat VFX patch onto a skill's effective config and
 * persist it. The patch is a shallow `Record<string, unknown>` (e.g. `{ color,
 * intensity }`); we map its known keys onto the nested SkillVfxConfig — `color`
 * broadcasts to every enabled sub-effect, `intensity`/`size` scales the burst
 * sizes, and the remaining numeric keys map straight through. Returns the
 * resulting config (already saved + persisted), or null if the id isn't a
 * weapon skill (nothing applied) — the caller persists it durably.
 */
export function applyVfxPatch(
  skillId: string,
  patch: Record<string, unknown>,
): SkillVfxConfig | null {
  const base = vfxConfigForSkillId(skillId);
  if (!base) return null;
  const cfg: SkillVfxConfig = JSON.parse(JSON.stringify(base));

  const color = typeof patch.color === "string" ? patch.color : undefined;
  if (color) {
    if (cfg.charge.enabled) cfg.charge.color = color;
    if (cfg.cast.enabled) cfg.cast.color = color;
    if (cfg.slashTrail.enabled) cfg.slashTrail.color = color;
    if (cfg.travel.mode !== "none") cfg.travel.color = color;
    if (cfg.impact.enabled) cfg.impact.color = color;
    if (cfg.ground.enabled) cfg.ground.color = color;
  }

  const intensity = num(patch.intensity) ?? num(patch.scale) ?? num(patch.size);
  if (intensity !== undefined) {
    const k = Math.min(4, Math.max(0.25, intensity));
    cfg.charge.size *= k;
    cfg.cast.size *= k;
    cfg.impact.size *= k;
  }

  const reach = num(patch.reach);
  if (reach !== undefined) cfg.slashTrail.reach = reach;
  const arcDeg = num(patch.arcDeg);
  if (arcDeg !== undefined) cfg.slashTrail.arcDeg = arcDeg;
  const knockback = num(patch.knockback);
  if (knockback !== undefined) cfg.slashTrail.knockback = knockback;
  if (typeof patch.wave === "boolean") cfg.slashTrail.wave = patch.wave;

  const castTimeMs = num(patch.castTimeMs);
  if (castTimeMs !== undefined) cfg.castTimeMs = Math.max(0, castTimeMs);
  const radius = num(patch.radius);
  if (radius !== undefined) cfg.aoe.radius = Math.max(0, radius);
  const impulse = num(patch.impulse);
  if (impulse !== undefined) cfg.physics.impulse = impulse;
  const up = num(patch.up);
  if (up !== undefined) cfg.physics.up = up;

  setVfxConfig(skillId, cfg);
  return cfg;
}

// ── Baked-clip ⇄ skill lookup (lets normal casts resolve a VFX config) ─────────
//
// HUD/hotkey skill casts go through `worldStore.requestSkill(bakedClipPath)`,
// which only carries the animation clip. To make those *normal* casts play their
// authored VFX too (not just the editor's Test/Fire), we map every weapon skill's
// baked animation clip back to its node, then to its effective VFX config.

/** The baked clip path (no `.json`) for a skill node, if it has one. */
export function bakedClipForNode(node: WeaponSkillNode): string | null {
  if (!node.animKey) return null;
  const def = ANIM_BY_KEY[node.animKey];
  return (def?.baked as string | undefined) ?? null;
}

let bakedToNode: Map<string, WeaponSkillNode> | null = null;

function allWeaponSkillNodes(): WeaponSkillNode[] {
  const byId = new Map<string, WeaponSkillNode>();
  for (const node of ALL_API_WEAPON_SKILLS) byId.set(node.id, node);
  for (const tree of WEAPON_SKILL_TREES) {
    for (const node of tree.nodes) {
      if (!byId.has(node.id)) byId.set(node.id, node);
    }
  }
  return [...byId.values()];
}

function bakedIndex(): Map<string, WeaponSkillNode> {
  if (bakedToNode) return bakedToNode;
  const map = new Map<string, WeaponSkillNode>();
  for (const node of allWeaponSkillNodes()) {
    const clip = bakedClipForNode(node);
    if (clip && !map.has(clip)) map.set(clip, node);
  }
  bakedToNode = map;
  return map;
}

/** Resolve the skill node a baked animation clip belongs to (first match). */
export function skillNodeForBaked(rel: string): WeaponSkillNode | null {
  return bakedIndex().get(rel) ?? null;
}

/** Effective VFX config for a baked animation clip, or null if it isn't a skill. */
export function vfxConfigForBaked(rel: string): SkillVfxConfig | null {
  const node = skillNodeForBaked(rel);
  return node ? vfxConfigFor(node) : null;
}

// ── Skill-id ⇄ config lookup (the unambiguous identity path) ───────────────────
//
// The baked-clip bridge above is intentionally lossy — many skills share one clip
// (sword_attack_a, throw_overhand …), so it can only ever pick "first node wins".
// When a caster knows the exact skill it casts, it threads the skill id through
// `requestSkill(rel, vfx, skillId)`; the overlay resolves the config by id here so
// each skill plays ITS OWN authored VFX, not whichever node happened to win.

let nodeById: Map<string, WeaponSkillNode> | null = null;

function nodeIndex(): Map<string, WeaponSkillNode> {
  if (nodeById) return nodeById;
  const map = new Map<string, WeaponSkillNode>();
  for (const node of allWeaponSkillNodes()) map.set(node.id, node);
  nodeById = map;
  return map;
}

/** Resolve a skill node by its id, or null if no weapon skill owns that id. */
export function skillNodeById(id: string): WeaponSkillNode | null {
  return nodeIndex().get(id) ?? null;
}

/** Effective VFX config for a skill id, or null if it isn't a weapon skill. */
export function vfxConfigForSkillId(id: string): SkillVfxConfig | null {
  const node = skillNodeById(id);
  return node ? vfxConfigFor(node) : null;
}

// Hydrate persisted overrides as soon as this module loads, so the editor and the
// runtime both see saved looks before the first read (guarded for SSR).
loadSkillVfx();
