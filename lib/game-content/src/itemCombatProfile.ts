// ── Item combat profiles (weapons, harvest tools, build hammer) ───────────────
//
// Data-driven anim sets, hand grips, hit volumes, and impact windows for the
// Warlords character viewer (+ shared /world consumers). Viewer CombatRig reads
// these instead of hardcoding tip-vs-sphere forever.
//
// Hit volumes attach in weapon-local space at the striking part (blade/head/tip).
// Impact windows are normalized clip times [0..1]; the volume is only live inside
// that window. Projectile weapons use a tip spawn point (sphere radius 0).

import type { WeaponType } from "./index";
import { WEAPON_ATTACK_ANIM, ANIM_BY_KEY } from "./animations";

/** Geometric hit volume parented to the weapon tip / edge. */
export type HitVolumeShape = "capsule" | "box" | "sphere" | "spawn";

export interface HitVolumeSpec {
  shape: HitVolumeShape;
  /**
   * Capsule half-length along the edge axis toward the grip (meters), or box
   * half-extents [x,y,z], or sphere radius. Spawn uses radius as muzzle pad.
   */
  size: number | [number, number, number];
  /** Radius for capsule / spawn (meters). Ignored for box. */
  radius?: number;
  /** Local offset from auto tip (meters) — nudge the volume onto the edge. */
  tipOffset?: [number, number, number];
}

/** Normalized clip time window when the hit volume is armed. */
export interface ImpactWindow {
  /** Inclusive start (0..1 of clip duration). */
  start: number;
  /** Exclusive end (0..1). */
  end: number;
}

/** Stable anim keys (ANIM_LIBRARY) for ready / attack / tool swing. */
export interface ItemAnimSet {
  idleKey: string;
  /** Primary light attacks in priority order (first with a baked path wins). */
  attackKeys: string[];
  /** Harvest / build strike key when this item is used as a tool. */
  workKey?: string;
}

export interface ItemGripSpec {
  posOffset: [number, number, number];
  rotOffset: [number, number, number];
  lhPosOffset?: [number, number, number];
  lhRotOffset?: [number, number, number];
}

export interface ItemCombatProfile {
  id: string;
  label: string;
  /** Mesh weapon family (viewer WeaponType) or tool category. */
  type: WeaponType;
  anims: ItemAnimSet;
  grip: ItemGripSpec;
  hitVolume: HitVolumeSpec;
  impact: ImpactWindow;
  /**
   * Soft face-target: max yaw degrees the character may turn toward the aim
   * point before the swing (viewer applies a damped yaw on the root).
   */
  faceTargetMaxYawDeg: number;
  faceTargetTurnRate: number;
  /** Contact radius used for harvest/build hit probes (m). */
  contactRadius: number;
}

function grip(
  pos: [number, number, number] = [0, 0, 0],
  rot: [number, number, number] = [0, 0, 0],
  lh?: { pos: [number, number, number]; rot: [number, number, number] },
): ItemGripSpec {
  return {
    posOffset: pos,
    rotOffset: rot,
    ...(lh
      ? { lhPosOffset: lh.pos, lhRotOffset: lh.rot }
      : {}),
  };
}

function capsule(
  length: number,
  radius: number,
  impact: ImpactWindow,
  extras: Partial<ItemCombatProfile> = {},
): Pick<ItemCombatProfile, "hitVolume" | "impact" | "contactRadius"> &
  Partial<ItemCombatProfile> {
  return {
    hitVolume: { shape: "capsule", size: length, radius },
    impact,
    contactRadius: radius,
    ...extras,
  };
}

/** Default face-target tuning shared by melee. */
const FACE = { faceTargetMaxYawDeg: 75, faceTargetTurnRate: 10 } as const;

/**
 * Profiles keyed by viewer weapon `type` (and a few tool/special ids).
 * Greatsword / greataxe share sword/axe families with longer volumes.
 */
export const ITEM_COMBAT_BY_TYPE: Record<WeaponType, ItemCombatProfile> = {
  dagger: {
    id: "weapon.dagger",
    label: "Dagger",
    type: "dagger",
    anims: {
      idleKey: "idle",
      attackKeys: ["unarmed_hook", "sword_attack_b", "sword_attack_a"],
    },
    grip: grip([0, 0.02, 0.01], [0, 0, -8]),
    ...capsule(0.28, 0.04, { start: 0.28, end: 0.55 }),
    ...FACE,
  },
  sword: {
    id: "weapon.sword",
    label: "Sword",
    type: "sword",
    anims: {
      idleKey: "idle_shield",
      attackKeys: ["sword_combo_finisher", "sword_attack_a", "sword_attack_b"],
    },
    // Slight forward + roll so the blade clears the wrist and follows the slash.
    grip: grip([0.01, 0.04, 0.02], [-5, 0, -12]),
    ...capsule(0.55, 0.055, { start: 0.22, end: 0.72 }),
    ...FACE,
  },
  axe: {
    id: "weapon.axe",
    label: "Axe",
    type: "axe",
    anims: {
      idleKey: "idle",
      attackKeys: ["sword_attack_c", "sword_combo_finisher", "sword_attack_a"],
    },
    grip: grip([0.02, 0.05, 0.01], [-8, 5, -15]),
    ...capsule(0.48, 0.07, { start: 0.35, end: 0.62 }),
    ...FACE,
  },
  hammer: {
    id: "weapon.hammer",
    label: "War Hammer",
    type: "hammer",
    anims: {
      idleKey: "idle",
      attackKeys: ["sword_attack_c", "finisher", "sword_combo_finisher"],
    },
    grip: grip([0.02, 0.06, 0], [-10, 0, -10]),
    // Short wide contact — blunt head.
    ...capsule(0.22, 0.11, { start: 0.4, end: 0.65 }),
    ...FACE,
  },
  mace: {
    id: "weapon.mace",
    label: "Mace",
    type: "mace",
    anims: {
      idleKey: "idle",
      attackKeys: ["sword_attack_c", "sword_attack_a"],
    },
    grip: grip([0.02, 0.05, 0], [-8, 0, -10]),
    ...capsule(0.26, 0.1, { start: 0.38, end: 0.62 }),
    ...FACE,
  },
  spear: {
    id: "weapon.spear",
    label: "Spear / Polearm",
    type: "spear",
    anims: {
      idleKey: "idle",
      attackKeys: ["sword_attack_b", "sword_dash_attack", "sword_attack_a"],
    },
    grip: grip(
      [0.02, 0.08, 0.04],
      [-15, 0, 0],
      { pos: [0, 0.14, 0.02], rot: [-10, 0, 0] },
    ),
    // Long narrow thrust capsule.
    ...capsule(0.95, 0.035, { start: 0.32, end: 0.55 }),
    ...FACE,
  },
  staff: {
    id: "weapon.staff",
    label: "Staff / Wand",
    type: "staff",
    anims: {
      idleKey: "magic_idle",
      attackKeys: ["staffattack", "magic_cast", "magic_cast_2h"],
    },
    grip: grip(
      [0.02, 0.1, 0.02],
      [-20, 0, 0],
      { pos: [0, 0.12, 0.02], rot: [-15, 0, 0] },
    ),
    hitVolume: { shape: "spawn", size: 0.06, radius: 0.06 },
    impact: { start: 0.28, end: 0.5 },
    contactRadius: 0.08,
    faceTargetMaxYawDeg: 90,
    faceTargetTurnRate: 12,
  },
  bow: {
    id: "weapon.bow",
    label: "Bow",
    type: "bow",
    anims: {
      idleKey: "bow_idle",
      attackKeys: ["bow_shot", "bow_overdraw", "bow_draw"],
    },
    grip: grip(
      [0.02, 0.06, 0.04],
      [0, 90, 0],
      { pos: [0, 0.1, 0.02], rot: [0, 0, 0] },
    ),
    hitVolume: { shape: "spawn", size: 0.05, radius: 0.05 },
    impact: { start: 0.45, end: 0.7 },
    contactRadius: 0.06,
    faceTargetMaxYawDeg: 95,
    faceTargetTurnRate: 14,
  },
  shield: {
    id: "weapon.shield",
    label: "Shield",
    type: "shield",
    anims: {
      idleKey: "idle_shield",
      attackKeys: ["torch_run", "shield_bash", "sword_block"],
    },
    grip: grip([-0.04, 0.05, 0.06], [0, 0, 15]),
    hitVolume: { shape: "box", size: [0.28, 0.36, 0.08] },
    impact: { start: 0.25, end: 0.55 },
    contactRadius: 0.2,
    ...FACE,
  },
  pick: {
    id: "weapon.pick",
    label: "Pick",
    type: "pick",
    anims: {
      idleKey: "idle",
      attackKeys: ["sword_attack_c", "sword_attack_a"],
      workKey: "sword_attack_c",
    },
    grip: grip([0.02, 0.05, 0.01], [-12, 5, -12]),
    ...capsule(0.35, 0.06, { start: 0.35, end: 0.6 }),
    ...FACE,
  },
  fishing: {
    id: "weapon.fishing",
    label: "Fishing Rod",
    type: "fishing",
    anims: {
      idleKey: "fishing_idle",
      attackKeys: ["fishing_cast", "throw_overhand"],
      workKey: "fishing_cast",
    },
    grip: grip([0.02, 0.08, 0.02], [-25, 0, 0]),
    hitVolume: { shape: "spawn", size: 0.05, radius: 0.05 },
    impact: { start: 0.4, end: 0.7 },
    contactRadius: 0.08,
    faceTargetMaxYawDeg: 60,
    faceTargetTurnRate: 8,
  },
  other: {
    id: "weapon.other",
    label: "Other / Unarmed",
    type: "other",
    anims: {
      idleKey: "idle",
      attackKeys: ["unarmed_punch", "unarmed_hook", "unarmed_spin"],
      workKey: "plant_seed",
    },
    grip: grip(),
    ...capsule(0.2, 0.06, { start: 0.3, end: 0.55 }),
    ...FACE,
  },
};

/** Greatsword — longer blade than 1H sword (same type family, override id). */
export const GREATSWORD_PROFILE: ItemCombatProfile = {
  ...ITEM_COMBAT_BY_TYPE.sword,
  id: "weapon.greatsword",
  label: "Greatsword",
  anims: {
    idleKey: "idle",
    attackKeys: ["finisher", "sword_attack_c", "sword_attack_a"],
  },
  grip: grip(
    [0.02, 0.06, 0.03],
    [-8, 0, -15],
    { pos: [0, 0.14, 0.02], rot: [-5, 0, -10] },
  ),
  hitVolume: { shape: "capsule", size: 0.85, radius: 0.06 },
  impact: { start: 0.32, end: 0.6 },
  contactRadius: 0.07,
};

/** Build hammer — placeable / construction strike (not the combat warhammer). */
export const BUILD_HAMMER_PROFILE: ItemCombatProfile = {
  id: "tool.build_hammer",
  label: "Build Hammer",
  type: "hammer",
  anims: {
    idleKey: "idle",
    attackKeys: ["sword_attack_c"],
    workKey: "sword_attack_c",
  },
  grip: grip([0.02, 0.05, 0], [-10, 0, -8]),
  hitVolume: { shape: "capsule", size: 0.2, radius: 0.1 },
  impact: { start: 0.38, end: 0.62 },
  contactRadius: 0.12,
  faceTargetMaxYawDeg: 70,
  faceTargetTurnRate: 10,
};

/** Harvest / build tool overrides keyed by tool id. */
export const TOOL_COMBAT_BY_ID: Record<string, ItemCombatProfile> = {
  "tool.pickaxe": {
    ...ITEM_COMBAT_BY_TYPE.pick,
    id: "tool.pickaxe",
    label: "Pickaxe",
    anims: {
      idleKey: "idle",
      attackKeys: ["sword_attack_c"],
      workKey: "sword_attack_c",
    },
  },
  "tool.axe": {
    ...ITEM_COMBAT_BY_TYPE.axe,
    id: "tool.axe",
    label: "Felling Axe",
    anims: {
      idleKey: "idle",
      attackKeys: ["sword_attack_c", "sword_attack_a"],
      workKey: "sword_attack_c",
    },
  },
  "tool.sickle": {
    ...ITEM_COMBAT_BY_TYPE.other,
    id: "tool.sickle",
    label: "Sickle",
    type: "other",
    anims: {
      idleKey: "idle",
      attackKeys: ["sword_attack_a", "unarmed_hook"],
      workKey: "sword_attack_a",
    },
    hitVolume: { shape: "capsule", size: 0.32, radius: 0.045 },
    impact: { start: 0.3, end: 0.55 },
  },
  "tool.hoe": {
    ...ITEM_COMBAT_BY_TYPE.other,
    id: "tool.hoe",
    label: "Hoe",
    anims: {
      idleKey: "idle",
      attackKeys: ["plant_seed"],
      workKey: "plant_seed",
    },
    hitVolume: { shape: "capsule", size: 0.3, radius: 0.05 },
    impact: { start: 0.35, end: 0.7 },
  },
  "tool.watering_can": {
    ...ITEM_COMBAT_BY_TYPE.other,
    id: "tool.watering_can",
    label: "Watering Can",
    anims: {
      idleKey: "idle",
      attackKeys: ["plant_seed"],
      workKey: "plant_seed",
    },
    hitVolume: { shape: "spawn", size: 0.08, radius: 0.08 },
    impact: { start: 0.3, end: 0.8 },
  },
  "tool.fishingrod": {
    ...ITEM_COMBAT_BY_TYPE.fishing,
    id: "tool.fishingrod",
    label: "Fishing Rod",
  },
  "tool.build_hammer": BUILD_HAMMER_PROFILE,
  "tool.bandage": {
    ...ITEM_COMBAT_BY_TYPE.other,
    id: "tool.bandage",
    label: "Bandage",
    anims: {
      idleKey: "idle",
      attackKeys: ["apply_bandage", "plant_seed"],
      workKey: "apply_bandage",
    },
    hitVolume: { shape: "sphere", size: 0.08 },
    impact: { start: 0.2, end: 0.9 },
    contactRadius: 0.1,
  },
};

export function itemCombatForWeaponType(type: WeaponType): ItemCombatProfile {
  return ITEM_COMBAT_BY_TYPE[type] ?? ITEM_COMBAT_BY_TYPE.other;
}

export function itemCombatForToolId(toolId: string): ItemCombatProfile {
  return TOOL_COMBAT_BY_ID[toolId] ?? BUILD_HAMMER_PROFILE;
}

/** True when normalized clip progress (0..1) is inside the impact window. */
export function impactWindowActive(
  progress01: number,
  window: ImpactWindow,
): boolean {
  const t = Math.min(1, Math.max(0, progress01));
  return t >= window.start && t < window.end;
}

/** First attack anim key that has a baked path. */
export function resolveAttackAnimKey(profile: ItemCombatProfile): string {
  for (const k of profile.anims.attackKeys) {
    if (ANIM_BY_KEY[k]?.baked) return k;
  }
  return profile.anims.attackKeys[0] ?? WEAPON_ATTACK_ANIM.other ?? "unarmed_hook";
}

/** Work / harvest key with bake fallback to first attack. */
export function resolveWorkAnimKey(profile: ItemCombatProfile): string {
  if (profile.anims.workKey && ANIM_BY_KEY[profile.anims.workKey]?.baked) {
    return profile.anims.workKey;
  }
  return resolveAttackAnimKey(profile);
}

/** Capsule length (m) for hit volume — 0 when not a capsule. */
export function hitVolumeLength(v: HitVolumeSpec): number {
  if (v.shape === "capsule") return typeof v.size === "number" ? v.size : v.size[1];
  if (v.shape === "sphere" || v.shape === "spawn") {
    return 0;
  }
  return typeof v.size === "number" ? v.size : v.size[2];
}

export function hitVolumeRadius(v: HitVolumeSpec): number {
  if (v.shape === "box") {
    const s = v.size;
    if (typeof s === "number") return s;
    return Math.max(s[0], s[1], s[2]) * 0.5;
  }
  if (typeof v.radius === "number") return v.radius;
  return typeof v.size === "number" ? v.size : 0.05;
}
