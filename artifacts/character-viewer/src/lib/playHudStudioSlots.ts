import type { ClassId } from "../types/grudgeClasses";
import { getClass, findSkillInClass, type SkillDef } from "../types/grudgeClasses";
import type { ClassBindings } from "../hooks/useSkillBindings";

export const CLASS_SLOT_COUNT = 5;
export const CLASS_SLOT_KEY_CODES = ["KeyZ", "KeyX", "KeyC"] as const;

/** Shift + Digit1..8 → class index 0..4, utility index 0..2. */
export function parseShiftDigit(
  code: string,
): { kind: "class"; index: number } | { kind: "utility"; index: number } | null {
  const m = code.match(/^Digit([1-8])$/);
  if (!m) return null;
  const n = Number(m[1]);
  if (n >= 1 && n <= 5) return { kind: "class", index: n - 1 };
  return { kind: "utility", index: n - 6 };
}

export interface ViewerClassSlot {
  name: string;
  skill: SkillDef;
}

/** First five bound class skills for the ⇧1–⇧5 combat row. */
export function resolveViewerClassSlots(
  classId: ClassId | null | undefined,
  byClass: Partial<Record<ClassId, ClassBindings>>,
): ViewerClassSlot[] {
  if (!classId) return [];
  const cls = getClass(classId);
  if (!cls) return [];
  const classBinds = byClass[classId] ?? {};
  return Object.entries(classBinds)
    .filter(([, b]) => b.key || b.pad != null)
    .slice(0, CLASS_SLOT_COUNT)
    .map(([name]) => {
      const found = findSkillInClass(cls, name);
      return found ? { name, skill: found.skill } : null;
    })
    .filter((x): x is ViewerClassSlot => x !== null);
}