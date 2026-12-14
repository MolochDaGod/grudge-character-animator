// ── Universal studio animation bank ───────────────────────────────────────────
//
// Stable gameplay roles → ANIM_LIBRARY keys (or well-known baked proxies).
// Every era (warlords / nexus / voxel / armada) and every character family
// (Grudge-6 races, Nexus/toon pipeline, Heavy/soldiers via retarget) reads this
// same bank. Do NOT fork per-era clip tables.
//
// Only references existing ANIM_LIBRARY keys / baked paths already used in-repo.

import { ANIM_BY_KEY } from "./animations";

/** High-level role buckets the studio / Spar AI / blend graph share. */
export type StudioAnimRole =
  | "idle"
  | "walk"
  | "run"
  | "sprint"
  | "strafe_l"
  | "strafe_r"
  | "jump"
  | "fall"
  | "land"
  | "dodge_f"
  | "dodge_b"
  | "dodge_l"
  | "dodge_r"
  | "attack_light"
  | "attack_heavy"
  | "block"
  | "parry"
  | "hit_flinch"
  | "hit_stagger"
  | "knockdown"
  | "getup"
  | "death"
  | "cast"
  | "cast_channel"
  | "ki_charge"
  | "emote_taunt"
  | "emote_wave"
  | "emote_dance"
  | "breathe";

export type StudioAnimFamily =
  | "locomotion"
  | "combat"
  | "casting"
  | "reactions"
  | "emotes"
  | "additive";

export interface StudioAnimBankEntry {
  role: StudioAnimRole;
  family: StudioAnimFamily;
  /** Preferred ANIM_LIBRARY key. */
  animKey: string;
  /** Fallback baked rel if key missing / unbaked. */
  bakedFallback: string;
  label: string;
  loop: boolean;
  /** True when clip is intended as additive overlay (flinch / breathe / aim). */
  additive?: boolean;
  /** Prefer upper-body overlay (attack-while-moving). */
  upperBody?: boolean;
  /** Root motion expected (dodge / knockdown). */
  rootMotion?: boolean;
}

/**
 * Canonical role bank. Keys must already exist in ANIM_LIBRARY where possible;
 * bakedFallback paths reuse staged / CDN-known clips only.
 */
export const STUDIO_ANIM_BANK: readonly StudioAnimBankEntry[] = [
  // ── Locomotion ────────────────────────────────────────────────────────────
  { role: "idle", family: "locomotion", animKey: "idle", bakedFallback: "locomotion/idle", label: "Idle", loop: true },
  { role: "walk", family: "locomotion", animKey: "walk", bakedFallback: "locomotion/walking", label: "Walk", loop: true },
  { role: "run", family: "locomotion", animKey: "run", bakedFallback: "locomotion/running", label: "Run", loop: true },
  { role: "sprint", family: "locomotion", animKey: "sprint", bakedFallback: "mixamo/locomotion/running", label: "Sprint", loop: true },
  { role: "strafe_l", family: "locomotion", animKey: "strafe_left", bakedFallback: "locomotion/left-strafe", label: "Strafe Left", loop: true },
  { role: "strafe_r", family: "locomotion", animKey: "strafe_right", bakedFallback: "locomotion/right-strafe", label: "Strafe Right", loop: true },
  { role: "jump", family: "locomotion", animKey: "jump", bakedFallback: "locomotion/jump", label: "Jump", loop: false, rootMotion: true },
  { role: "fall", family: "locomotion", animKey: "fall", bakedFallback: "locomotion/jump", label: "Fall", loop: true },
  { role: "land", family: "locomotion", animKey: "land_normal", bakedFallback: "magic/standing-land-to-standing-idle", label: "Land", loop: false },
  { role: "dodge_f", family: "locomotion", animKey: "dodge_fwd", bakedFallback: "locomotion/dodge_fwd", label: "Dodge Forward", loop: false, rootMotion: true },
  { role: "dodge_b", family: "locomotion", animKey: "dodge_back", bakedFallback: "locomotion/dodge_back", label: "Dodge Back", loop: false, rootMotion: true },
  { role: "dodge_l", family: "locomotion", animKey: "dodge_l", bakedFallback: "locomotion/dodge_l", label: "Dodge Left", loop: false, rootMotion: true },
  { role: "dodge_r", family: "locomotion", animKey: "dodge_r", bakedFallback: "locomotion/dodge_r", label: "Dodge Right", loop: false, rootMotion: true },

  // ── Combat ────────────────────────────────────────────────────────────────
  { role: "attack_light", family: "combat", animKey: "slash", bakedFallback: "sword_shield/sword-and-shield-slash", label: "Light Attack", loop: false, upperBody: true },
  { role: "attack_heavy", family: "combat", animKey: "sword_attack_c", bakedFallback: "sword_shield/sword-and-shield-attack", label: "Heavy Attack", loop: false },
  { role: "block", family: "combat", animKey: "sword_block", bakedFallback: "sword_shield/sword-and-shield-block", label: "Block", loop: false, upperBody: true },
  { role: "parry", family: "combat", animKey: "parry_weapon", bakedFallback: "sword_shield/sword-and-shield-attack", label: "Parry", loop: false, upperBody: true },

  // ── Reactions ─────────────────────────────────────────────────────────────
  { role: "hit_flinch", family: "reactions", animKey: "hit_knockback", bakedFallback: "rifle/hit-reaction", label: "Hit Flinch", loop: false, additive: true, upperBody: true },
  { role: "hit_stagger", family: "reactions", animKey: "hit_knockback", bakedFallback: "rifle/hit-reaction", label: "Hit Stagger", loop: false },
  // Knockdown / death / getup reuse staged hit + land proxies (no Marvel/Venom trees).
  { role: "knockdown", family: "reactions", animKey: "hit_knockback", bakedFallback: "rifle/hit-reaction", label: "Knockdown", loop: false, rootMotion: true },
  { role: "getup", family: "reactions", animKey: "land_normal", bakedFallback: "magic/standing-land-to-standing-idle", label: "Get Up", loop: false },
  { role: "death", family: "reactions", animKey: "hit_knockback", bakedFallback: "rifle/hit-reaction", label: "Death", loop: false, rootMotion: true },

  // ── Casting / ki ──────────────────────────────────────────────────────────
  { role: "cast", family: "casting", animKey: "magic_cast", bakedFallback: "magic/staffattack", label: "Cast", loop: false, upperBody: true },
  { role: "cast_channel", family: "casting", animKey: "cast_timer", bakedFallback: "locomotion/plant_seed", label: "Channel", loop: false },
  { role: "ki_charge", family: "casting", animKey: "cast_timer", bakedFallback: "locomotion/plant_seed", label: "Ki Charge", loop: false },

  // ── Emotes / additive ─────────────────────────────────────────────────────
  { role: "emote_taunt", family: "emotes", animKey: "idle_unarmed_fight", bakedFallback: "unarmed/fight_idle", label: "Taunt", loop: false },
  { role: "emote_wave", family: "emotes", animKey: "idle", bakedFallback: "locomotion/idle", label: "Wave", loop: false, upperBody: true },
  { role: "emote_dance", family: "emotes", animKey: "idle_2h_samurai", bakedFallback: "unarmed/fight_idle", label: "Dance", loop: true },
  { role: "breathe", family: "additive", animKey: "idle", bakedFallback: "locomotion/idle", label: "Breathing", loop: true, additive: true, upperBody: true },
] as const;

export const STUDIO_ANIM_BANK_BY_ROLE: Record<StudioAnimRole, StudioAnimBankEntry> =
  Object.fromEntries(STUDIO_ANIM_BANK.map((e) => [e.role, e])) as Record<
    StudioAnimRole,
    StudioAnimBankEntry
  >;

/**
 * Resolve a role to a baked clip path for studio / Spar / BlendLayer.
 * Prefer `bakedFallback` (staged kebab SSOT) so every era works without
 * Marvel/Venom or uploads-only trees; ANIM_LIBRARY key remains the catalog id.
 */
export function bakedForStudioRole(role: StudioAnimRole): string {
  const entry = STUDIO_ANIM_BANK_BY_ROLE[role];
  const fromLib = ANIM_BY_KEY[entry.animKey]?.baked;
  if (fromLib && !/^(marvel|venom)\//i.test(fromLib) && !fromLib.startsWith("uploads")) {
    return fromLib;
  }
  return entry.bakedFallback;
}

/** Anim key for a role (stable gameplay id). */
export function animKeyForStudioRole(role: StudioAnimRole): string {
  return STUDIO_ANIM_BANK_BY_ROLE[role].animKey;
}

export function studioBankByFamily(family: StudioAnimFamily): StudioAnimBankEntry[] {
  return STUDIO_ANIM_BANK.filter((e) => e.family === family);
}

/** Every role every character must support (validator / Spar coverage). */
export const REQUIRED_STUDIO_ROLES: readonly StudioAnimRole[] = STUDIO_ANIM_BANK.map(
  (e) => e.role,
);

/** Pack-agnostic light/heavy attack openers used by Spar AI combo selection. */
export const SPAR_COMBO_ROLES: readonly StudioAnimRole[] = [
  "attack_light",
  "attack_heavy",
  "cast",
];
