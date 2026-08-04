import type { ClassId } from "../types/grudgeClasses";
import {
  getClass,
  findSkillInClass,
  type SkillDef,
} from "../types/grudgeClasses";
import type { ClassBindings } from "../hooks/useSkillBindings";

/** Class skills on F, R, and ⇧1–⇧4 (fly remapped to class skill). */
export const CLASS_SLOT_COUNT = 6;

/**
 * Fixed class-skill hotkeys (no fly):
 *   F → slot 0 · R → slot 1 · ⇧1–⇧4 → slots 2–5
 */
export const CLASS_SKILL_KEY_MAP: ReadonlyArray<{
  code: string;
  shift: boolean;
  label: string;
  index: number;
}> = [
  { code: "KeyF", shift: false, label: "F", index: 0 },
  { code: "KeyR", shift: false, label: "R", index: 1 },
  { code: "Digit1", shift: true, label: "⇧1", index: 2 },
  { code: "Digit2", shift: true, label: "⇧2", index: 3 },
  { code: "Digit3", shift: true, label: "⇧3", index: 4 },
  { code: "Digit4", shift: true, label: "⇧4", index: 5 },
];

/** Legacy Z/X/C still fire class 0–2 for muscle memory. */
export const CLASS_SLOT_KEY_CODES = ["KeyZ", "KeyX", "KeyC"] as const;

/** Shift + Digit1..8 → class index 2..5 (⇧1–4) or utility 0..2 (⇧6–8). */
export function parseShiftDigit(
  code: string,
): { kind: "class"; index: number } | { kind: "utility"; index: number } | null {
  const m = code.match(/^Digit([1-8])$/);
  if (!m) return null;
  const n = Number(m[1]);
  // ⇧1–4 → class slots 2–5 (after F/R)
  if (n >= 1 && n <= 4) return { kind: "class", index: n + 1 };
  // ⇧5 unused / reserved; ⇧6–8 utility
  if (n >= 6 && n <= 8) return { kind: "utility", index: n - 6 };
  return null;
}

/** Resolve F / R / bare class keys to slot index. */
export function parseClassSkillKey(
  code: string,
  shiftKey: boolean,
): number | null {
  if (shiftKey) {
    const s = parseShiftDigit(code);
    return s?.kind === "class" ? s.index : null;
  }
  if (code === "KeyF") return 0;
  if (code === "KeyR") return 1;
  const zxc = CLASS_SLOT_KEY_CODES.indexOf(
    code as (typeof CLASS_SLOT_KEY_CODES)[number],
  );
  if (zxc >= 0) return zxc;
  return null;
}

export interface ViewerClassSlot {
  name: string;
  skill: SkillDef;
  keyLabel: string;
}

/**
 * Up to 6 class skills for the Danger Room / Foundry class row.
 * Prefer bound skills; fall back to tier skills so the bar is never empty.
 */
export function resolveViewerClassSlots(
  classId: ClassId | null | undefined,
  byClass: Partial<Record<ClassId, ClassBindings>>,
): ViewerClassSlot[] {
  if (!classId) return [];
  const cls = getClass(classId);
  if (!cls) return [];

  const classBinds = byClass[classId] ?? {};
  const fromBinds = Object.entries(classBinds)
    .filter(([, b]) => b.key || b.pad != null || b.animFile)
    .map(([name]) => {
      const found = findSkillInClass(cls, name);
      return found ? { name, skill: found.skill } : null;
    })
    .filter((x): x is { name: string; skill: SkillDef } => x !== null);

  // Fallback: first skills across tiers (auto + pickable)
  const fromTree: { name: string; skill: SkillDef }[] = [];
  if (fromBinds.length < CLASS_SLOT_COUNT) {
    const seen = new Set(fromBinds.map((s) => s.name));
    for (const tier of cls.tiers) {
      for (const sk of tier.skills) {
        if (seen.has(sk.n) || seen.has(sk.id)) continue;
        seen.add(sk.n);
        fromTree.push({ name: sk.n, skill: sk });
        if (fromBinds.length + fromTree.length >= CLASS_SLOT_COUNT) break;
      }
      if (fromBinds.length + fromTree.length >= CLASS_SLOT_COUNT) break;
    }
  }

  const merged = [...fromBinds, ...fromTree].slice(0, CLASS_SLOT_COUNT);
  return merged.map((s, i) => ({
    ...s,
    keyLabel: CLASS_SKILL_KEY_MAP[i]?.label ?? `C${i + 1}`,
  }));
}
