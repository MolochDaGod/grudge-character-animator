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

// 1H sword / shield — slash family (Mixamo sword_shield + 1H combo) then finisher.
const SIMPLE_1H_SLASH = [
  "slash",
  "attack1",
  "sword_attack_a",
  "finisher",
];

// Dagger — short stabs / light slashes (avoid long 4.5s sword combo as step 1).
const DAGGER_CHAIN = ["sword_attack_b", "slash", "attack1", "finisher"];

// Spear / polearm — thrust first, then slash / lunge, then finisher.
const SPEAR_CHAIN = ["sword_attack_b", "sword_attack_a", "spin_low", "finisher"];

// Blunt 1H (mace) — overhead / smash cadence.
const MACE_CHAIN = ["sword_attack_c", "attack2", "spin_low", "finisher"];

// Shield — bash body, not blade combos.
const SHIELD_CHAIN = ["torch_run", "sword_block", "finisher"];

const PACK_MELEE_CHAIN: Partial<Record<AnimPackId, string[]>> = {
  sword_shield: SIMPLE_1H_SLASH,
  unarmed: ["venom_attack_a", "venom_attack_b", "venom_attack_c", "finisher"],
  longbow: ["bow_shot"],
  magic: ["staffattack", "staffattack", "magic_cast", "finisher"],
};

/**
 * Per-API-weapon light-attack chains.
 * Prefer weapon-family body language from the catalog (thrust for spears, short
 * stabs for daggers, overhead for hammers/axes) over a one-size sword combo.
 */
const API_ATTACK_CHAIN: Partial<Record<ApiWeaponId, string[]>> = {
  SWORD: SIMPLE_1H_SLASH,
  DAGGER: DAGGER_CHAIN,
  MACE: MACE_CHAIN,
  SHIELD: SHIELD_CHAIN,
  SPEAR: SPEAR_CHAIN,
  // 2H / heavy — wide arcs + finisher.
  GREATSWORD: ["sword_attack_a", "sword_attack_c", "spin_low", "finisher"],
  AXE: ["sword_attack_c", "spin_low", "sword_attack_a", "finisher"],
  GREATAXE: ["sword_attack_c", "spin_low", "sword_attack_a", "finisher"],
  HAMMER: ["sword_attack_c", "spin_low", "attack3", "finisher"],
  // Scythe — long sweeps (spin + slash), not short sword stabs.
  SCYTHE: ["spin_low", "sword_attack_a", "sword_attack_c", "finisher"],
  BOW: ["bow_shot"],
  CROSSBOW: ["bow_shot"],
  GUN: ["rifle_fire"],
  // Staff bolt pose for light hits; magic_cast variety then finisher.
  STAFF: ["staffattack", "staffattack", "magic_cast", "finisher"],
  WAND: ["staffattack", "staffattack", "magic_cast", "finisher"],
  TOME: ["staffattack", "staffattack", "magic_cast", "finisher"],
};

/** Catalog key for the shared ~2.33s finisher / air attack. */
export const FINISHER_CHAIN_KEY = "finisher";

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