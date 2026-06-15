// ── Worge animal-form shapeshifting ──────────────────────────────────────────
// The worge class transforms into animal forms (Bear / Boar / Goat). Each form is
// a self-contained GLB (theHunter: Call of the Wild rig) with a FULL set of baked
// animation clips, so forms never reuse the humanoid Bip001 clips / retargeting —
// they play their own embedded clips by name.
//
// Each form is treated like a "weapon" whose abilities are the animal's moves:
// every ability has an icon, a hotkey (1-5), a baked clip, a distinct VFX effect,
// and perk text. Forms also carry passive perks (descriptive in this lab — there
// is no stamina/terrain sim — but real flavour for the game layer).
//
// Clip-name matching: most clips are clean (e.g. "bear_attack_01"), but the boar
// export prefixes every clip with its armature action name
// ("wild_boar_walk_fwd_bank_rgt.001|wild_boar_attack_02"). We therefore match by
// the SUFFIX after the last "|", lowercased — see normalizeClip / resolveClip.

export type FormId = "bear" | "boar" | "goat";

export type FormRole = "tank" | "dps" | "travel";

// VFX tag fired alongside the ability clip (rendered by AnimalForm). Each maps to
// a distinct particle/flash archetype + colour.
export type FormEffect =
  | "impact"
  | "roar"
  | "dash"
  | "leap"
  | "bleed"
  | "stun"
  | "taunt"
  | "armor"
  | "counter"
  | "heal"
  | "charge"
  | "dodge"
  | "none";

export interface FormAbility {
  /** Hotkey 1..5 */
  key: number;
  name: string;
  /** lucide-react icon name (resolved by FormAbilityBar). */
  icon: string;
  /** Embedded GLB clip key (matched by normalized suffix). */
  clipKey: string;
  effect: FormEffect;
  /** Perk text shown in the ability bar tooltip + grimoire. */
  desc: string;
  /** One-shot (play once, return to idle) vs. sustained locomotion clip. */
  loop?: boolean;
}

export interface FormPassive {
  name: string;
  /** lucide-react icon name. */
  icon: string;
  desc: string;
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
  passives: FormPassive[];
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
    blurb: "Tank — soak hits, taunt the horde, and stack armour.",
    modelUrl: formUrl("bear"),
    emblem: WORGE_EMBLEM,
    accent: "#c98a3a",
    idleClip: "bear_idle_static_pose_01",
    walkClip: "black_bear_walk_fwd",
    runClip: "bear_run_fwd_01",
    abilities: [
      {
        key: 1,
        name: "Maul",
        icon: "Axe",
        clipKey: "bear_attack_01",
        effect: "impact",
        desc: "Heavy two-paw swipe — frontal cleave damage.",
      },
      {
        key: 2,
        name: "Taunt",
        icon: "Megaphone",
        clipKey: "bear_idle_alerted_bark_01",
        effect: "taunt",
        desc: "Thunderous roar that forces nearby foes to attack you.",
      },
      {
        key: 3,
        name: "Iron Hide",
        icon: "Shield",
        clipKey: "bear_idle_smell_01",
        effect: "armor",
        desc: "Brace and harden — stacks armour (up to 5). Recast to add a layer.",
      },
      {
        key: 4,
        name: "Counter",
        icon: "ShieldHalf",
        clipKey: "bear_low_pose_to_jump_fwd_01",
        effect: "counter",
        desc: "Guard stance — the next incoming hit is parried and returned.",
      },
      {
        key: 5,
        name: "Rejuvenate",
        icon: "HeartPulse",
        clipKey: "bear_idle_smell_01",
        effect: "heal",
        desc: "Lick wounds — a steady heal-over-time on yourself.",
      },
    ],
    passives: [
      { name: "Bulwark", icon: "Anchor", desc: "Greatly reduced knockback — you hold your ground." },
      { name: "Provoke", icon: "Crosshair", desc: "Taunt pulls every foe within range, not just one." },
      { name: "Thick Hide", icon: "Shield", desc: "Iron Hide stacks linger after combat ends." },
    ],
  },
  boar: {
    id: "boar",
    label: "Wild Boar",
    role: "dps",
    blurb: "DPS — relentless tusk strikes that bleed and stun.",
    modelUrl: formUrl("boar"),
    emblem: WORGE_EMBLEM,
    accent: "#a85a3c",
    idleClip: "wild_boar_idle_pose_01 static",
    walkClip: "wild_boar_walk_fwd_01",
    runClip: "wild_boar_run_fwd_01",
    abilities: [
      {
        key: 1,
        name: "Gore",
        icon: "Swords",
        clipKey: "wild_boar_attack_02",
        effect: "bleed",
        desc: "Upward tusk strike that opens a stacking Bleed.",
      },
      {
        key: 2,
        name: "Tusk Toss",
        icon: "Zap",
        clipKey: "wild_boar_idle_shake_head_01",
        effect: "stun",
        desc: "Violent flick of the head — flings and stuns the target.",
      },
      {
        key: 3,
        name: "Charge",
        icon: "Wind",
        clipKey: "wild_boar_sprint_fwd_01",
        effect: "charge",
        desc: "Explosive forward rush that knocks foes aside.",
      },
      {
        key: 4,
        name: "Rend",
        icon: "Droplets",
        clipKey: "wild_boar_low_pose_to_jump_135_rgt",
        effect: "bleed",
        desc: "Savage twisting rip — heavy damage and a deep Bleed.",
      },
      {
        key: 5,
        name: "Squeal",
        icon: "Megaphone",
        clipKey: "wild_boar_idle_bark_01",
        effect: "roar",
        desc: "Frenzied squeal — rallies the pack and unsettles enemies.",
      },
    ],
    passives: [
      { name: "Hemorrhage", icon: "Droplet", desc: "Every attack applies a stacking Bleed." },
      { name: "Thick Skull", icon: "Bone", desc: "Immune to stuns while Charging." },
      { name: "Frenzy", icon: "Flame", desc: "Attack speed rises as your health falls." },
    ],
  },
  goat: {
    id: "goat",
    label: "Beceite Ibex",
    role: "travel",
    blurb: "Travel — leap far, scale cliffs, and never tire.",
    modelUrl: formUrl("goat"),
    emblem: WORGE_EMBLEM,
    accent: "#8fa3b8",
    // Stand on its feet on open (NOT the lying "rest" pose). The goat GLB has no
    // static standing idle, so we loop the walk cycle played IN PLACE (AnimalForm
    // strips its root translation) — the ibex steps in place instead of lying down.
    idleClip: "beceite_ibex_walk_fwd_01",
    walkClip: "beceite_ibex_walk_fwd_01",
    runClip: "beceite_ibex_run_fwd_01",
    abilities: [
      {
        key: 1,
        name: "Leap",
        icon: "ArrowUp",
        clipKey: "beceite_ibex_low_pose_to_jump_fwd_01",
        effect: "leap",
        desc: "Spring high and far — clears wide gaps with a single bound.",
      },
      {
        key: 2,
        name: "Mantle",
        icon: "Mountain",
        clipKey: "beceite_ibex_low_pose_to_mantle_high",
        effect: "leap",
        desc: "Scramble up steep ledges and cliff faces other forms can't.",
      },
      {
        key: 3,
        name: "Canter",
        icon: "Wind",
        clipKey: "beceite_ibex_canter_fwd_01",
        effect: "dash",
        desc: "Swift travel gait — covers ground quickly and tirelessly.",
      },
      {
        key: 4,
        name: "Headbutt",
        icon: "Hammer",
        clipKey: "beceite_ibex_hit_chest_front_01",
        effect: "impact",
        desc: "Ramming headbutt — knocks the target back.",
      },
      {
        key: 5,
        name: "Sure-Step",
        icon: "Footprints",
        clipKey: "beceite_ibex_shimmy_fwd_01",
        effect: "dodge",
        desc: "Nimble sidestep — evade a blow and reposition.",
      },
    ],
    passives: [
      { name: "Fleetfoot", icon: "Gauge", desc: "Stamina drains at half the normal rate." },
      { name: "Cliffwalker", icon: "Mountain", desc: "Scales steep, broken terrain with ease." },
      { name: "Featherfall", icon: "Feather", desc: "Negates fall impact from any height." },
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
