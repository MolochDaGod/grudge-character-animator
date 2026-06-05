import {
  GAME_ACTIONS,
  GAME_ACTION_BY_ID,
  DEFAULT_BINDINGS,
  type CameraMode,
  type GameActionDef,
} from "@workspace/game-content";

/* ============================================================================
 * HUD input model.
 *
 * The 3D game's canonical input contract lives in @workspace/game-content
 * (GAME_ACTIONS / DEFAULT_BINDINGS, keyed by KeyboardEvent.code). That lib is
 * READ-ONLY shared truth, so the HUD layers its own concerns on top here:
 *
 *  - the 10 visible action-bar SLOTS (slot_1..slot_10) which are not gameplay
 *    "skills" but the WoW-style 1..0 cast buttons the HUD actually fires;
 *  - key formatting + capture helpers shared by the keybind UI and the live
 *    hotkey hook.
 *
 * Stored binding codes are KeyboardEvent.code, optionally prefixed with
 * modifiers, e.g. "Digit1", "KeyF", "Shift+Digit3", "Ctrl+KeyR".
 * ========================================================================== */

export const HUD_SLOT_COUNT = 10;

export interface SlotActionDef {
  id: string;
  label: string;
  /** For HUD-local slots not present in game-content, the fallback default code. */
  localDefault?: string;
}

/**
 * The 10 action-bar slots.
 *
 * Slots 1-6 reuse game-content's canonical `skill_1..skill_6` actions (so a
 * rebind here is THE rebind — no duplicate/conflict — and slots inherit the
 * active camera mode's defaults: Digit1..6 in mmo, Q/W/E… in rts). game-content
 * only models six skills, so slots 7-10 are HUD-local extensions defaulting to
 * Digit7..Digit0.
 */
export const SLOT_ACTIONS: SlotActionDef[] = [
  { id: "skill_1", label: "Action 1" },
  { id: "skill_2", label: "Action 2" },
  { id: "skill_3", label: "Action 3" },
  { id: "skill_4", label: "Action 4" },
  { id: "skill_5", label: "Action 5" },
  { id: "skill_6", label: "Action 6" },
  { id: "slot_7", label: "Action 7", localDefault: "Digit7" },
  { id: "slot_8", label: "Action 8", localDefault: "Digit8" },
  { id: "slot_9", label: "Action 9", localDefault: "Digit9" },
  { id: "slot_10", label: "Action 10", localDefault: "Digit0" },
];

export const SLOT_ACTION_BY_ID: Record<string, SlotActionDef> = Object.fromEntries(
  SLOT_ACTIONS.map((s) => [s.id, s]),
);

export function slotActionId(index: number): string {
  return SLOT_ACTIONS[index]?.id ?? `slot_${index + 1}`;
}

/** The keybindable game actions, re-exported so the UI never imports the lib directly. */
export const HUD_GAME_ACTIONS: GameActionDef[] = GAME_ACTIONS;

export interface KeybindRow {
  id: string;
  label: string;
  group: string;
}

/**
 * Ordered rows for the keybind tab: the 10 action-bar slots first, then the
 * remaining game actions by category. Game-content's `skill_*` actions are
 * excluded from the lower groups because they ARE the action-bar slots above.
 */
export function keybindRows(): KeybindRow[] {
  const slots: KeybindRow[] = SLOT_ACTIONS.map((s) => ({ id: s.id, label: s.label, group: "Action Bar" }));
  const game: KeybindRow[] = GAME_ACTIONS.filter((a) => a.category !== "skill").map((a) => ({
    id: a.id,
    label: a.label,
    group: groupLabel(a.category),
  }));
  return [...slots, ...game];
}

function groupLabel(cat: GameActionDef["category"]): string {
  switch (cat) {
    case "movement":
      return "Movement";
    case "combat":
      return "Combat";
    case "skill":
      return "Skills";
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

/** The default binding code for any action id in a given camera mode. */
export function defaultKeyFor(mode: CameraMode, actionId: string): string | null {
  const slot = SLOT_ACTION_BY_ID[actionId];
  if (slot?.localDefault) return slot.localDefault;
  const b = DEFAULT_BINDINGS[mode]?.[actionId];
  return b?.key ?? null;
}

/** Human-readable label for a binding row's action. */
export function actionLabel(actionId: string): string {
  return SLOT_ACTION_BY_ID[actionId]?.label ?? GAME_ACTION_BY_ID[actionId]?.label ?? actionId;
}

/* ── Key code formatting / capture ────────────────────────────────────────── */

const PRETTY: Record<string, string> = {
  Space: "Space",
  Escape: "Esc",
  Enter: "Enter",
  Tab: "Tab",
  Backquote: "`",
  Minus: "-",
  Equal: "=",
  BracketLeft: "[",
  BracketRight: "]",
  Backslash: "\\",
  Semicolon: ";",
  Quote: "'",
  Comma: ",",
  Period: ".",
  Slash: "/",
  ArrowUp: "Up",
  ArrowDown: "Down",
  ArrowLeft: "Left",
  ArrowRight: "Right",
  ShiftLeft: "Shift",
  ShiftRight: "Shift",
  ControlLeft: "Ctrl",
  ControlRight: "Ctrl",
  AltLeft: "Alt",
  AltRight: "Alt",
  Mouse0: "L-Click",
  Mouse1: "M-Click",
  Mouse2: "R-Click",
};

/** Pretty-print a stored binding code ("Shift+Digit3" → "Shift + 3"). */
export function formatCode(code: string | null): string {
  if (!code) return "—";
  return code
    .split("+")
    .map((part) => {
      if (PRETTY[part]) return PRETTY[part];
      if (/^Digit(\d)$/.test(part)) return part.slice(5);
      if (/^Numpad(\d)$/.test(part)) return `Num${part.slice(6)}`;
      if (/^Key([A-Z])$/.test(part)) return part.slice(3);
      if (/^F\d{1,2}$/.test(part)) return part;
      return part;
    })
    .join(" + ");
}

const MOUSE_BUTTON: Record<number, string> = { 0: "Mouse0", 1: "Mouse1", 2: "Mouse2" };

/** Build a binding code from a keyboard event (with modifier prefix). Returns null for bare modifiers. */
export function codeFromKeyEvent(e: KeyboardEvent): string | null {
  const code = e.code;
  if (/^(Shift|Control|Alt|Meta)(Left|Right)$/.test(code)) return null;
  const mods: string[] = [];
  if (e.ctrlKey) mods.push("Ctrl");
  if (e.shiftKey) mods.push("Shift");
  if (e.altKey) mods.push("Alt");
  return [...mods, code].join("+");
}

/** Build a binding code from a mouse event (for the live matcher, not capture). */
export function codeFromMouseEvent(e: MouseEvent): string | null {
  const base = MOUSE_BUTTON[e.button];
  if (!base) return null;
  const mods: string[] = [];
  if (e.ctrlKey) mods.push("Ctrl");
  if (e.shiftKey) mods.push("Shift");
  if (e.altKey) mods.push("Alt");
  return [...mods, base].join("+");
}

/** True when the event target is a text field (so hotkeys should be ignored). */
export function isEditableTarget(t: EventTarget | null): boolean {
  const el = t as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    el.isContentEditable === true
  );
}
