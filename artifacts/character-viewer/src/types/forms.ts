// ── Worge animal-form shapeshifting ──────────────────────────────────────────
// The worge class transforms into animal forms (Bear / Boar / Goat). Each form is
// a self-contained GLB (theHunter: Call of the Wild rig) with a FULL set of baked
// animation clips, so forms never reuse the humanoid Bip001 clips / retargeting —
// they play their own embedded clips by name.
//
// Clip-name matching: most clips are clean (e.g. "bear_attack_01"), but the boar
// export prefixes every clip with its armature action name
// ("wild_boar_walk_fwd_bank_rgt.001|wild_boar_attack_02"). We therefore match by
// the SUFFIX after the last "|", lowercased — see normalizeClip / resolveClip.

export type FormId = "bear" | "boar" | "goat";

export type FormRole = "tank" | "dps" | "travel";

// Lightweight VFX tag fired alongside the ability clip (rendered by AnimalForm).
export type FormEffect = "impact" | "roar" | "dash" | "leap" | "none";

export interface FormAbility {
  /** Hotkey 1..5 */
  key: number;
  name: string;
  /** Embedded GLB clip key (matched by normalized suffix). */
  clipKey: string;
  effect: FormEffect;
  /** One-shot (play once, return to idle) vs. sustained locomotion clip. */
  loop?: boolean;
}

export interface FormConfig {
  id: FormId;
  label: string;
  role: FormRole;
  /** Short role blurb for the grimoire UI. */
  blurb: string;
  /** Static GLB under public/assets/forms/<id>/<id>.glb */
  modelUrl: string;
  /** Worge class emblem (shared) — forms reuse the class emblem for now. */
  emblem: string;
  /** Accent colour (hex) used by the grimoire + VFX flash. */
  accent: string;
  idleClip: string;
  walkClip: string;
  runClip: string;
  abilities: FormAbility[];
}

// Asset base honours Vite's BASE_URL so paths resolve under /viewer and / alike.
const BASE = import.meta.env.BASE_URL;
const formUrl = (id: FormId) => `${BASE}assets/forms/${id}/${id}.glb`;
const WORGE_EMBLEM = `${BASE}assets/class-emblems/worge.webp`;

export const FORM_CATALOG: Record<FormId, FormConfig> = {
  bear: {
    id: "bear",
    label: "Black Bear",
    role: "tank",
    blurb: "Tank — soak hits, taunt, and crush with raw mass.",
    modelUrl: formUrl("bear"),
    emblem: WORGE_EMBLEM,
    accent: "#c98a3a",
    idleClip: "bear_idle_static_pose_01",
    walkClip: "black_bear_walk_fwd",
    runClip: "bear_run_fwd_01",
    abilities: [
      { key: 1, name: "Maul", clipKey: "bear_attack_01", effect: "impact" },
      { key: 2, name: "Roar", clipKey: "bear_idle_alerted_bark_01", effect: "roar" },
      { key: 3, name: "Charge", clipKey: "bear_run_fwd_01", effect: "dash" },
      { key: 4, name: "Scent", clipKey: "bear_idle_smell_01", effect: "none" },
      { key: 5, name: "Leap Slam", clipKey: "bear_low_pose_to_jump_fwd_01", effect: "leap" },
    ],
  },
  boar: {
    id: "boar",
    label: "Wild Boar",
    role: "dps",
    blurb: "DPS — fast, relentless tusk strikes and sprints.",
    modelUrl: formUrl("boar"),
    emblem: WORGE_EMBLEM,
    accent: "#a85a3c",
    idleClip: "wild_boar_idle_pose_01 static",
    walkClip: "wild_boar_walk_fwd_01",
    runClip: "wild_boar_run_fwd_01",
    abilities: [
      { key: 1, name: "Gore", clipKey: "wild_boar_attack_02", effect: "impact" },
      { key: 2, name: "Squeal", clipKey: "wild_boar_idle_bark_01", effect: "roar" },
      { key: 3, name: "Sprint", clipKey: "wild_boar_sprint_fwd_01", effect: "dash" },
      { key: 4, name: "Shake", clipKey: "wild_boar_idle_shake_head_01", effect: "none" },
      { key: 5, name: "Tusk Leap", clipKey: "wild_boar_low_pose_to_jump_135_rgt", effect: "leap" },
    ],
  },
  goat: {
    id: "goat",
    label: "Beceite Ibex",
    role: "travel",
    blurb: "Travel — nimble climbs, canters, and mantles.",
    modelUrl: formUrl("goat"),
    emblem: WORGE_EMBLEM,
    accent: "#8fa3b8",
    idleClip: "beceite_ibex_rest_01",
    walkClip: "beceite_ibex_walk_fwd_01",
    runClip: "beceite_ibex_run_fwd_01",
    abilities: [
      { key: 1, name: "Headbutt", clipKey: "beceite_ibex_hit_chest_front_01", effect: "impact" },
      { key: 2, name: "Mantle", clipKey: "beceite_ibex_low_pose_to_mantle_high", effect: "leap" },
      { key: 3, name: "Canter", clipKey: "beceite_ibex_canter_fwd_01", effect: "dash" },
      { key: 4, name: "Shimmy", clipKey: "beceite_ibex_shimmy_fwd_01", effect: "none" },
      { key: 5, name: "Bound", clipKey: "beceite_ibex_low_pose_to_jump_fwd_01", effect: "leap" },
    ],
  },
};

export const FORM_IDS: FormId[] = ["bear", "boar", "goat"];

// Default slot assignment for a fresh worge: Shift+1 Bear, Shift+2 Boar, Shift+3 Goat.
export const DEFAULT_FORM_SLOTS: Record<1 | 2 | 3, FormId> = {
  1: "bear",
  2: "boar",
  3: "goat",
};

export const ROLE_LABEL: Record<FormRole, string> = {
  tank: "Tank",
  dps: "DPS",
  travel: "Travel",
};

/** Strip any "armature|" action prefix and lowercase, for robust clip matching. */
export function normalizeClip(name: string): string {
  const bar = name.lastIndexOf("|");
  const tail = bar >= 0 ? name.slice(bar + 1) : name;
  return tail.trim().toLowerCase();
}

/**
 * Resolve a desired clip key to an actual AnimationClip name present on the model,
 * matching by normalized suffix. Returns the real name or null if absent.
 */
export function resolveClip(want: string, available: string[]): string | null {
  const target = normalizeClip(want);
  for (const n of available) {
    if (normalizeClip(n) === target) return n;
  }
  // Fall back to a looser contains match (handles minor export drift).
  for (const n of available) {
    if (normalizeClip(n).includes(target)) return n;
  }
  return null;
}
