import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import {
  calculateStatsFromAttributes,
  costMultiplierFromStats,
  createStatusBoard,
  applyStatus,
  clearStatus,
  tickStatuses,
  aggregateStatusModifiers,
  statusDotDamage,
  vitalsFromStats,
  vitalsConfigFromStats,
  trySpend,
  tickVitals,
  applyDamage,
  applyHeal,
  canAfford,
  moveSpeedScale,
  actionSpeedScale,
  spendCostFromSkill,
  type AttributePoints,
  type StatBlock,
  type VitalsState,
  type VitalsConfig,
  type StatusBoard,
  type StatusId,
  type SpendCost,
  type VitalsModifiers,
} from "@workspace/game-content";

/**
 * /world player vitals — pools, regen, status → speed/recovery.
 * Backed by game-content resourceVitals + statusEffects (headless SSOT).
 * HUD still reads 0–1 fractions (hp / mana / stamina).
 */

/** Sandbox attribute spread for the /world lab hero. */
export const WORLD_DEFAULT_ATTRIBUTES: AttributePoints = {
  Strength: 20,
  Intellect: 16,
  Vitality: 28,
  Dexterity: 14,
  Endurance: 22,
  Wisdom: 12,
  Agility: 16,
  Tactics: 12,
};

function buildFromAttributes(points: AttributePoints): {
  stats: StatBlock;
  vitals: VitalsState;
  config: VitalsConfig;
} {
  const stats = calculateStatsFromAttributes(points);
  return {
    stats,
    vitals: vitalsFromStats(stats),
    config: vitalsConfigFromStats(stats),
  };
}

function fracs(v: VitalsState) {
  return {
    hp: v.maxHealth > 0 ? v.health / v.maxHealth : 0,
    mana: v.maxMana > 0 ? v.mana / v.maxMana : 0,
    stamina: v.maxStamina > 0 ? v.stamina / v.maxStamina : 0,
  };
}

function mergedMods(stats: StatBlock, board: StatusBoard): VitalsModifiers {
  const fromStatus = aggregateStatusModifiers(board);
  const fromStats = costMultiplierFromStats(stats);
  return {
    moveSpeedMult: fromStatus.moveSpeedMult,
    recoveryMult: fromStatus.recoveryMult,
    damageTakenMult: fromStatus.damageTakenMult,
    // Status cost mult stacks on top of attribute abilityCost reduction.
    staminaCostMult: (fromStats.staminaCostMult ?? 1) * (fromStatus.staminaCostMult ?? 1),
    manaCostMult: (fromStats.manaCostMult ?? 1) * (fromStatus.manaCostMult ?? 1),
  };
}

const initial = buildFromAttributes(WORLD_DEFAULT_ATTRIBUTES);
const initialFracs = fracs(initial.vitals);

export interface WorldDevVitalsState {
  /** 0–1 health fraction (HUD ResourceBar). */
  hp: number;
  /** 0–1 mana fraction. */
  mana: number;
  /** 0–1 stamina fraction. */
  stamina: number;
  stats: StatBlock;
  vitals: VitalsState;
  config: VitalsConfig;
  status: StatusBoard;
  /** Combat flag: true while recent skill cast / hit (slower regen). */
  inCombat: boolean;
  combatTimer: number;

  setHp: (v: number) => void;
  setMana: (v: number) => void;
  setStamina: (v: number) => void;
  spendMana: (amount: number) => boolean;
  spendStamina: (amount: number) => boolean;
  /** Unified spend for skill costs (stamina + mana + optional health). */
  spendCost: (cost: SpendCost) => boolean;
  canAffordCost: (cost: SpendCost) => boolean;
  /** Frame tick: regen + status durations + DoT. */
  tick: (dt: number) => void;
  markCombat: (seconds?: number) => void;
  applyStatusId: (id: StatusId, opts?: { duration?: number; stacks?: number }) => void;
  clearStatusId: (id: StatusId) => void;
  takeDamage: (amount: number) => number;
  heal: (amount: number) => number;
  /** Effective run speed mult from attributes + status (haste/slow/stun). */
  moveSpeedMult: () => number;
  /** Attack/cast speed mult. */
  actionSpeedMult: () => number;
  /** Hard CC (stun) — movement should freeze. */
  isHardCc: () => boolean;
  resetToDefaults: () => void;
}

function patchPools(
  set: (partial: Partial<WorldDevVitalsState>) => void,
  vitals: VitalsState,
  extra: Partial<WorldDevVitalsState> = {},
) {
  set({ vitals: { ...vitals }, ...fracs(vitals), ...extra });
}

export const useWorldDevVitals = create<WorldDevVitalsState>()(
  persist(
    (set, get) => ({
      hp: initialFracs.hp,
      mana: initialFracs.mana,
      stamina: initialFracs.stamina,
      stats: initial.stats,
      vitals: initial.vitals,
      config: initial.config,
      status: createStatusBoard(),
      inCombat: false,
      combatTimer: 0,

      setHp: (v) => {
        const vitals = { ...get().vitals };
        vitals.health = Math.max(0, Math.min(vitals.maxHealth, v * vitals.maxHealth));
        patchPools(set, vitals);
      },
      setMana: (v) => {
        const vitals = { ...get().vitals };
        vitals.mana = Math.max(0, Math.min(vitals.maxMana, v * vitals.maxMana));
        patchPools(set, vitals);
      },
      setStamina: (v) => {
        const vitals = { ...get().vitals };
        vitals.stamina = Math.max(0, Math.min(vitals.maxStamina, v * vitals.maxStamina));
        patchPools(set, vitals);
      },

      spendMana: (amount) => get().spendCost({ mana: amount }),
      spendStamina: (amount) => get().spendCost({ stamina: amount }),

      spendCost: (cost) => {
        const s = get();
        const vitals = { ...s.vitals };
        const mods = mergedMods(s.stats, s.status);
        const ok = trySpend(vitals, cost, s.config, mods);
        if (!ok) return false;
        patchPools(set, vitals, {
          inCombat: true,
          combatTimer: Math.max(s.combatTimer, 3.5),
        });
        return true;
      },

      canAffordCost: (cost) => {
        const s = get();
        return canAfford(s.vitals, cost, mergedMods(s.stats, s.status));
      },

      tick: (dt) => {
        if (dt <= 0) return;
        const s = get();
        const vitals = { ...s.vitals };
        const status = {
          effects: s.status.effects.map((e) => ({ ...e })),
        };
        tickStatuses(status, dt);
        const mods = mergedMods(s.stats, status);
        // DoT from bleed/burn/poison.
        const dot = statusDotDamage(status, vitals.maxHealth, dt);
        if (dot > 0) applyDamage(vitals, dot, mods);

        let combatTimer = Math.max(0, s.combatTimer - dt);
        const inCombat = combatTimer > 0;
        tickVitals(vitals, s.config, dt, { inCombat, mods });
        patchPools(set, vitals, { status, inCombat, combatTimer });
      },

      markCombat: (seconds = 3.5) => {
        set({
          inCombat: true,
          combatTimer: Math.max(get().combatTimer, seconds),
        });
      },

      applyStatusId: (id, opts) => {
        const status = {
          effects: get().status.effects.map((e) => ({ ...e })),
        };
        applyStatus(status, id, opts);
        set({ status });
      },

      clearStatusId: (id) => {
        const status = {
          effects: get().status.effects.map((e) => ({ ...e })),
        };
        clearStatus(status, id);
        set({ status });
      },

      takeDamage: (amount) => {
        const s = get();
        const vitals = { ...s.vitals };
        const mods = mergedMods(s.stats, s.status);
        const lost = applyDamage(vitals, amount, mods);
        patchPools(set, vitals, {
          inCombat: true,
          combatTimer: Math.max(s.combatTimer, 4),
        });
        return lost;
      },

      heal: (amount) => {
        const vitals = { ...get().vitals };
        const gained = applyHeal(vitals, amount);
        patchPools(set, vitals);
        return gained;
      },

      moveSpeedMult: () => {
        const s = get();
        return moveSpeedScale(s.stats, mergedMods(s.stats, s.status));
      },

      actionSpeedMult: () => {
        const s = get();
        const agg = aggregateStatusModifiers(s.status);
        const base = actionSpeedScale(s.stats, mergedMods(s.stats, s.status));
        return Math.max(0.2, base * (1 + (agg.attackSpeedBonus ?? 0)));
      },

      isHardCc: () => aggregateStatusModifiers(get().status).hardCc,

      resetToDefaults: () => {
        const built = buildFromAttributes(WORLD_DEFAULT_ATTRIBUTES);
        set({
          ...fracs(built.vitals),
          stats: built.stats,
          vitals: built.vitals,
          config: built.config,
          status: createStatusBoard(),
          inCombat: false,
          combatTimer: 0,
        });
      },
    }),
    {
      name: "grudge:world:dev-vitals-v2",
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        // Persist absolute pools so regen resumes correctly.
        health: s.vitals.health,
        stamina: s.vitals.stamina,
        mana: s.vitals.mana,
      }),
      merge: (persisted, current) => {
        const p = persisted as {
          health?: number;
          stamina?: number;
          mana?: number;
          // legacy v1 fractions
          hp?: number;
          manaFrac?: number;
        } | null;
        if (!p) return current;
        const vitals = { ...current.vitals };
        if (typeof p.health === "number" && p.health > 1) {
          vitals.health = Math.min(vitals.maxHealth, p.health);
          vitals.stamina = Math.min(vitals.maxStamina, p.stamina ?? vitals.stamina);
          vitals.mana = Math.min(vitals.maxMana, p.mana ?? vitals.mana);
        } else if (typeof p.hp === "number" && p.hp <= 1) {
          // Migrate old 0–1 fractions.
          vitals.health = p.hp * vitals.maxHealth;
          vitals.mana = (typeof p.mana === "number" && p.mana <= 1 ? p.mana : 0.62) * vitals.maxMana;
        }
        return { ...current, vitals, ...fracs(vitals) };
      },
    },
  ),
);

/** Re-export skill cost helper for cast paths. */
export { spendCostFromSkill };
