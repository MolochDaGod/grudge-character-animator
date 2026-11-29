// Flat animation-clip library + input-label helpers used by the Skill Forge.
//
// The Skill Forge lets you bind any clip from the whole animation library to a
// GRUDGE skill, so this module aggregates every source (weapon packs, action,
// locomotion, race-specific, uploads) into:
//   - buildAnimGroups(activeWeapon): ordered <optgroup>-friendly groups, with
//     the currently equipped weapon's combat pack surfaced first.
//   - findClip(file): resolve a saved binding's file string back to its clip.
import {
  LOCOMOTION_ANIMS,
  MOVEMENT_ANIMS,
  ACTION_ANIMS,
  RACE_SPECIFIC_ANIMS,
  WEAPON_PACKS,
} from "./animations";
import { UPLOADED_ANIMS } from "./uploadedAnims";
import type { AnimationClip } from "./animations";
import { ANIM_LIBRARY_BAKED } from "@workspace/game-content";
import { bakedClipUrl } from "@workspace/character-kit";

export interface AnimGroup {
  id: string;
  label: string;
  clips: AnimationClip[];
}

/**
 * Ordered, de-duplicated groups for the animation picker. When `activeWeapon`
 * is supplied, that weapon's combat pack is listed first and flagged so the
 * relevant clips are easiest to reach when authoring weapon-skill animations.
 */
export function buildAnimGroups(activeWeapon?: string): AnimGroup[] {
  const groups: AnimGroup[] = [];
  const used = new Set<string>();
  const add = (id: string, label: string, clips: AnimationClip[]) => {
    const uniq = clips.filter((c) => !used.has(c.file));
    uniq.forEach((c) => used.add(c.file));
    if (uniq.length) groups.push({ id, label, clips: uniq });
  };

  const active = activeWeapon
    ? WEAPON_PACKS.find((p) => p.weapon === activeWeapon)
    : undefined;
  if (active) add(`pack-${active.id}`, `⚔ ${active.label} (equipped)`, active.anims);

  for (const p of WEAPON_PACKS) {
    if (p.weapon !== activeWeapon) add(`pack-${p.id}`, p.label, p.anims);
  }

  add("action", "Action", ACTION_ANIMS);
  add("loco", "Locomotion", [...LOCOMOTION_ANIMS, ...MOVEMENT_ANIMS]);
  add("race", "Race-specific", RACE_SPECIFIC_ANIMS);
  add("uploads", "Uploaded", UPLOADED_ANIMS);
  add(
    "library",
    "Baked library (Bip001)",
    ANIM_LIBRARY_BAKED.filter((a) => a.baked).map((a) => ({
      name: a.label ?? a.key,
      file: bakedClipUrl(a.baked as string),
      pack: a.category,
      category: "combat" as const,
      loop: a.loop,
    })),
  );
  return groups;
}

let CLIP_INDEX: Map<string, AnimationClip> | null = null;

/** Resolve a saved binding's `file` string back to its AnimationClip. */
export function findClip(file: string | null | undefined): AnimationClip | null {
  if (!file) return null;
  if (!CLIP_INDEX) {
    CLIP_INDEX = new Map();
    const all = [
      ...LOCOMOTION_ANIMS,
      ...MOVEMENT_ANIMS,
      ...ACTION_ANIMS,
      ...RACE_SPECIFIC_ANIMS,
      ...UPLOADED_ANIMS,
      ...WEAPON_PACKS.flatMap((p) => p.anims),
      ...ANIM_LIBRARY_BAKED.filter((a) => a.baked).map((a) => ({
        name: a.label ?? a.key,
        file: bakedClipUrl(a.baked as string),
        pack: a.category,
        category: "combat" as const,
        loop: a.loop,
      })),
    ];
    for (const c of all) if (!CLIP_INDEX.has(c.file)) CLIP_INDEX.set(c.file, c);
  }
  return CLIP_INDEX.get(file) ?? null;
}

// ── Input label helpers ───────────────────────────────────────────────────────
const KEY_GLYPHS: Record<string, string> = {
  Space: "␣", ArrowUp: "↑", ArrowDown: "↓", ArrowLeft: "←", ArrowRight: "→",
  Backquote: "`", Minus: "-", Equal: "=", Comma: ",", Period: ".", Slash: "/",
  Semicolon: ";", Quote: "'", BracketLeft: "[", BracketRight: "]", Backslash: "\\",
  Enter: "⏎", Tab: "⇥", ShiftLeft: "⇧", ShiftRight: "⇧",
};

/** Compact, human-readable label for a KeyboardEvent.code. */
export function formatKeyCode(code: string | null): string {
  if (!code) return "—";
  if (code.startsWith("Key")) return code.slice(3);
  if (code.startsWith("Digit")) return code.slice(5);
  if (code.startsWith("Numpad")) return "N" + code.slice(6);
  return KEY_GLYPHS[code] ?? code;
}

// Standard gamepad mapping (Xbox-style face labels).
const PAD_NAMES = [
  "A", "B", "X", "Y", "LB", "RB", "LT", "RT", "Back", "Start",
  "LS", "RS", "D↑", "D↓", "D←", "D→", "Guide",
];

/** Label for a standard-mapping gamepad button index. */
export function formatPadButton(i: number | null): string {
  if (i == null) return "—";
  return PAD_NAMES[i] ?? `B${i}`;
}
