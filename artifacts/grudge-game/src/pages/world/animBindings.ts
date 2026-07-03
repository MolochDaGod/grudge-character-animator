import {
  ALL_LOCO_BEHAVIOR_IDS,
  defaultBakedForBehavior,
  emptyBehaviorBindings,
  skillBlendFor,
  type LocoBehaviorId,
} from "@workspace/game-content";

// ── Anim-Test bindings ────────────────────────────────────────────────────────
//
// The world's anim-test "binding" tool. Flow: pick a baked clip in the panel,
// click "Set" (arms capture), then press an input. The NEXT recognised input is
// classified and the selected clip is bound to that action slot:
//
//   • Digit/Numpad 1-5            → Weapon-skill slot 1-5 (cast as a one-shot)
//   • W  / Shift+W / Alt+W        → Run / Sprint / Walk locomotion
//   • X                           → Idle locomotion
//   • Ctrl + W/A/S/D (or arrows)  → Roll forward / left / back / right
//
// Bindings are sparse OVERRIDES — `null` means "use the loadout's default clip".
// They live in a mutable singleton (read each frame by GameCharacter, no React)
// and are mirrored to localStorage so a dialed-in test set survives reloads. A
// `rev` token bumps on every change so GameCharacter can re-resolve loco clips.
//
// NOTE: weapon-skill slots use Digit 1-5 only INSIDE the world route, per an
// explicit design call to put skills on the number row here. The global emote
// convention (Digit 1-9) does not apply on /world (emotes aren't wired there).

export type LocoState = "idle" | "walk" | "run" | "sprint";
export type RollDir = "f" | "b" | "l" | "r";

export const SKILL_SLOT_COUNT = 5;

export interface AnimBindings {
  /** Baked clip path (no `.json`) per weapon-skill slot, or null = loadout default. */
  skill: (string | null)[];
  /**
   * Per-slot overlay blend 0..1, or null = full takeover (1). The AI assistant
   * binds a clip with a player-chosen blend so the cast can layer over movement.
   */
  skillBlend: (number | null)[];
  /** Loco clip override per speed band, or null = pack default. */
  loco: Record<LocoState, string | null>;
  /** Roll clip override per direction, or null = default dodge clip. */
  roll: Record<RollDir, string | null>;
  /** Per-behavior locomotion clip override, or null = catalog default. */
  behaviors: Record<LocoBehaviorId, string | null>;
}

export type BindTarget =
  | { cat: "skill"; slot: number; label: string }
  | { cat: "loco"; state: LocoState; label: string }
  | { cat: "roll"; dir: RollDir; label: string };

/** Mutable singleton read by GameCharacter each frame. */
export const animBindings: AnimBindings = {
  skill: Array(SKILL_SLOT_COUNT).fill(null),
  skillBlend: Array(SKILL_SLOT_COUNT).fill(null),
  loco: { idle: null, walk: null, run: null, sprint: null },
  roll: { f: null, b: null, l: null, r: null },
  behaviors: emptyBehaviorBindings(),
};

/** Bumps on every binding change so the frame loop re-resolves loco overrides. */
export const animBindingsRev = { token: 0 };

const STORAGE_KEY = "grudge:world:animBindings";

/** Merge a (partial) bindings object into the live singleton (no rev bump). */
function applyPartial(p: Partial<AnimBindings>): void {
  if (Array.isArray(p.skill)) {
    for (let i = 0; i < SKILL_SLOT_COUNT; i++) {
      const v = p.skill[i];
      animBindings.skill[i] = typeof v === "string" ? v : null;
    }
  }
  if (Array.isArray(p.skillBlend)) {
    for (let i = 0; i < SKILL_SLOT_COUNT; i++) {
      const v = p.skillBlend[i];
      animBindings.skillBlend[i] = typeof v === "number" ? v : null;
    }
  }
  if (p.loco) {
    for (const k of ["idle", "walk", "run", "sprint"] as LocoState[]) {
      const v = p.loco[k];
      animBindings.loco[k] = typeof v === "string" ? v : null;
    }
  }
  if (p.roll) {
    for (const k of ["f", "b", "l", "r"] as RollDir[]) {
      const v = p.roll[k];
      animBindings.roll[k] = typeof v === "string" ? v : null;
    }
  }
  if (p.behaviors) {
    for (const id of ALL_LOCO_BEHAVIOR_IDS) {
      const v = p.behaviors[id];
      animBindings.behaviors[id] = typeof v === "string" ? v : null;
    }
  }
}

export function loadAnimBindings(): void {
  if (typeof localStorage === "undefined") return;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    applyPartial(JSON.parse(raw) as Partial<AnimBindings>);
  } catch {
    // ignore malformed storage
  }
  animBindingsRev.token++;
}

function persist(): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(animBindings));
  } catch {
    // ignore quota / serialization errors
  }
}

/**
 * Apply (or clear, with `rel = null`) a binding and persist. For a skill slot an
 * optional `blend` (0..1) is stored alongside the clip; omit it (or pass null)
 * for a full takeover. Clearing a skill slot clears its blend too.
 */
export function setBinding(
  target: BindTarget,
  rel: string | null,
  blend?: number | null,
): void {
  if (target.cat === "skill") {
    animBindings.skill[target.slot] = rel;
    animBindings.skillBlend[target.slot] =
      rel === null ? null : typeof blend === "number" ? blend : null;
  } else if (target.cat === "loco") animBindings.loco[target.state] = rel;
  else animBindings.roll[target.dir] = rel;
  animBindingsRev.token++;
  persist();
}

/** Clear every override back to loadout defaults. */
export function resetAnimBindings(): void {
  animBindings.skill = Array(SKILL_SLOT_COUNT).fill(null);
  animBindings.skillBlend = Array(SKILL_SLOT_COUNT).fill(null);
  animBindings.loco = { idle: null, walk: null, run: null, sprint: null };
  animBindings.roll = { f: null, b: null, l: null, r: null };
  animBindings.behaviors = emptyBehaviorBindings();
  animBindingsRev.token++;
  persist();
}

/** Set (or clear) a locomotion behavior clip override. */
export function setBehaviorBinding(id: LocoBehaviorId, rel: string | null): void {
  animBindings.behaviors[id] = rel;
  if (id === "idle" || id === "walk" || id === "run" || id === "sprint") {
    animBindings.loco[id] = rel;
  }
  if (id === "roll_f") animBindings.roll.f = rel;
  if (id === "roll_b") animBindings.roll.b = rel;
  if (id === "roll_l") animBindings.roll.l = rel;
  if (id === "roll_r") animBindings.roll.r = rel;
  animBindingsRev.token++;
  persist();
}

export function resetBehaviorBindings(): void {
  animBindings.behaviors = emptyBehaviorBindings();
  animBindingsRev.token++;
  persist();
}

/** Deep snapshot of the current bindings (for durable backend persistence). */
export function snapshotAnimBindings(): AnimBindings {
  return {
    skill: [...animBindings.skill],
    skillBlend: [...animBindings.skillBlend],
    loco: { ...animBindings.loco },
    roll: { ...animBindings.roll },
    behaviors: { ...animBindings.behaviors },
  };
}

/**
 * Apply a bindings snapshot (e.g. hydrated from the durable backend) into the
 * live singleton, bump the rev so the frame loop re-resolves, and mirror to
 * localStorage so the set survives offline reloads.
 */
export function applyAnimBindingsSnapshot(
  p: Partial<AnimBindings>,
  persistLocal = true,
): void {
  applyPartial(p);
  animBindingsRev.token++;
  if (persistLocal) persist();
}

/**
 * Clear only the weapon-skill slots (clip + blend), leaving loco/roll overrides
 * untouched. Used by AI-assistant hydration so switching GRUDGE ID re-seats the
 * per-character skill bindings without clobbering the globally-bound locomotion
 * and dodge clips the panel doesn't own.
 */
export function clearSkillBindings(): void {
  animBindings.skill = Array(SKILL_SLOT_COUNT).fill(null);
  animBindings.skillBlend = Array(SKILL_SLOT_COUNT).fill(null);
  animBindingsRev.token++;
  persist();
}

// ── Capture classification ────────────────────────────────────────────────────

const DIGIT_SLOT: Record<string, number> = {
  Digit1: 0, Numpad1: 0,
  Digit2: 1, Numpad2: 1,
  Digit3: 2, Numpad3: 2,
  Digit4: 3, Numpad4: 3,
  Digit5: 4, Numpad5: 4,
};

const MOVE_BASE: Record<string, RollDir> = {
  KeyW: "f", ArrowUp: "f",
  KeyS: "b", ArrowDown: "b",
  KeyA: "l", ArrowLeft: "l",
  KeyD: "r", ArrowRight: "r",
};

const ROLL_LABEL: Record<RollDir, string> = {
  f: "Forward",
  b: "Back",
  l: "Left",
  r: "Right",
};

/**
 * Classify a keydown into a binding target during capture, or null if the input
 * isn't a recognised binding gesture (capture stays armed). Modifiers select the
 * locomotion/roll variant: Ctrl = roll, Shift = sprint, Alt = walk.
 */
export function classifyBindInput(e: KeyboardEvent): BindTarget | null {
  const slot = DIGIT_SLOT[e.code];
  if (slot !== undefined) return { cat: "skill", slot, label: `Weapon Skill ${slot + 1}` };

  const base = MOVE_BASE[e.code];
  if (base) {
    if (e.ctrlKey) return { cat: "roll", dir: base, label: `Roll ${ROLL_LABEL[base]}` };
    // Locomotion is speed-banded (not directional): only forward maps cleanly.
    if (base === "f") {
      if (e.shiftKey) return { cat: "loco", state: "sprint", label: "Sprint" };
      if (e.altKey) return { cat: "loco", state: "walk", label: "Walk" };
      return { cat: "loco", state: "run", label: "Run" };
    }
  }

  if (e.code === "KeyX") return { cat: "loco", state: "idle", label: "Idle" };
  return null;
}

/** Resolve a weapon-skill slot's effective clip: override, else the supplied default. */
export function resolveSkillClip(slot: number, fallback: string | undefined): string | undefined {
  return animBindings.skill[slot] ?? fallback ?? undefined;
}

/** Resolve a weapon-skill slot's overlay blend (0..1); 1 = full takeover. */
export function resolveSkillBlend(
  slot: number,
  skillId?: string,
  animKey?: string,
): number {
  const override = animBindings.skillBlend[slot];
  if (typeof override === "number") return override;
  if (skillId || animKey) return skillBlendFor(skillId ?? "", animKey);
  return 1;
}

/** Resolve a roll direction's effective clip: override, else the supplied default. */
export function resolveRollClip(dir: RollDir, fallback: string): string {
  const rollBehavior: Record<RollDir, LocoBehaviorId> = {
    f: "roll_f",
    b: "roll_b",
    l: "roll_l",
    r: "roll_r",
  };
  return (
    animBindings.behaviors[rollBehavior[dir]] ??
    animBindings.roll[dir] ??
    resolveLocoBehavior(rollBehavior[dir]) ??
    fallback
  );
}

/** Resolve a locomotion band's effective clip: override, else the supplied default. */
export function resolveLocoClip(state: LocoState, fallback: string): string {
  return animBindings.loco[state] ?? resolveLocoBehavior(state) ?? fallback;
}

/** Resolve baked clip for a locomotion behavior slot. */
export function resolveLocoBehavior(id: LocoBehaviorId): string | undefined {
  const override = animBindings.behaviors[id];
  if (override) return override;
  if (id === "idle" || id === "walk" || id === "run" || id === "sprint") {
    const leg = animBindings.loco[id];
    if (leg) return leg;
  }
  return defaultBakedForBehavior(id);
}
