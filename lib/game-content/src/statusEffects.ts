// ── Status effects: buffs/debuffs on speed, recovery, combat (headless) ───────
//
// Stackable timed modifiers that feed VitalsModifiers + combat resolveAttack.
// Pure data + tick; no React/Three.

import type { VitalsModifiers } from "./resourceVitals";

export type StatusId =
  | "haste"
  | "slow"
  | "exhaust"
  | "regen_boost"
  | "bleed"
  | "burn"
  | "chill"
  | "stun"
  | "shield"
  | "iron_skin"
  | "adrenaline"
  | "poison";

export interface StatusDef {
  id: StatusId;
  label: string;
  /** Max stacks (1 = unique). */
  maxStacks: number;
  /**
   * Per-stack modifiers applied while active.
   * moveSpeedMult stacks multiplicatively across different ids, additively for stacks.
   */
  perStack: {
    moveSpeedMult?: number;
    recoveryMult?: number;
    staminaCostMult?: number;
    manaCostMult?: number;
    damageTakenMult?: number;
    /** Flat DPS as % of max health per second (bleed/burn/poison). */
    dotHpPerSecPct?: number;
    /** Attack speed bonus as fraction (0.2 = +20%). */
    attackSpeedBonus?: number;
  };
  /** Default duration when applied without override. */
  defaultDuration: number;
}

export const STATUS_DEFS: Record<StatusId, StatusDef> = {
  haste: {
    id: "haste",
    label: "Haste",
    maxStacks: 1,
    perStack: { moveSpeedMult: 1.18, attackSpeedBonus: 0.15, recoveryMult: 1.1 },
    defaultDuration: 6,
  },
  slow: {
    id: "slow",
    label: "Slow",
    maxStacks: 3,
    perStack: { moveSpeedMult: 0.85, recoveryMult: 0.92 },
    defaultDuration: 4,
  },
  exhaust: {
    id: "exhaust",
    label: "Exhaustion",
    maxStacks: 1,
    perStack: { staminaCostMult: 1.35, recoveryMult: 0.7, moveSpeedMult: 0.9 },
    defaultDuration: 5,
  },
  regen_boost: {
    id: "regen_boost",
    label: "Second Wind",
    maxStacks: 1,
    perStack: { recoveryMult: 1.6 },
    defaultDuration: 8,
  },
  bleed: {
    id: "bleed",
    label: "Bleed",
    maxStacks: 5,
    perStack: { dotHpPerSecPct: 0.012, recoveryMult: 0.95 },
    defaultDuration: 5,
  },
  burn: {
    id: "burn",
    label: "Burn",
    maxStacks: 3,
    perStack: { dotHpPerSecPct: 0.018 },
    defaultDuration: 4,
  },
  chill: {
    id: "chill",
    label: "Chill",
    maxStacks: 3,
    perStack: { moveSpeedMult: 0.88, attackSpeedBonus: -0.08 },
    defaultDuration: 3.5,
  },
  stun: {
    id: "stun",
    label: "Stun",
    maxStacks: 1,
    perStack: { moveSpeedMult: 0, attackSpeedBonus: -1 },
    defaultDuration: 1.2,
  },
  shield: {
    id: "shield",
    label: "Barrier",
    maxStacks: 1,
    perStack: { damageTakenMult: 0.75 },
    defaultDuration: 5,
  },
  iron_skin: {
    id: "iron_skin",
    label: "Iron Skin",
    maxStacks: 1,
    perStack: { damageTakenMult: 0.65, moveSpeedMult: 0.92 },
    defaultDuration: 6,
  },
  adrenaline: {
    id: "adrenaline",
    label: "Adrenaline",
    maxStacks: 1,
    perStack: {
      attackSpeedBonus: 0.4,
      moveSpeedMult: 1.1,
      staminaCostMult: 0.85,
      recoveryMult: 1.15,
    },
    defaultDuration: 4,
  },
  poison: {
    id: "poison",
    label: "Poison",
    maxStacks: 4,
    perStack: { dotHpPerSecPct: 0.01, recoveryMult: 0.85 },
    defaultDuration: 6,
  },
};

export interface ActiveStatus {
  id: StatusId;
  stacks: number;
  /** Seconds remaining. */
  remaining: number;
}

export interface StatusBoard {
  effects: ActiveStatus[];
}

export function createStatusBoard(): StatusBoard {
  return { effects: [] };
}

/**
 * Apply or refresh a status. Stacks up to maxStacks; duration refreshes on reapply.
 */
export function applyStatus(
  board: StatusBoard,
  id: StatusId,
  opts: { duration?: number; stacks?: number } = {},
): void {
  const def = STATUS_DEFS[id];
  if (!def) return;
  const duration = opts.duration ?? def.defaultDuration;
  const addStacks = Math.max(1, opts.stacks ?? 1);
  const existing = board.effects.find((e) => e.id === id);
  if (existing) {
    existing.stacks = Math.min(def.maxStacks, existing.stacks + addStacks);
    existing.remaining = Math.max(existing.remaining, duration);
    return;
  }
  board.effects.push({
    id,
    stacks: Math.min(def.maxStacks, addStacks),
    remaining: duration,
  });
}

/** Remove a status by id. */
export function clearStatus(board: StatusBoard, id: StatusId): void {
  board.effects = board.effects.filter((e) => e.id !== id);
}

/** Tick durations; remove expired. Returns list of expired ids. */
export function tickStatuses(board: StatusBoard, dt: number): StatusId[] {
  if (dt <= 0) return [];
  const expired: StatusId[] = [];
  for (const e of board.effects) {
    e.remaining -= dt;
    if (e.remaining <= 0) expired.push(e.id);
  }
  if (expired.length) {
    board.effects = board.effects.filter((e) => e.remaining > 0);
  }
  return expired;
}

/**
 * Aggregate board → VitalsModifiers for resourceVitals + movement.
 * Multiplicative for move/recovery/cost; additive for attackSpeedBonus (returned separate).
 */
export function aggregateStatusModifiers(board: StatusBoard): VitalsModifiers & {
  attackSpeedBonus: number;
  /** Total DoT as fraction of max HP per second. */
  dotHpPerSecPct: number;
  /** True if stun (or moveSpeedMult collapsed to 0). */
  hardCc: boolean;
} {
  let move = 1;
  let recovery = 1;
  let stamCost = 1;
  let manaCost = 1;
  let dmgTaken = 1;
  let attackSpeedBonus = 0;
  let dotHpPerSecPct = 0;
  let hardCc = false;

  for (const e of board.effects) {
    const def = STATUS_DEFS[e.id];
    if (!def) continue;
    const s = e.stacks;
    const p = def.perStack;
    if (p.moveSpeedMult != null) {
      // Stack: each stack multiplies (slow^stacks).
      move *= Math.pow(p.moveSpeedMult, s);
    }
    if (p.recoveryMult != null) recovery *= Math.pow(p.recoveryMult, s);
    if (p.staminaCostMult != null) stamCost *= Math.pow(p.staminaCostMult, s);
    if (p.manaCostMult != null) manaCost *= Math.pow(p.manaCostMult, s);
    if (p.damageTakenMult != null) dmgTaken *= Math.pow(p.damageTakenMult, s);
    if (p.attackSpeedBonus != null) attackSpeedBonus += p.attackSpeedBonus * s;
    if (p.dotHpPerSecPct != null) dotHpPerSecPct += p.dotHpPerSecPct * s;
  }

  if (move <= 0.001) {
    hardCc = true;
    move = 0;
  }

  return {
    moveSpeedMult: move,
    recoveryMult: recovery,
    staminaCostMult: stamCost,
    manaCostMult: manaCost,
    damageTakenMult: dmgTaken,
    attackSpeedBonus,
    dotHpPerSecPct,
    hardCc,
  };
}

/**
 * Apply DoT from status board for one frame.
 * Returns health lost (caller applies via applyDamage / direct health subtract).
 */
export function statusDotDamage(
  board: StatusBoard,
  maxHealth: number,
  dt: number,
): number {
  const agg = aggregateStatusModifiers(board);
  if (agg.dotHpPerSecPct <= 0 || dt <= 0) return 0;
  return maxHealth * agg.dotHpPerSecPct * dt;
}

/** Map common skill / effect id substrings → status applications. */
export function statusesFromSkillHint(
  skillId: string,
  description = "",
): Array<{ id: StatusId; duration?: number; stacks?: number }> {
  const hay = `${skillId} ${description}`.toLowerCase();
  const out: Array<{ id: StatusId; duration?: number; stacks?: number }> = [];
  if (/bleed|rending|blood/.test(hay)) out.push({ id: "bleed", stacks: 1 });
  if (/burn|fire|flame|ignit/.test(hay)) out.push({ id: "burn", stacks: 1 });
  if (/chill|frost|ice|slow/.test(hay)) out.push({ id: "chill", stacks: 1 });
  if (/poison|venom|toxic/.test(hay)) out.push({ id: "poison", stacks: 1 });
  if (/stun|bash|skull/.test(hay)) out.push({ id: "stun", duration: 1.0 });
  if (/haste|adrenaline|surge|attack speed/.test(hay)) out.push({ id: "adrenaline" });
  if (/iron.?skin|grudge|barrier|ward|shield/.test(hay) && /reduc|defense|protect/.test(hay)) {
    out.push({ id: "iron_skin" });
  }
  if (/regen|second.?wind|recover/.test(hay)) out.push({ id: "regen_boost" });
  return out;
}
