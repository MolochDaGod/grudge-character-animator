// ── Light-attack chain (slash → attack1 → attack2 → attack3) ────────────────
//
// One player click advances exactly one step. Clicks during an active swing are
// ignored — no predictive buffer — so combos never auto-advance without input.

import type { ApiWeaponId } from "./apiWeaponMatrix";
import { ANIM_BY_KEY } from "./animations";
import type { AnimPackId } from "./animDefaults";

/** Canonical melee combo slot names (maps to ANIM_BY_KEY entries). */
export const MELEE_COMBO_SLOTS = ["slash", "attack1", "attack2", "attack3"] as const;
export type MeleeComboSlot = (typeof MELEE_COMBO_SLOTS)[number];

/** Ranged weapons fire a single shot per click (no multi-hit chain). */
export const RANGED_API_WEAPONS: ReadonlySet<ApiWeaponId> = new Set([
  "BOW",
  "CROSSBOW",
  "GUN",
]);

export function isRangedApiWeapon(apiWeaponId: string | null | undefined): boolean {
  if (!apiWeaponId) return false;
  return RANGED_API_WEAPONS.has(apiWeaponId.toUpperCase() as ApiWeaponId);
}

function keysToBaked(paths: string[]): string[] {
  const out: string[] = [];
  for (const k of paths) {
    const baked = ANIM_BY_KEY[k]?.baked;
    if (typeof baked === "string") out.push(baked);
  }
  return out;
}

/** Default 4-hit melee chain (slash → attack1 → attack2 → attack3). */
const MELEE_CHAIN_KEYS: Record<MeleeComboSlot, string> = {
  slash: "slash",
  attack1: "attack1",
  attack2: "attack2",
  attack3: "attack3",
};

const PACK_MELEE_CHAIN: Partial<Record<AnimPackId, string[]>> = {
  sword_shield: ["slash", "attack1", "attack2", "attack3"],
  unarmed: ["venom_attack_a", "venom_attack_b", "venom_attack_c", "venom_tentacles_a"],
  longbow: ["bow_shot"],
  magic: ["magic_cast", "venom_symbiote", "venom_tentacles_a", "attack3"],
};

/** Per-API-weapon overrides (melee = 4-step, ranged = single shot). */
const API_ATTACK_CHAIN: Partial<Record<ApiWeaponId, string[]>> = {
  SWORD: ["slash", "attack1", "attack2", "attack3"],
  GREATSWORD: ["slash", "attack2", "attack3", "attack3"],
  AXE: ["slash", "attack2", "attack1", "attack3"],
  GREATAXE: ["attack2", "attack3", "attack3", "attack3"],
  HAMMER: ["attack2", "attack3", "attack3", "attack3"],
  MACE: ["attack2", "attack3", "attack1", "attack3"],
  SPEAR: ["attack1", "attack2", "slash", "attack3"],
  DAGGER: ["slash", "attack2", "attack1", "attack3"],
  SHIELD: ["attack3", "attack1", "slash", "attack2"],
  SCYTHE: ["attack1", "attack2", "attack3", "attack3"],
  BOW: ["bow_shot"],
  CROSSBOW: ["bow_shot"],
  GUN: ["rifle_fire"],
  STAFF: ["magic_cast", "attack2", "attack3", "attack3"],
  WAND: ["magic_cast", "attack2", "attack3", "attack3"],
  TOME: ["magic_cast", "attack2", "attack3", "attack3"],
};

export function attackChainKeysForWeapon(
  apiWeaponId: string | null | undefined,
  pack: AnimPackId,
): string[] {
  if (apiWeaponId) {
    const api = API_ATTACK_CHAIN[apiWeaponId.toUpperCase() as ApiWeaponId];
    if (api?.length) return api;
  }
  const packChain = PACK_MELEE_CHAIN[pack];
  if (packChain?.length) return packChain;
  return MELEE_COMBO_SLOTS.map((s) => MELEE_CHAIN_KEYS[s]);
}

/** Baked clip paths for the equipped weapon's light-attack chain. */
export function attackComboForWeapon(
  apiWeaponId: string | null | undefined,
  pack: AnimPackId,
): string[] {
  return keysToBaked(attackChainKeysForWeapon(apiWeaponId, pack));
}

/** Max combo index (0-based); after this step further clicks replay the finisher. */
export function attackChainMaxIndex(apiWeaponId: string | null | undefined, pack: AnimPackId): number {
  const keys = attackChainKeysForWeapon(apiWeaponId, pack);
  return Math.max(0, keys.length - 1);
}

/** Pack-only light-attack chain (no equipped API weapon). */
export function attackComboFor(pack: AnimPackId): string[] {
  return attackComboForWeapon(null, pack);
}