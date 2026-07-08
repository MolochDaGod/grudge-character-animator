// ── Fantasy VFX catalog (fleet ONE TRUTH) ────────────────────────────────────
//
// Canonical registry for the 14 Effect Library entries from vfxgrudge.puter.site,
// sandbox keyboard shortcuts, deploy targets, and production bindings to weapon
// skills, class skills, spell animations, and projectile types.
//
// Consumers: /world SkillVfxOverlay bridge, Effect Library panel, grudge-builder
// spellAnimations / effectsApi, RTS-Grudge SpellProjectileSystem.

import type { SkillVfxProfile } from "./skillVfxProfile";
import { defaultVfxProfileForNode, type VfxSkillNode } from "./skillVfxProfile";
import {
  applyVfxPatchToProfile,
  placementEffectIdFor,
  placementVfxPatchFor,
} from "./weaponSkillPlacements";

/** Effect Library category (matches sandbox descriptor.category). */
export type VfxCatalogCategory =
  | "fire"
  | "ice"
  | "lightning"
  | "arcane"
  | "light"
  | "poison"
  | "slash";

/** High-level render / deploy shape inferred from sandbox tags. */
export type VfxCatalogKind =
  | "burst"
  | "projectile"
  | "wave"
  | "aura"
  | "hand"
  | "wisps"
  | "cloud"
  | "slash";

/** Where a catalogued effect spawns when deployed from the library. */
export type VfxDeployTarget = "auto" | "caster" | "dummy" | "point";

export interface VfxCatalogEntry {
  id: string;
  name: string;
  category: VfxCatalogCategory;
  kind: VfxCatalogKind;
  /** Primary burst color (matches sandbox colors.primary). */
  color: string;
  secondaryColor?: string;
  tags: string[];
  description: string;
  /** GRDG-3DFX uuid when sourced from effects playground. */
  grudgeUUID?: string;
  source: "vfx-sandbox-builtin" | "grudgedot-effects-playground";
  /** Default deploy target for the Effect Library panel. */
  defaultDeploy: VfxDeployTarget;
  /** 2D spell animation id in grudge-builder spellAnimations.ts, when mapped. */
  spellAnimationId?: string;
}

/** All 14 catalogued .3dfx effects from the sandbox Effect Library. */
export const VFX_CATALOG: VfxCatalogEntry[] = [
  {
    id: "chain_lightning",
    name: "Chain Lightning",
    category: "lightning",
    kind: "burst",
    color: "#ffff00",
    secondaryColor: "#88ccff",
    tags: ["lightning", "electric", "chain", "ranged", "spell"],
    description: "Branching bolts of electric fury",
    grudgeUUID: "GRDG-3DFX-D3CC51ED",
    source: "grudgedot-effects-playground",
    defaultDeploy: "dummy",
    spellAnimationId: "lightning_strike_2",
  },
  {
    id: "inferno",
    name: "Inferno Blast",
    category: "fire",
    kind: "burst",
    color: "#ff4400",
    secondaryColor: "#ffcc00",
    tags: ["fire", "explosion", "combat", "aoe", "spell"],
    description: "Massive blazing explosion with intense heat",
    grudgeUUID: "GRDG-3DFX-A5BF3982",
    source: "grudgedot-effects-playground",
    defaultDeploy: "dummy",
    spellAnimationId: "inferno_blast",
  },
  {
    id: "fire_aura",
    name: "Fire Aura",
    category: "fire",
    kind: "aura",
    color: "#ff3b00",
    secondaryColor: "#fff1b8",
    tags: ["fire", "aura", "buff", "self"],
    description: "A roiling column of flame that wreaths the caster",
    source: "vfx-sandbox-builtin",
    defaultDeploy: "caster",
    spellAnimationId: "fire_aura",
  },
  {
    id: "arcane_swirl",
    name: "Arcane Swirl",
    category: "arcane",
    kind: "aura",
    color: "#d946ef",
    secondaryColor: "#f5d0fe",
    tags: ["arcane", "swirl", "turret", "ranged"],
    description: "Ribbons of arcane energy spiral overhead",
    source: "vfx-sandbox-builtin",
    defaultDeploy: "caster",
  },
  {
    id: "ice_lightning_burst",
    name: "Ice / Lightning Burst",
    category: "ice",
    kind: "burst",
    color: "#4f7bff",
    secondaryColor: "#c9fbff",
    tags: ["ice", "lightning", "burst", "shatter"],
    description: "A shattering burst of icy shards crackling with energy",
    source: "vfx-sandbox-builtin",
    defaultDeploy: "dummy",
    spellAnimationId: "ice_burst",
  },
  {
    id: "getsuga_slash",
    name: "Getsuga Slash",
    category: "slash",
    kind: "slash",
    color: "#ffb14d",
    secondaryColor: "#fff0c0",
    tags: ["slash", "projectile", "melee"],
    description: "Crescent energy wave launched from the blade",
    source: "vfx-sandbox-builtin",
    defaultDeploy: "caster",
    spellAnimationId: "getsuga_slash",
  },
  {
    id: "fireball",
    name: "Fireball",
    category: "fire",
    kind: "projectile",
    color: "#ff5a1e",
    secondaryColor: "#fff3b0",
    tags: ["fire", "projectile", "spell"],
    description: "Classic fire projectile",
    source: "vfx-sandbox-builtin",
    defaultDeploy: "dummy",
    spellAnimationId: "origins_fireball",
  },
  {
    id: "moon_beam",
    name: "Moon Beam",
    category: "light",
    kind: "burst",
    color: "#e8f4ff",
    secondaryColor: "#a8d4ff",
    tags: ["light", "beam", "holy", "ranged"],
    description: "Column of pale lunar light",
    source: "vfx-sandbox-builtin",
    defaultDeploy: "dummy",
  },
  {
    id: "frost_wave",
    name: "Frost Wave",
    category: "ice",
    kind: "wave",
    color: "#5fd6ff",
    secondaryColor: "#c9fbff",
    tags: ["ice", "frost", "wave", "nova"],
    description: "Expanding ring of frost across the ground",
    source: "vfx-sandbox-builtin",
    defaultDeploy: "caster",
    spellAnimationId: "frost_wave",
  },
  {
    id: "fire_wisps",
    name: "Fire Wisps",
    category: "fire",
    kind: "wisps",
    color: "#ff7a1a",
    secondaryColor: "#ffe39a",
    tags: ["fire", "wisp", "wisps", "orb", "homing"],
    description: "Orbiting ember wisps that seek targets",
    source: "vfx-sandbox-builtin",
    defaultDeploy: "caster",
  },
  {
    id: "fire_hand",
    name: "Fire Hand",
    category: "fire",
    kind: "hand",
    color: "#ff5a1e",
    secondaryColor: "#fff3b0",
    tags: ["fire", "hand", "hands", "gauntlet"],
    description: "Flames wreathing the caster's hands",
    source: "vfx-sandbox-builtin",
    defaultDeploy: "caster",
  },
  {
    id: "holy_hands",
    name: "Holy Hands",
    category: "light",
    kind: "hand",
    color: "#fff8e8",
    secondaryColor: "#ffe9a8",
    tags: ["light", "holy", "hand", "hands"],
    description: "Radiant light pooling in the palms",
    source: "vfx-sandbox-builtin",
    defaultDeploy: "caster",
  },
  {
    id: "arcane_hands",
    name: "Arcane Hands",
    category: "arcane",
    kind: "hand",
    color: "#b06bff",
    secondaryColor: "#f0dcff",
    tags: ["arcane", "hand", "hands", "magic"],
    description: "Arcane sigils tracing the hands",
    source: "vfx-sandbox-builtin",
    defaultDeploy: "caster",
  },
  {
    id: "poison_cloud",
    name: "Poison Cloud",
    category: "poison",
    kind: "cloud",
    color: "#7fe04a",
    secondaryColor: "#e6ff8a",
    tags: ["poison", "cloud", "fog", "mist", "gas"],
    description: "Toxic mist that lingers on the ground",
    source: "vfx-sandbox-builtin",
    defaultDeploy: "point",
    spellAnimationId: "poison_cloud",
  },
];

const catalogById = new Map(VFX_CATALOG.map((e) => [e.id, e]));

export function vfxCatalogById(id: string): VfxCatalogEntry | undefined {
  return catalogById.get(id);
}

export function vfxCatalogByName(name: string): VfxCatalogEntry | undefined {
  const key = name.trim().toLowerCase();
  return VFX_CATALOG.find((e) => e.name.toLowerCase() === key);
}

/** Sandbox keyboard shortcuts (vfxgrudge.puter.site hotkey panel). */
export const VFX_SANDBOX_SHORTCUTS: { key: string; label: string; effectId?: string }[] = [
  { key: "Space", label: "Getsuga Slash", effectId: "getsuga_slash" },
  { key: "C", label: "Fireball", effectId: "fireball" },
  { key: "Z", label: "Cast Spell", effectId: "fireball" },
  { key: "U", label: "Great Sword", effectId: "getsuga_slash" },
  { key: "M", label: "2H Magic", effectId: "arcane_swirl" },
  { key: "V", label: "Ice Serpent", effectId: "ice_lightning_burst" },
  { key: "B", label: "Moon Beam", effectId: "moon_beam" },
  { key: "F", label: "Frost Wave", effectId: "frost_wave" },
  { key: "G", label: "Aura Ring", effectId: "fire_aura" },
  { key: "T", label: "Earth Surge", effectId: "frost_wave" },
  { key: "Y", label: "Stone Wall" },
  { key: "J", label: "Fire Dragon", effectId: "inferno" },
  { key: "K", label: "Flame Turret", effectId: "fire_wisps" },
  { key: "P", label: "Rapid Fire", effectId: "fireball" },
  { key: "L", label: "Drop Loot" },
  { key: "O", label: "Meteor Shower", effectId: "inferno" },
  { key: "I", label: "Blizzard", effectId: "ice_lightning_burst" },
  { key: "D", label: "Shockwave", effectId: "frost_wave" },
  { key: "A", label: "Knockback" },
  { key: "Q", label: "Fire Aura", effectId: "fire_aura" },
  { key: "E", label: "Arcane Swirl", effectId: "arcane_swirl" },
  { key: "R", label: "Ice Burst", effectId: "ice_lightning_burst" },
  { key: "H", label: "Hot Hands", effectId: "fire_hand" },
  { key: "N", label: "Flame Body", effectId: "fire_aura" },
  { key: "X", label: "Edit Scene" },
  { key: "1", label: "Crescent", effectId: "getsuga_slash" },
  { key: "2", label: "Cross", effectId: "getsuga_slash" },
  { key: "3", label: "Triple Fan", effectId: "getsuga_slash" },
  { key: "4", label: "Rising", effectId: "getsuga_slash" },
];

/** Explicit skill-id → catalog effect bindings (production). */
export const SKILL_VFX_BINDINGS: Record<string, string> = {
  // Staff / wand
  staff_fire_bolt: "fireball",
  staff_frost_bolt: "ice_lightning_burst",
  staff_holy_light: "holy_hands",
  staff_flame_wave: "frost_wave",
  staff_ice_nova: "ice_lightning_burst",
  staff_divine_wave: "moon_beam",
  staff_chain_lightning: "chain_lightning",
  wand_r_chain_lightning: "chain_lightning",
  // Class skills
  "mage.fireball": "fireball",
  mage_1_fireball: "fireball",
  // Spells (grudge-builder ability ids)
  spell_fireball: "fireball",
  spell_chain_lightning: "chain_lightning",
  spell_inferno: "inferno",
  spell_poison_cloud: "poison_cloud",
  spell_blizzard: "ice_lightning_burst",
  spell_frost_nova: "frost_wave",
  spell_arcane_missiles: "arcane_swirl",
  // FX effect ids (game-content)
  "fx.mage.firebolt": "fireball",
  "fx.mage.frost_nova": "frost_wave",
  "fx.mage.arcane": "arcane_swirl",
  "fx.mage.arcane_shield": "arcane_swirl",
  "fx.warrior.cleave": "getsuga_slash",
  "fx.warrior.ground_slam": "frost_wave",
  "fx.ranger.piercing_shot": "fireball",
  "fx.ranger.volley": "fire_wisps",
};

function inferEffectFromText(hay: string): string | null {
  const k = hay.toLowerCase();
  if (/chain.?lightning|thunderstorm/.test(k)) return "chain_lightning";
  if (/inferno|meteor|dragon|eruption/.test(k)) return "inferno";
  if (/fire.?aura|flame.?body|aura.?ring/.test(k)) return "fire_aura";
  if (/arcane.?swirl|arcane.?missile/.test(k)) return "arcane_swirl";
  if (/ice.?burst|blizzard|frost.?nova|ice.?nova|ice.?serpent/.test(k)) return "ice_lightning_burst";
  if (/getsuga|crescent|blade.?dance|great.?sword|slash/.test(k)) return "getsuga_slash";
  if (/fireball|fire.?bolt|flame.?bolt/.test(k)) return "fireball";
  if (/moon.?beam|holy.?light|divine/.test(k)) return "moon_beam";
  if (/frost.?wave|shockwave|earth.?surge|ground.?slam/.test(k)) return "frost_wave";
  if (/fire.?wisp|rapid.?fire|volley|turret/.test(k)) return "fire_wisps";
  if (/hot.?hand|fire.?hand/.test(k)) return "fire_hand";
  if (/holy.?hand/.test(k)) return "holy_hands";
  if (/arcane.?hand/.test(k)) return "arcane_hands";
  if (/poison|venom|toxic/.test(k)) return "poison_cloud";
  return null;
}

/** Resolve the catalog effect id for a weapon/class skill. */
export function effectIdForSkill(skillId: string, node?: VfxSkillNode | null): string | null {
  const fromPlacement = placementEffectIdFor(skillId);
  if (fromPlacement) return fromPlacement;

  const direct = SKILL_VFX_BINDINGS[skillId];
  if (direct) return direct;

  const fromId = inferEffectFromText(skillId);
  if (fromId) return fromId;

  if (node) {
    for (const fx of node.effects) {
      const hit = SKILL_VFX_BINDINGS[fx];
      if (hit) return hit;
    }
    const fromLabel = inferEffectFromText(node.label);
    if (fromLabel) return fromLabel;
    for (const fx of node.effects) {
      const inferred = inferEffectFromText(fx);
      if (inferred) return inferred;
    }
  }
  return null;
}

/** Build a SkillVfxProfile tuned to a catalog entry (overrides element defaults). */
export function vfxProfileForCatalogEntry(
  entry: VfxCatalogEntry,
  rank = 1,
): SkillVfxProfile {
  const color = entry.color;
  const power = 1 + (rank - 1) * 0.35;

  const base = {
    castTimeMs: 280,
    charge: { enabled: true, color, size: 0.08 },
    cast: { enabled: true, color, size: 0.11 },
    slashTrail: {
      enabled: false,
      color,
      reach: 1.8,
      arcDeg: 150,
      wave: false,
      knockback: 6,
    },
    travel: {
      mode: "none" as const,
      distance: 0,
      arc: 0,
      speed: 18,
      color,
      startAnchor: "hand" as const,
      endAnchor: "forward" as const,
    },
    impact: { enabled: true, color, size: 0.14 * power },
    ground: { enabled: false, color },
    aoe: { radius: 3.2 * power, aroundPlayer: false },
    physics: { impulse: 9 * power, up: 2.5, falloff: true },
    afterimage: {
      enabled: false,
      color: entry.secondaryColor ?? color,
      count: 4,
      spacingMs: 50,
      fadeMs: 350,
      scale: 0.9,
    },
  };

  switch (entry.kind) {
    case "slash":
      return {
        ...base,
        castTimeMs: 120,
        charge: { enabled: false, color, size: 0 },
        slashTrail: {
          enabled: true,
          color: entry.secondaryColor ?? color,
          reach: 2.4 + rank * 0.4,
          arcDeg: 140,
          wave: true,
          knockback: 8 * power,
        },
        travel: { ...base.travel, mode: "directional", distance: 6 + rank },
      };
    case "projectile":
      return {
        ...base,
        travel: {
          ...base.travel,
          mode: "directional",
          distance: 8 + rank,
          speed: 20,
          startAnchor: "hand",
          endAnchor: "forward",
        },
        ground: { enabled: true, color },
      };
    case "wave":
      return {
        ...base,
        slashTrail: {
          enabled: true,
          color,
          reach: 3.5 + rank,
          arcDeg: 360,
          wave: true,
          knockback: 7 * power,
        },
        travel: { ...base.travel, mode: "none" },
        ground: { enabled: true, color },
        aoe: { radius: 4.5 * power, aroundPlayer: true },
      };
    case "burst":
      return {
        ...base,
        castTimeMs: 350,
        travel: {
          ...base.travel,
          mode: entry.category === "lightning" ? "spline" : "directional",
          distance: entry.category === "lightning" ? 10 : 7,
          arc: entry.category === "lightning" ? 2 : 0,
          speed: entry.category === "lightning" ? 28 : 16,
        },
        aoe: { radius: 4 * power, aroundPlayer: entry.category === "lightning" },
        physics: { impulse: 11 * power, up: 3, falloff: true },
      };
    case "aura":
    case "hand":
    case "wisps":
      return {
        ...base,
        castTimeMs: 200,
        charge: { enabled: true, color, size: 0.06 },
        travel: { ...base.travel, mode: "none" },
        aoe: { radius: 2.5, aroundPlayer: true },
        physics: { impulse: 0, up: 0, falloff: false },
      };
    case "cloud":
      return {
        ...base,
        castTimeMs: 400,
        travel: { ...base.travel, mode: "directional", distance: 5, endAnchor: "ground" },
        ground: { enabled: true, color },
        aoe: { radius: 5 * power, aroundPlayer: false },
        physics: { impulse: 3, up: 0.5, falloff: true },
      };
    default:
      return base;
  }
}

/** Effective VFX profile for a skill: placement → catalog → derived default. */
export function vfxProfileForSkill(
  skillId: string,
  node: VfxSkillNode | null,
): SkillVfxProfile | null {
  const effectId = effectIdForSkill(skillId, node);
  let profile: SkillVfxProfile | null = null;
  if (effectId) {
    const entry = vfxCatalogById(effectId);
    if (entry) profile = vfxProfileForCatalogEntry(entry, node?.rank ?? 1);
  }
  if (!profile && node) profile = defaultVfxProfileForNode(node);
  const patch = placementVfxPatchFor(skillId);
  if (profile && patch) profile = applyVfxPatchToProfile(profile, patch);
  return profile;
}

/** Hand/aura catalog ids deployed on the caster as timed WorldVfxLayer attachments. */
export const PERSISTENT_VFX_IDS = new Set([
  "fire_aura",
  "fire_hand",
  "holy_hands",
  "arcane_hands",
  "arcane_swirl",
  "fire_wisps",
]);

export function isPersistentCatalogEffect(effectId: string): boolean {
  return PERSISTENT_VFX_IDS.has(effectId);
}