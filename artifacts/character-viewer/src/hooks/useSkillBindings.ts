// Per-class skill → (animation + keyboard hotkey + gamepad button) bindings.
//
// This is the persisted "creation setup" behind the Skill Forge: for every
// GRUDGE class skill you author which animation clip plays, which keyboard key
// triggers it, and which game-controller button triggers it. Bindings are kept
// per class and survive reloads. Keys and pad buttons are de-duplicated within a
// class so one input never fires two skills.
import { create } from "zustand";
import type { ClassId } from "../types/grudgeClasses";

export interface SkillBinding {
  animFile: string | null; // assigned AnimationClip.file
  key: string | null; // KeyboardEvent.code, e.g. "KeyQ"
  pad: number | null; // gamepad button index (standard mapping)
  // ── Extended hover-cast (visual-only, optional) ──────────────────────────
  // When `hoverCast` is on, firing this skill lifts the character to
  // `hoverHeight`, stretches the cast clip over `castSeconds` (slowed by
  // `castExtend`×), optionally chains `attackFile` at the end, then settles back
  // to a grounded idle. All purely presentational — see useSkillHotkeys.
  hoverCast: boolean;
  hoverHeight: number; // world units above the ground for the lift
  castSeconds: number; // wall-clock duration of the held cast before settling
  castExtend: number; // clip slow-down factor (timeScale = 1 / castExtend)
  attackFile: string | null; // optional follow-up clip fired at the end of the cast
}

export const EMPTY_BINDING: SkillBinding = {
  animFile: null,
  key: null,
  pad: null,
  hoverCast: false,
  hoverHeight: 1.6,
  castSeconds: 2,
  castExtend: 2,
  attackFile: null,
};

// Older persisted bindings predate the hover-cast fields. Normalise on read so
// every binding the app sees has the full shape with sensible defaults.
function withDefaults(b: Partial<SkillBinding> | undefined): SkillBinding {
  return { ...EMPTY_BINDING, ...(b ?? {}) };
}

export type ClassBindings = Record<string, SkillBinding>; // skillName -> binding
type ByClass = Partial<Record<ClassId, ClassBindings>>;

const KEY = "grudge:skillBindings:v1";

function load(): ByClass {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as ByClass) : {};
  } catch {
    return {};
  }
}

function persist(byClass: ByClass): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(byClass));
  } catch {
    /* storage unavailable — keep in-memory only */
  }
}

interface SkillBindingStore {
  byClass: ByClass;
  bindingsFor: (classId: ClassId) => ClassBindings;
  bindingFor: (classId: ClassId, skillName: string) => SkillBinding;
  setAnim: (classId: ClassId, skillName: string, animFile: string | null) => void;
  setKey: (classId: ClassId, skillName: string, key: string | null) => void;
  setPad: (classId: ClassId, skillName: string, pad: number | null) => void;
  setHoverCast: (
    classId: ClassId,
    skillName: string,
    patch: Partial<
      Pick<
        SkillBinding,
        "hoverCast" | "hoverHeight" | "castSeconds" | "castExtend" | "attackFile"
      >
    >,
  ) => void;
  clear: (classId: ClassId, skillName: string) => void;
}

function commit(set: (p: { byClass: ByClass }) => void, byClass: ByClass) {
  persist(byClass);
  set({ byClass });
}

export const useSkillBindings = create<SkillBindingStore>((set, get) => ({
  byClass: load(),

  bindingsFor: (classId) => {
    const cls = get().byClass[classId] ?? {};
    const out: ClassBindings = {};
    for (const [name, b] of Object.entries(cls)) out[name] = withDefaults(b);
    return out;
  },

  bindingFor: (classId, skillName) =>
    withDefaults(get().byClass[classId]?.[skillName]),

  setAnim: (classId, skillName, animFile) => {
    const byClass = { ...get().byClass };
    const cls = { ...(byClass[classId] ?? {}) };
    cls[skillName] = { ...(cls[skillName] ?? EMPTY_BINDING), animFile };
    byClass[classId] = cls;
    commit(set, byClass);
  },

  setKey: (classId, skillName, key) => {
    const byClass = { ...get().byClass };
    const cls = { ...(byClass[classId] ?? {}) };
    // de-dupe: clear this key from any other skill in the same class
    if (key) {
      for (const [name, b] of Object.entries(cls)) {
        if (name !== skillName && b.key === key) cls[name] = { ...b, key: null };
      }
    }
    cls[skillName] = { ...(cls[skillName] ?? EMPTY_BINDING), key };
    byClass[classId] = cls;
    commit(set, byClass);
  },

  setPad: (classId, skillName, pad) => {
    const byClass = { ...get().byClass };
    const cls = { ...(byClass[classId] ?? {}) };
    if (pad != null) {
      for (const [name, b] of Object.entries(cls)) {
        if (name !== skillName && b.pad === pad) cls[name] = { ...b, pad: null };
      }
    }
    cls[skillName] = { ...(cls[skillName] ?? EMPTY_BINDING), pad };
    byClass[classId] = cls;
    commit(set, byClass);
  },

  setHoverCast: (classId, skillName, patch) => {
    const byClass = { ...get().byClass };
    const cls = { ...(byClass[classId] ?? {}) };
    cls[skillName] = { ...withDefaults(cls[skillName]), ...patch };
    byClass[classId] = cls;
    commit(set, byClass);
  },

  clear: (classId, skillName) => {
    const byClass = { ...get().byClass };
    const cls = { ...(byClass[classId] ?? {}) };
    delete cls[skillName];
    byClass[classId] = cls;
    commit(set, byClass);
  },
}));
