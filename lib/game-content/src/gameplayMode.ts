// ── Gameplay mode state machine (Combat / Harvest / Build) ───────────────────
//
// Industry pattern: finite state machine with explicit transitions, mode-scoped
// action bars, and exclusive input layers. Used by /world, ARPG HUD, and
// controller remaps. Not the same as CameraMode (action/mmo/rts).
//
// Transitions:
//   combat  ⇄ harvest  (H / harvest_mode)
//   combat  ⇄ build    (B / rts_build when allowed)
//   harvest → combat   (attack, soft-lock, or explicit combat)
//   build   → combat   (Esc / combat key)
//
// Invalid transitions return false and leave state unchanged.

import type { ActionBarDef, CameraMode } from "./controller";
import { ACTION_BARS } from "./controller";

export type GameplayMode = "combat" | "harvest" | "build";

export const GAMEPLAY_MODES: {
  id: GameplayMode;
  label: string;
  short: string;
  description: string;
  /** Hotkey hint for UI (not the binding source of truth). */
  keyHint: string;
  /** Accent for HUD (CSS color). */
  accent: string;
}[] = [
  {
    id: "combat",
    label: "Combat",
    short: "ATK",
    description: "Weapons, skills, soft-lock, parry. Default adventure mode.",
    keyHint: "C",
    accent: "#f97316",
  },
  {
    id: "harvest",
    label: "Harvest",
    short: "HRV",
    description: "Tools to hand — chop, mine, gather nodes.",
    keyHint: "H",
    accent: "#4ade80",
  },
  {
    id: "build",
    label: "Build",
    short: "BLD",
    description: "Placement / bench / snap build (RTS-adjacent).",
    keyHint: "B",
    accent: "#60a5fa",
  },
];

export const GAMEPLAY_MODE_BY_ID: Record<GameplayMode, (typeof GAMEPLAY_MODES)[number]> =
  Object.fromEntries(GAMEPLAY_MODES.map((m) => [m.id, m])) as Record<
    GameplayMode,
    (typeof GAMEPLAY_MODES)[number]
  >;

/** Allowed directed edges of the mode graph. */
const TRANSITIONS: Record<GameplayMode, readonly GameplayMode[]> = {
  combat: ["harvest", "build"],
  harvest: ["combat", "build"],
  build: ["combat", "harvest"],
};

export function canEnterGameplayMode(from: GameplayMode, to: GameplayMode): boolean {
  if (from === to) return true;
  return TRANSITIONS[from].includes(to);
}

export interface GameplayModeTransitionResult {
  ok: boolean;
  from: GameplayMode;
  to: GameplayMode;
  reason?: string;
}

/**
 * Pure transition. Callers apply side effects (tools to hand, cancel attack, etc.)
 * only when `ok`.
 */
export function transitionGameplayMode(
  from: GameplayMode,
  to: GameplayMode,
): GameplayModeTransitionResult {
  if (from === to) return { ok: true, from, to };
  if (!canEnterGameplayMode(from, to)) {
    return { ok: false, from, to, reason: `blocked: ${from} → ${to}` };
  }
  return { ok: true, from, to };
}

/** Cycle combat → harvest → build → combat. */
export function cycleGameplayMode(current: GameplayMode): GameplayMode {
  const order: GameplayMode[] = ["combat", "harvest", "build"];
  const i = order.indexOf(current);
  return order[(i + 1) % order.length]!;
}

/**
 * Action bar(s) visible for a gameplay mode + camera mode.
 * Combat shows skills; harvest shows harvest bar; build shows command/build bar.
 */
export function actionBarsForGameplayMode(
  gameplay: GameplayMode,
  camera: CameraMode,
): ActionBarDef[] {
  const bars = ACTION_BARS.filter((b) => b.modes.includes(camera));
  if (gameplay === "harvest") {
    return bars.filter((b) => b.id === "harvest" || b.id === "skills");
  }
  if (gameplay === "build") {
    return bars.filter((b) => b.id === "command" || b.id === "skills");
  }
  // combat: prefer skills, hide pure harvest bar
  return bars.filter((b) => b.id !== "harvest");
}

/** Whether light attack / weapon skills are allowed in this mode. */
export function combatInputEnabled(mode: GameplayMode): boolean {
  return mode === "combat";
}

/** Whether harvest tool swing is allowed. */
export function harvestInputEnabled(mode: GameplayMode): boolean {
  return mode === "harvest";
}

/** Whether placement / build menu is allowed. */
export function buildInputEnabled(mode: GameplayMode): boolean {
  return mode === "build";
}

/**
 * Minimal in-memory store shape for apps without Zustand.
 * Subscribe pattern matches worldStore / arpg stores.
 */
export type GameplayModeListener = (mode: GameplayMode) => void;

export function createGameplayModeStore(initial: GameplayMode = "combat") {
  let mode: GameplayMode = initial;
  const listeners = new Set<GameplayModeListener>();

  return {
    get: (): GameplayMode => mode,
    set: (next: GameplayMode): GameplayModeTransitionResult => {
      const r = transitionGameplayMode(mode, next);
      if (!r.ok || mode === next) return r;
      mode = next;
      for (const l of listeners) l(mode);
      return r;
    },
    cycle: (): GameplayMode => {
      const next = cycleGameplayMode(mode);
      mode = next;
      for (const l of listeners) l(mode);
      return mode;
    },
    subscribe: (fn: GameplayModeListener): (() => void) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}
