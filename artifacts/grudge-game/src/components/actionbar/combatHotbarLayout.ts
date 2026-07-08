import type { ActionBarSlot } from "@/components/actionbar/ActionBar";

/** Bottom row: weapon skills 1–5, consumables 6–7. */
export const WEAPON_SLOT_COUNT = 5;
export const CONSUMABLE_SLOT_COUNT = 2;
export const BOTTOM_ROW_COUNT = WEAPON_SLOT_COUNT + CONSUMABLE_SLOT_COUNT;

/** Top row (Shift): class skills ⇧1–⇧5, utility ⇧6–⇧8. */
export const CLASS_SLOT_COUNT = 5;
export const UTILITY_SLOT_COUNT = 3;
export const TOP_ROW_COUNT = CLASS_SLOT_COUNT + UTILITY_SLOT_COUNT;

export type CombatHotbarTheme = "hydra" | "fantasy";

/** Layout (1) hydra dark — explore / default. Layout (3) fantasy gold — combat mode. */
export function combatHotbarTheme(combatMode: boolean): CombatHotbarTheme {
  return combatMode ? "fantasy" : "hydra";
}

export const BOTTOM_HOTKEYS = ["1", "2", "3", "4", "5", "6", "7"] as const;
export const TOP_HOTKEYS = ["⇧1", "⇧2", "⇧3", "⇧4", "⇧5", "⇧6", "⇧7", "⇧8"] as const;

/** Shift + Digit1..8 → class index 0..4, utility index 0..2. */
export function parseShiftDigit(code: string): { kind: "class"; index: number } | { kind: "utility"; index: number } | null {
  const m = code.match(/^Digit([1-8])$/);
  if (!m) return null;
  const n = Number(m[1]);
  if (n >= 1 && n <= 5) return { kind: "class", index: n - 1 };
  return { kind: "utility", index: n - 6 };
}

export function padSlots(slots: ActionBarSlot[], count: number, prefix: string): ActionBarSlot[] {
  const out = [...slots];
  while (out.length < count) {
    const i = out.length;
    out.push({ id: `${prefix}_empty_${i}`, empty: true, hotkey: "" });
  }
  return out.slice(0, count);
}