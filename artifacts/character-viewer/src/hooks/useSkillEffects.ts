// Class / weapon skill fire seam. `fire()` is the only entry; SkillVfxBurst
// and SkillEffectOverlay subscribe to `active`. Do not render VFX inline.
import { create } from "zustand";
import type { ClassId, SkillDef } from "../types/grudgeClasses";

export interface SkillTriggerEvent {
  id: string;
  /** Canonical skill id (weapon tree node or class skill) for VFX lookup. */
  skillId: string;
  skillName: string;
  glyph: string;
  classId: ClassId;
  tier: number;
  color: string;
  stats: Record<string, string | number>;
  firedAt: number;
}

export interface SkillTriggerContext {
  classId: ClassId;
  tier: number;
  color: string;
}

const MAX_RECENT = 8;
const DEFAULT_FLASH_MS = 900;

function flashMsForSkill(skill: SkillDef): number {
  const cd = skill.stats?.CD ?? skill.stats?.Duration;
  if (typeof cd === "number" && Number.isFinite(cd)) {
    return Math.min(4000, Math.max(400, cd <= 10 ? cd * 1000 : cd));
  }
  if (typeof cd === "string") {
    const n = parseFloat(cd);
    if (Number.isFinite(n)) {
      return Math.min(4000, Math.max(400, /s/i.test(cd) ? n * 1000 : n));
    }
  }
  return DEFAULT_FLASH_MS;
}

interface SkillEffectStore {
  active: SkillTriggerEvent | null;
  recent: SkillTriggerEvent[];
  fire: (skill: SkillDef, ctx: SkillTriggerContext) => SkillTriggerEvent;
  clearActive: (id?: string) => void;
}

let flashTimer: ReturnType<typeof setTimeout> | null = null;

export const useSkillEffects = create<SkillEffectStore>((set, get) => ({
  active: null,
  recent: [],

  fire: (skill, ctx) => {
    const evt: SkillTriggerEvent = {
      id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      skillId: skill.id,
      skillName: skill.n,
      glyph: skill.i,
      classId: ctx.classId,
      tier: ctx.tier,
      color: ctx.color,
      stats: skill.stats,
      firedAt: Date.now(),
    };

    // Placeholder VFX seam: real ability system would hook in here.
    if (typeof console !== "undefined") {
      console.info(`[grudge:skill] ${ctx.classId} · L${ctx.tier} · ${skill.n}`, skill.stats);
    }

    set((s) => ({ active: evt, recent: [evt, ...s.recent].slice(0, MAX_RECENT) }));

    if (flashTimer) clearTimeout(flashTimer);
    flashTimer = setTimeout(() => get().clearActive(evt.id), flashMsForSkill(skill));

    return evt;
  },

  clearActive: (id) =>
    set((s) => (id && s.active && s.active.id !== id ? s : { active: null })),
}));
