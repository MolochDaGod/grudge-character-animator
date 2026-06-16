import {
  bindingFor,
  GAME_ACTIONS,
  PAD,
  type CameraMode,
  type GameActionDef,
  type PadButton,
} from "@workspace/game-content";
import type { KeyOverrides } from "@/state/bindingsStore";

/* Visual keyboard layout + binding resolution helpers for the hotkey
 * configurator. Keys are identified by `KeyboardEvent.code`; mouse buttons by
 * `Mouse{button}` (matching DEFAULT_BINDINGS, e.g. "Mouse0" = LMB). */

export interface KeyCap {
  /** KeyboardEvent.code or "Mouse{n}". */
  code: string;
  /** Short face label. */
  label: string;
  /** Column span within the 15-col board grid. */
  span: number;
}

const k = (code: string, label: string, span = 1): KeyCap => ({ code, label, span });

export const KEYBOARD_ROWS: KeyCap[][] = [
  [
    k("Backquote", "`"), k("Digit1", "1"), k("Digit2", "2"), k("Digit3", "3"),
    k("Digit4", "4"), k("Digit5", "5"), k("Digit6", "6"), k("Digit7", "7"),
    k("Digit8", "8"), k("Digit9", "9"), k("Digit0", "0"), k("Minus", "-"),
    k("Equal", "="), k("Backspace", "Back", 2),
  ],
  [
    k("Tab", "Tab", 2), k("KeyQ", "Q"), k("KeyW", "W"), k("KeyE", "E"),
    k("KeyR", "R"), k("KeyT", "T"), k("KeyY", "Y"), k("KeyU", "U"),
    k("KeyI", "I"), k("KeyO", "O"), k("KeyP", "P"), k("BracketLeft", "["),
    k("BracketRight", "]"), k("Backslash", "\\"),
  ],
  [
    k("CapsLock", "Caps", 2), k("KeyA", "A"), k("KeyS", "S"), k("KeyD", "D"),
    k("KeyF", "F"), k("KeyG", "G"), k("KeyH", "H"), k("KeyJ", "J"),
    k("KeyK", "K"), k("KeyL", "L"), k("Semicolon", ";"), k("Quote", "'"),
    k("Enter", "Enter", 2),
  ],
  [
    k("ShiftLeft", "Shift", 2), k("KeyZ", "Z"), k("KeyX", "X"), k("KeyC", "C"),
    k("KeyV", "V"), k("KeyB", "B"), k("KeyN", "N"), k("KeyM", "M"),
    k("Comma", ","), k("Period", "."), k("Slash", "/"), k("ShiftRight", "Shift", 3),
  ],
  [
    k("ControlLeft", "Ctrl", 2), k("MetaLeft", "Win"), k("AltLeft", "Alt"),
    k("Space", "Space", 7), k("AltRight", "Alt"), k("ContextMenu", "Menu"),
    k("ControlRight", "Ctrl", 2),
  ],
];

export const ARROW_KEYS: KeyCap[] = [
  k("ArrowLeft", "Left"), k("ArrowUp", "Up"), k("ArrowDown", "Down"), k("ArrowRight", "Right"),
];

export const MOUSE_BUTTONS: { code: string; label: string; sub: string }[] = [
  { code: "Mouse0", label: "LMB", sub: "Left Click" },
  { code: "Mouse2", label: "RMB", sub: "Right Click" },
  { code: "Mouse1", label: "MMB", sub: "Middle" },
  { code: "Mouse3", label: "MB4", sub: "Back" },
  { code: "Mouse4", label: "MB5", sub: "Forward" },
];

const SPECIAL_LABELS: Record<string, string> = {
  Space: "Space", ShiftLeft: "L Shift", ShiftRight: "R Shift",
  ControlLeft: "L Ctrl", ControlRight: "R Ctrl", AltLeft: "L Alt", AltRight: "R Alt",
  MetaLeft: "Win", MetaRight: "Win", CapsLock: "Caps", Tab: "Tab", Enter: "Enter",
  Backspace: "Back", Escape: "Esc", ContextMenu: "Menu", Backquote: "`",
  Minus: "-", Equal: "=", BracketLeft: "[", BracketRight: "]", Backslash: "\\",
  Semicolon: ";", Quote: "'", Comma: ",", Period: ".", Slash: "/",
  ArrowUp: "Up", ArrowDown: "Down", ArrowLeft: "Left", ArrowRight: "Right",
  Mouse0: "LMB", Mouse1: "MMB", Mouse2: "RMB", Mouse3: "MB4", Mouse4: "MB5",
};

/** Human-readable face label for any KeyboardEvent.code / Mouse code. */
export function keyLabel(code: string | null): string {
  if (!code) return "—";
  if (SPECIAL_LABELS[code]) return SPECIAL_LABELS[code];
  if (code.startsWith("Key")) return code.slice(3);
  if (code.startsWith("Digit")) return code.slice(5);
  if (code.startsWith("Numpad")) return `Num ${code.slice(6)}`;
  return code;
}

/** Map a MouseEvent.button index to our "Mouse{n}" code. */
export function mouseCode(button: number): string {
  return `Mouse${button}`;
}

/** Resolve the effective key for an action: override (incl. explicit null) else default. */
export function effectiveKey(
  overrides: KeyOverrides | undefined,
  mode: CameraMode,
  actionId: string,
): string | null {
  if (overrides && actionId in overrides) return overrides[actionId] ?? null;
  return bindingFor(mode, actionId)?.key ?? null;
}

/** True when the action has a custom override in this mode (differs from shipped). */
export function isOverridden(
  overrides: KeyOverrides | undefined,
  actionId: string,
): boolean {
  return !!overrides && actionId in overrides;
}

/** code -> actionIds bound to it for the current mode (across all GAME_ACTIONS). */
export function buildCodeToActions(
  overrides: KeyOverrides | undefined,
  mode: CameraMode,
): Record<string, string[]> {
  const map: Record<string, string[]> = {};
  for (const a of GAME_ACTIONS) {
    const code = effectiveKey(overrides, mode, a.id);
    if (!code) continue;
    (map[code] ??= []).push(a.id);
  }
  return map;
}

/**
 * Keyboard-only conflicts: codes bound to >1 action. Mouse codes are excluded
 * because the shipped scheme legitimately shares LMB/RMB across mutually
 * exclusive contexts (attack vs. harvest vs. rts command).
 */
export function keyboardConflicts(map: Record<string, string[]>): Set<string> {
  const out = new Set<string>();
  for (const [code, ids] of Object.entries(map)) {
    if (code.startsWith("Mouse")) continue;
    if (ids.length > 1) out.add(code);
  }
  return out;
}

export function padName(idx: PadButton | null): string | null {
  if (idx === null) return null;
  const entry = Object.entries(PAD).find(([, v]) => v === idx);
  return entry ? entry[0] : null;
}

/** True when the event target is a text field (so hotkeys should be ignored). */
export function isEditableTarget(t: EventTarget | null): boolean {
  const el = t as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable === true;
}

/* ── Rebind rows (the ONE keybind list, straight from game-content) ────────── */

export interface KeybindRow {
  id: string;
  label: string;
  group: string;
}

function groupLabel(cat: GameActionDef["category"]): string {
  switch (cat) {
    case "movement":
      return "Movement";
    case "combat":
      return "Combat";
    case "skill":
      return "Action Bar";
    case "harvest":
      return "Harvest";
    case "interaction":
      return "Interaction";
    case "camera":
      return "Camera";
    case "rts":
      return "RTS";
    case "ui":
      return "Interface";
    default:
      return "Other";
  }
}

/**
 * Ordered rebind rows for every game action, grouped by category. This is the
 * single list shared by the Controller and the HUD keybind tab — both edit the
 * same `bindingsStore` overrides, so the six `skill_*` slots appear here under
 * "Action Bar" and a rebind is THE rebind everywhere.
 */
export function keybindRows(): KeybindRow[] {
  return GAME_ACTIONS.map((a) => ({ id: a.id, label: a.label, group: groupLabel(a.category) }));
}
