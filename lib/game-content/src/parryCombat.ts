// ── Parry combat constants (Danger Room timeline parity) ─────────────────────
//
// Tap block = parry (narrow window). Hold block = sustained guard. A successful
// parry negates the hit and staggers the attacker for PARRY_STUN_DURATION_S.

import { ANIM_BY_KEY } from "./animations";
import { isRangedApiWeapon } from "./attackChain";

export const PARRY_STUN_DURATION_S = 2.5;
/** Quick tap on block key counts as parry intent (ms). */
export const PARRY_TAP_MAX_MS = 220;
/** Hold longer than this activates sustained block instead of parry. */
export const BLOCK_HOLD_MIN_MS = 220;
/** Player parry pose stays "armed" this long after the tap (ms). */
export const PARRY_ARMED_MS = 320;

export type ParryStyle = "shield" | "weapon" | "magic";

const MAGIC_WEAPONS = new Set(["STAFF", "WAND", "TOME"]);

/** Baked clip path (no `.json`) for a parry one-shot. */
export function parryClipForStyle(style: ParryStyle): string {
  switch (style) {
    case "shield":
      return ANIM_BY_KEY.parry_shield?.baked ?? ANIM_BY_KEY.sword_block?.baked ?? "sword_shield/sword and shield block";
    case "magic":
      return ANIM_BY_KEY.parry_magic?.baked ?? ANIM_BY_KEY.magic_cast?.baked ?? "magic/standing 1h cast spell 01";
    default:
      return ANIM_BY_KEY.parry_weapon?.baked ?? ANIM_BY_KEY.sword_attack_b?.baked ?? "sword_shield/sword and shield attack (2)";
  }
}

/** Snappy playback — parry reads as a fast raise, not a full block loop. */
export function parryTimeScale(style: ParryStyle): number {
  return style === "magic" ? 2.2 : 1.75;
}

export function resolveParryStyle(
  apiWeaponId: string | null | undefined,
  hasShieldOffhand: boolean,
): ParryStyle {
  const id = apiWeaponId?.toUpperCase() ?? "";
  if (id === "SHIELD" || hasShieldOffhand) return "shield";
  if (MAGIC_WEAPONS.has(id)) return "magic";
  if (isRangedApiWeapon(id)) return "weapon";
  return "weapon";
}

/** Shadow Lunge training attack — mirrors the parry concept diagram. */
export const SHADOW_LUNGE = {
  id: "shadow_lunge",
  label: "Shadow Lunge",
  windup: 0.8,
  active: 0.3,
  recovery: 0.6,
  damage: "high" as const,
  unblockable: false,
  /** Parry window: late windup through early active (0.65–0.95s on a 1.7s swing). */
  parryStart: 0.65,
  parryEnd: 0.95,
  blockStart: 0.3,
  blockEnd: 1.2,
  dodgeStart: 0.3,
  dodgeEnd: 1.6,
};

export type AttackPhase = "idle" | "windup" | "active" | "recovery";

export function attackPhaseAt(elapsed: number, atk = SHADOW_LUNGE): AttackPhase {
  if (elapsed < 0) return "idle";
  if (elapsed < atk.windup) return "windup";
  if (elapsed < atk.windup + atk.active) return "active";
  if (elapsed < atk.windup + atk.active + atk.recovery) return "recovery";
  return "idle";
}

export function attackDuration(atk = SHADOW_LUNGE): number {
  return atk.windup + atk.active + atk.recovery;
}

/** True when a parry tap during `parryArmedUntil` should negate this swing. */
export function parryWindowOpen(elapsed: number, parryArmed: boolean, atk = SHADOW_LUNGE): boolean {
  if (!parryArmed) return false;
  return elapsed >= atk.parryStart && elapsed <= atk.parryEnd;
}

/** True when sustained block (hold) should absorb the swing (wider window than parry). */
export function blockWindowOpen(elapsed: number, blockActive: boolean, atk = SHADOW_LUNGE): boolean {
  if (!blockActive) return false;
  return elapsed >= atk.blockStart && elapsed <= atk.blockEnd;
}

/** Anime clash bounce + environmental impact tuning. */
export const CLASH_PHYSICS = {
  /** Parry: snappy separation impulse on the defender (player mass ~1). */
  parryPlayerBounce: 2.8,
  /** Parry: attacker flies back harder — the "anime recoil". */
  parryAttackerBounce: 7.2,
  /** Block: smaller separation — you held ground, less dramatic bounce. */
  blockPlayerBounce: 1.4,
  blockAttackerBounce: 4.2,
  /** Upward pop on clash so bodies lift off the floor briefly. */
  clashUpBias: 0.55,
  /** Stun on block is shorter than a perfect parry. */
  blockStunDurationS: 1.2,
  /** Wall slam: min horizontal speed (m/s) before a wall hit counts. */
  wallImpactMinSpeed: 3.5,
  /** Extra impulse applied into the wall on impact. */
  wallImpactBonus: 9.0,
  /** Ground slam: min downward speed when landing from air. */
  groundSlamMinVy: -5.5,
  /** AoE radius for the earthquake ring on slam. */
  groundSlamRadius: 2.4,
  /** Material flash duration for the clash blink (seconds). */
  blinkDurationS: 0.38,
  /** Visual squash/stretch peak on clash (scale offset). */
  clashSquash: 0.14,
} as const;

export type ClashKind = "parry" | "block" | "wall" | "ground";