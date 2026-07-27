// ── Vitals: health / stamina / mana pools + regen (headless-testable) ────────
//
// Pure resource accounting driven by characterStats StatBlock. Runtimes tick
// this once per frame with dt; UI and combat only read/write through these helpers.
//
// Best practices:
//   • Never go below 0 or above max without explicit overheal flags.
//   • Ability costs fail closed (return false) when insufficient resource.
//   • Regen pauses while recent spend is on a short recovery delay (stamina).
//   • Speed / recovery multipliers come from statusEffects (applied externally).

import type { StatBlock } from "./characterStats";

export type ResourceKind = "health" | "stamina" | "mana";

export interface VitalsState {
  health: number;
  stamina: number;
  mana: number;
  maxHealth: number;
  maxStamina: number;
  maxMana: number;
  /** Seconds remaining where stamina regen is suppressed after a spend. */
  staminaRecoveryDelay: number;
  /** Seconds remaining where mana regen is suppressed after a cast. */
  manaRecoveryDelay: number;
}

export interface VitalsConfig {
  /** Base health regen /s from stats (before status mult). */
  healthRegen: number;
  staminaRegen: number;
  manaRegen: number;
  /**
   * After spending stamina, wait this many seconds before regen resumes.
   * Prevents infinite sprint spam feeling. Default 0.65s.
   */
  staminaRecoveryDelayOnSpend?: number;
  /** After spending mana, delay before mana regen. Default 0.35s. */
  manaRecoveryDelayOnSpend?: number;
  /**
   * Out-of-combat regen multiplier (when not recently hit). Default 1.35.
   * Combat callers pass inCombat=true to use 1.0.
   */
  oocRegenMult?: number;
}

export interface VitalsModifiers {
  /** Multiplier on movement (from status: haste/slow). Default 1. */
  moveSpeedMult?: number;
  /** Multiplier on all regen rates. Default 1. */
  recoveryMult?: number;
  /** Multiplier on stamina costs (Endurance abilityCost inverse). Default 1. */
  staminaCostMult?: number;
  /** Multiplier on mana costs. Default 1. */
  manaCostMult?: number;
  /** Incoming damage mult (1 = normal, 0.8 = 20% DR). */
  damageTakenMult?: number;
}

export interface SpendCost {
  stamina?: number;
  mana?: number;
  health?: number;
}

/** Build vitals from a calculated StatBlock (attribute engine). */
export function vitalsFromStats(stats: StatBlock): VitalsState {
  const maxHealth = Math.max(1, Math.floor(stats.health || BASE_HEALTH));
  const maxStamina = Math.max(1, Math.floor(stats.stamina || BASE_STAMINA));
  const maxMana = Math.max(1, Math.floor(stats.mana || BASE_MANA));
  return {
    health: maxHealth,
    stamina: maxStamina,
    mana: maxMana,
    maxHealth,
    maxStamina,
    maxMana,
    staminaRecoveryDelay: 0,
    manaRecoveryDelay: 0,
  };
}

export const BASE_HEALTH = 250;
export const BASE_STAMINA = 100;
export const BASE_MANA = 100;

/** Default regen rates if stats omit regen keys. */
export function vitalsConfigFromStats(stats: StatBlock): VitalsConfig {
  return {
    healthRegen: Math.max(0, stats.healthRegen ?? 0.5),
    // Stamina recovers faster than health — combat feel.
    staminaRegen: Math.max(0, (stats.stamina ?? 100) * 0.12 + (stats.healthRegen ?? 0) * 2),
    manaRegen: Math.max(0, stats.manaRegen ?? 1.2),
    staminaRecoveryDelayOnSpend: 0.65,
    manaRecoveryDelayOnSpend: 0.35,
    oocRegenMult: 1.35,
  };
}

/**
 * Effective move speed scale from stats + modifiers.
 * stats.movementSpeed is a percentage (e.g. 15 = +15%).
 */
export function moveSpeedScale(
  stats: StatBlock,
  mods: VitalsModifiers = {},
): number {
  const fromStats = 1 + (stats.movementSpeed ?? 0) / 100;
  const fromStatus = mods.moveSpeedMult ?? 1;
  return Math.max(0.15, fromStats * fromStatus);
}

/**
 * Attack / cast speed scale from stats (percentage).
 */
export function actionSpeedScale(stats: StatBlock, mods: VitalsModifiers = {}): number {
  const fromStats = 1 + (stats.attackSpeed ?? 0) / 100;
  // Recovery mult slightly speeds GCD recovery when buffed.
  const rec = 1 + ((mods.recoveryMult ?? 1) - 1) * 0.35;
  return Math.max(0.4, fromStats * rec);
}

/** True if the pool can afford the cost (after cost multipliers). */
export function canAfford(
  vitals: VitalsState,
  cost: SpendCost,
  mods: VitalsModifiers = {},
): boolean {
  const st = (cost.stamina ?? 0) * (mods.staminaCostMult ?? 1);
  const mn = (cost.mana ?? 0) * (mods.manaCostMult ?? 1);
  const hp = cost.health ?? 0;
  if (st > vitals.stamina + 1e-6) return false;
  if (mn > vitals.mana + 1e-6) return false;
  if (hp > vitals.health + 1e-6) return false;
  return true;
}

/**
 * Spend resources. Returns false without mutating if unaffordable.
 * Starts recovery delays for stamina/mana.
 */
export function trySpend(
  vitals: VitalsState,
  cost: SpendCost,
  cfg: VitalsConfig,
  mods: VitalsModifiers = {},
): boolean {
  if (!canAfford(vitals, cost, mods)) return false;
  const st = (cost.stamina ?? 0) * (mods.staminaCostMult ?? 1);
  const mn = (cost.mana ?? 0) * (mods.manaCostMult ?? 1);
  const hp = cost.health ?? 0;
  vitals.stamina = Math.max(0, vitals.stamina - st);
  vitals.mana = Math.max(0, vitals.mana - mn);
  vitals.health = Math.max(0, vitals.health - hp);
  if (st > 0) {
    vitals.staminaRecoveryDelay = Math.max(
      vitals.staminaRecoveryDelay,
      cfg.staminaRecoveryDelayOnSpend ?? 0.65,
    );
  }
  if (mn > 0) {
    vitals.manaRecoveryDelay = Math.max(
      vitals.manaRecoveryDelay,
      cfg.manaRecoveryDelayOnSpend ?? 0.35,
    );
  }
  return true;
}

/** Apply damage to health with optional damageTakenMult. Returns actual loss. */
export function applyDamage(
  vitals: VitalsState,
  amount: number,
  mods: VitalsModifiers = {},
): number {
  const mult = mods.damageTakenMult ?? 1;
  const loss = Math.max(0, amount) * Math.max(0, mult);
  const before = vitals.health;
  vitals.health = Math.max(0, vitals.health - loss);
  return before - vitals.health;
}

/** Heal health (clamped to max). Returns actual heal. */
export function applyHeal(vitals: VitalsState, amount: number): number {
  const before = vitals.health;
  vitals.health = Math.min(vitals.maxHealth, vitals.health + Math.max(0, amount));
  return vitals.health - before;
}

/**
 * Tick regen for one frame. Call after combat resolution.
 * @param inCombat when true, uses 1.0 regen mult instead of oocRegenMult.
 */
export function tickVitals(
  vitals: VitalsState,
  cfg: VitalsConfig,
  dt: number,
  opts: { inCombat?: boolean; mods?: VitalsModifiers } = {},
): void {
  if (dt <= 0) return;
  const mods = opts.mods ?? {};
  const rec = Math.max(0, mods.recoveryMult ?? 1);
  const ooc = opts.inCombat ? 1 : (cfg.oocRegenMult ?? 1.35);
  const rate = rec * ooc;

  vitals.staminaRecoveryDelay = Math.max(0, vitals.staminaRecoveryDelay - dt);
  vitals.manaRecoveryDelay = Math.max(0, vitals.manaRecoveryDelay - dt);

  // Health always regenerates (slow in combat via ooc flag).
  if (vitals.health < vitals.maxHealth && cfg.healthRegen > 0) {
    vitals.health = Math.min(
      vitals.maxHealth,
      vitals.health + cfg.healthRegen * rate * dt,
    );
  }

  if (vitals.staminaRecoveryDelay <= 0 && vitals.stamina < vitals.maxStamina) {
    vitals.stamina = Math.min(
      vitals.maxStamina,
      vitals.stamina + cfg.staminaRegen * rate * dt,
    );
  }

  if (vitals.manaRecoveryDelay <= 0 && vitals.mana < vitals.maxMana) {
    vitals.mana = Math.min(
      vitals.maxMana,
      vitals.mana + cfg.manaRegen * rate * dt,
    );
  }
}

/** Ability cost reduction from stats (abilityCost is a percentage). */
export function costMultiplierFromStats(stats: StatBlock): {
  staminaCostMult: number;
  manaCostMult: number;
} {
  const red = Math.min(50, Math.max(0, stats.abilityCost ?? 0)) / 100;
  const mult = 1 - red;
  return { staminaCostMult: mult, manaCostMult: mult };
}

/** Normalize a skill cost object from the weapon skill tree. */
export function spendCostFromSkill(cost?: {
  stamina?: number;
  mana?: number;
  health?: number;
}): SpendCost {
  if (!cost) return {};
  return {
    stamina: cost.stamina,
    mana: cost.mana,
    health: cost.health,
  };
}
