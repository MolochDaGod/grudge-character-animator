// ── Light-attack chain (per-weapon body language) ────────────────────────────
//
// One player click advances exactly one step. Clicks during an active swing are
// ignored — no predictive buffer — so combos never auto-advance without input.
//
// Keys resolve through ANIM_BY_KEY → kebab baked paths staged in grudge-game.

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

// ── Family chains (distinct anim keys → distinct baked files when possible) ──

/** 1H sword — slash → thrust → cleave → finisher. */
const SWORD_CHAIN = ["slash", "attack1", "sword_attack_a", "finisher"];

/** Dagger — short hooks / punches, not long sword swings. */
const DAGGER_CHAIN = ["unarmed_hook", "unarmed_punch", "slash", "finisher"];

/** Spear / polearm — thrust first. */
const SPEAR_CHAIN = ["sword_attack_b", "slash", "attack1", "finisher"];

/** 1H blunt (mace) — smash cadence. */
const MACE_CHAIN = ["sword_attack_c", "attack3", "spin_low", "finisher"];

/** 2H blunt (hammer) — heavy overhead + smash. */
const HAMMER_CHAIN = ["sword_attack_c", "spin_low", "attack3", "finisher"];

/** Axe / greataxe — overhead chop family. */
const AXE_CHAIN = ["sword_attack_c", "slash", "spin_low", "finisher"];

/** Greatsword — wide cleaves. */
const GREATSWORD_CHAIN = ["sword_attack_a", "sword_attack_c", "spin_low", "finisher"];

/** Scythe — wide sweeps. */
const SCYTHE_CHAIN = ["spin_low", "sword_attack_a", "sword_attack_c", "finisher"];

/** Shield — bash / block, not blade combos. */
const SHIELD_CHAIN = ["torch_run", "sword_block", "finisher"];

/** Unarmed / dual — punch chain. */
const UNARMED_CHAIN = ["unarmed_punch", "unarmed_hook", "unarmed_punch", "finisher"];

/** Staff / wand / tome — bolt cast chain. */
const MAGIC_CHAIN = ["staffattack", "staffattack", "magic_cast", "finisher"];

/** Bow / crossbow — single shot. */
const BOW_CHAIN = ["bow_shot"];

/** Gun — fire (reload is a skill, not LMB). */
const GUN_CHAIN = ["rifle_fire"];

const PACK_MELEE_CHAIN: Partial<Record<AnimPackId, string[]>> = {
  sword_shield: SWORD_CHAIN,
  unarmed: UNARMED_CHAIN,
  longbow: BOW_CHAIN,
  rifle: GUN_CHAIN,
  pistol: GUN_CHAIN,
  magic: MAGIC_CHAIN,
  "2h_melee": GREATSWORD_CHAIN,
};

/**
 * Per-API-weapon light-attack chains.
 * Prefer weapon-family body language (thrust for spears, smash for hammers,
 * bolts for staves, fire for guns) over a one-size sword combo.
 */
const API_ATTACK_CHAIN: Partial<Record<ApiWeaponId, string[]>> = {
  SWORD: SWORD_CHAIN,
  DAGGER: DAGGER_CHAIN,
  MACE: MACE_CHAIN,
  SHIELD: SHIELD_CHAIN,
  SPEAR: SPEAR_CHAIN,
  GREATSWORD: GREATSWORD_CHAIN,
  AXE: AXE_CHAIN,
  GREATAXE: AXE_CHAIN,
  HAMMER: HAMMER_CHAIN,
  SCYTHE: SCYTHE_CHAIN,
  BOW: BOW_CHAIN,
  CROSSBOW: BOW_CHAIN,
  GUN: GUN_CHAIN,
  STAFF: MAGIC_CHAIN,
  WAND: MAGIC_CHAIN,
  TOME: MAGIC_CHAIN,
};

/** Catalog key for the shared finisher / air attack. */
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
export function attackChainMaxIndex(
  apiWeaponId: string | null | undefined,
  pack: AnimPackId,
): number {
  const keys = attackChainKeysForWeapon(apiWeaponId, pack);
  return Math.max(0, keys.length - 1);
}

/** Pack-only light-attack chain (no equipped API weapon). */
export function attackComboFor(pack: AnimPackId): string[] {
  return attackComboForWeapon(null, pack);
}

/** First-step light-attack catalog key for an API weapon (fallback for hot-swap). */
export function lightAttackKeyForApiWeapon(
  apiWeaponId: string | null | undefined,
  pack: AnimPackId = "unarmed",
): string {
  const keys = attackChainKeysForWeapon(apiWeaponId, pack);
  return keys[0] ?? "slash";
}
