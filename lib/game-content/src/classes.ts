// ── Classes & class skill trees ───────────────────────────────────────────────
//
// The four GRUDGE Warlords classes and their tiered skill trees. Mirrors the
// viewer's class IDs (mage / warrior / ranger / worge) so a character authored
// in the viewer maps 1:1 onto game systems. Each class skill carries the effect
// ids it fires (class skill effects) and an optional bound animation key
// (see animations.ts ANIM_BY_KEY).

export type ClassId = "mage" | "warrior" | "ranger" | "worge";

export interface ClassSkillDef {
  id: string;
  label: string;
  /** Class skill effect ids fired when the skill triggers. */
  effects: string[];
  /** Animation key (animations.ts) played on cast. */
  animKey?: string;
  cooldown?: number;
  description: string;
}

export interface ClassTier {
  /** Unlock level: 0 (auto) / 1 / 5 / 10 / 15 / 20. */
  level: number;
  label: string;
  /** How many skills the player picks from this tier (auto = all). */
  picks: number;
  auto?: boolean;
  skills: ClassSkillDef[];
}

export interface ClassDef {
  id: ClassId;
  name: string;
  role: string;
  /** Theme color used by the UI. */
  color: string;
  /** Gear preset id this class maps onto in the viewer. */
  presetId: string;
  description: string;
  tiers: ClassTier[];
}

// ── Class skill effects ───────────────────────────────────────────────────────
// Placeholder VFX bindings keyed by id; the game's effect system resolves these
// to real shaders/particles later. Shared shape with EffectDef in index.ts.
export interface ClassEffectDef {
  id: string;
  label: string;
  kind: "particle" | "projectile" | "aura" | "impact" | "buff";
  color: string;
  classId: ClassId;
  description: string;
}

export const CLASS_EFFECTS: ClassEffectDef[] = [
  { id: "fx.mage.firebolt", label: "Firebolt", kind: "projectile", color: "#f97316", classId: "mage", description: "Hurled bolt of flame." },
  { id: "fx.mage.frost_nova", label: "Frost Nova", kind: "aura", color: "#38bdf8", classId: "mage", description: "Radial freezing burst." },
  { id: "fx.mage.arcane_shield", label: "Arcane Shield", kind: "buff", color: "#a855f7", classId: "mage", description: "Absorbing ward." },
  { id: "fx.warrior.cleave", label: "Cleave", kind: "impact", color: "#ef4444", classId: "warrior", description: "Wide sweeping strike." },
  { id: "fx.warrior.warcry", label: "War Cry", kind: "aura", color: "#eab308", classId: "warrior", description: "Rallying shout buff." },
  { id: "fx.warrior.ground_slam", label: "Ground Slam", kind: "impact", color: "#a16207", classId: "warrior", description: "Shockwave on impact." },
  { id: "fx.ranger.piercing_shot", label: "Piercing Shot", kind: "projectile", color: "#10b981", classId: "ranger", description: "Armor-piercing arrow." },
  { id: "fx.ranger.volley", label: "Volley", kind: "projectile", color: "#22c55e", classId: "ranger", description: "Arrow rain over an area." },
  { id: "fx.ranger.camouflage", label: "Camouflage", kind: "buff", color: "#15803d", classId: "ranger", description: "Stealth concealment." },
  { id: "fx.worge.maul", label: "Maul", kind: "impact", color: "#f59e0b", classId: "worge", description: "Beast-form rending bite." },
  { id: "fx.worge.howl", label: "Howl", kind: "aura", color: "#d97706", classId: "worge", description: "Fear-inducing howl." },
  { id: "fx.worge.shapeshift", label: "Shapeshift", kind: "buff", color: "#b45309", classId: "worge", description: "Transform into worg form." },
];

export const CLASS_EFFECT_BY_ID: Record<string, ClassEffectDef> = Object.fromEntries(
  CLASS_EFFECTS.map((e) => [e.id, e]),
);

// ── Class trees ────────────────────────────────────────────────────────────────
export const CLASSES: ClassDef[] = [
  {
    id: "mage",
    name: "Mage Priest",
    role: "Primary Healer · Magic DPS · Utility",
    color: "#a855f7",
    presetId: "mage",
    description: "Mana-based shields, blink mobility, and elemental devastation.",
    tiers: [
      {
        level: 0, label: "Initiate", picks: 1, auto: true,
        skills: [
          { id: "mage.firebolt", label: "Firebolt", effects: ["fx.mage.firebolt"], animKey: "sword_attack_a", cooldown: 1, description: "Launch a bolt of fire." },
        ],
      },
      {
        level: 1, label: "Apprentice", picks: 1,
        skills: [
          { id: "mage.frost_nova", label: "Frost Nova", effects: ["fx.mage.frost_nova"], animKey: "sword_attack_b", cooldown: 8, description: "Freeze nearby foes." },
          { id: "mage.arcane_shield", label: "Arcane Shield", effects: ["fx.mage.arcane_shield"], animKey: "sword_block", cooldown: 12, description: "Absorb incoming damage." },
        ],
      },
      {
        level: 5, label: "Adept", picks: 1,
        skills: [
          { id: "mage.blink", label: "Blink", effects: ["fx.mage.arcane_shield"], animKey: "dodge", cooldown: 10, description: "Teleport a short distance." },
          { id: "mage.heal", label: "Mending Light", effects: ["fx.mage.arcane_shield"], animKey: "sword_attack_c", cooldown: 6, description: "Restore an ally's health." },
        ],
      },
    ],
  },
  {
    id: "warrior",
    name: "Warrior",
    role: "Tank · DPS · Paladin",
    color: "#ef4444",
    presetId: "warrior",
    description: "Flexible front-liner — can spec tank, DPS, or paladin.",
    tiers: [
      {
        level: 0, label: "Recruit", picks: 1, auto: true,
        skills: [
          { id: "warrior.cleave", label: "Cleave", effects: ["fx.warrior.cleave"], animKey: "sword_combo_finisher", cooldown: 4, description: "Strike all foes in front." },
        ],
      },
      {
        level: 1, label: "Soldier", picks: 1,
        skills: [
          { id: "warrior.warcry", label: "War Cry", effects: ["fx.warrior.warcry"], animKey: "sword_block", cooldown: 15, description: "Rally allies, boosting damage." },
          { id: "warrior.shield_bash", label: "Shield Bash", effects: ["fx.warrior.ground_slam"], animKey: "shield_bash", cooldown: 6, description: "Stun a target with your shield." },
        ],
      },
      {
        level: 5, label: "Veteran", picks: 1,
        skills: [
          { id: "warrior.ground_slam", label: "Ground Slam", effects: ["fx.warrior.ground_slam"], animKey: "sword_attack_c", cooldown: 12, description: "Shockwave that knocks down." },
          { id: "warrior.charge", label: "Charge", effects: ["fx.warrior.cleave"], animKey: "sword_dash_attack", cooldown: 10, description: "Rush a target and stagger it." },
        ],
      },
    ],
  },
  {
    id: "ranger",
    name: "Ranger Scout",
    role: "Primary DPS · Utility · Off-Tank",
    color: "#10b981",
    presetId: "ranger",
    description: "Dual specialization — ranged master or melee skirmisher.",
    tiers: [
      {
        level: 0, label: "Tracker", picks: 1, auto: true,
        skills: [
          { id: "ranger.piercing_shot", label: "Piercing Shot", effects: ["fx.ranger.piercing_shot"], animKey: "throw_overhand", cooldown: 2, description: "Arrow that pierces armor." },
        ],
      },
      {
        level: 1, label: "Hunter", picks: 1,
        skills: [
          { id: "ranger.volley", label: "Volley", effects: ["fx.ranger.volley"], animKey: "throw_overhand", cooldown: 12, description: "Rain arrows over an area." },
          { id: "ranger.trap", label: "Snare Trap", effects: ["fx.ranger.piercing_shot"], animKey: "plant_seed", cooldown: 14, description: "Place a root trap." },
        ],
      },
      {
        level: 5, label: "Pathfinder", picks: 1,
        skills: [
          { id: "ranger.camouflage", label: "Camouflage", effects: ["fx.ranger.camouflage"], animKey: "slide_start", cooldown: 20, description: "Vanish into the terrain." },
          { id: "ranger.beast_call", label: "Beast Call", effects: ["fx.ranger.camouflage"], animKey: "sword_attack_a", cooldown: 30, description: "Summon a companion beast." },
        ],
      },
    ],
  },
  {
    id: "worge",
    name: "Worg Shapeshifter",
    role: "Primary Tank · Burst DPS · Utility",
    color: "#f59e0b",
    presetId: "warrior",
    description: "Shapeshift into animal forms with different combat roles.",
    tiers: [
      {
        level: 0, label: "Feral", picks: 1, auto: true,
        skills: [
          { id: "worge.maul", label: "Maul", effects: ["fx.worge.maul"], animKey: "unarmed_hook", cooldown: 3, description: "Rending bite attack." },
        ],
      },
      {
        level: 1, label: "Primal", picks: 1,
        skills: [
          { id: "worge.howl", label: "Howl", effects: ["fx.worge.howl"], animKey: "unarmed_spin", cooldown: 16, description: "Terrify nearby enemies." },
          { id: "worge.pounce", label: "Pounce", effects: ["fx.worge.maul"], animKey: "aerial_evade", cooldown: 8, description: "Leap onto a target." },
        ],
      },
      {
        level: 5, label: "Alpha", picks: 1,
        skills: [
          { id: "worge.shapeshift", label: "Shapeshift", effects: ["fx.worge.shapeshift"], animKey: "unarmed_uppercut", cooldown: 2, description: "Swap between worg and humanoid form." },
          { id: "worge.frenzy", label: "Frenzy", effects: ["fx.worge.maul"], animKey: "unarmed_spin", cooldown: 22, description: "Attack speed surge." },
        ],
      },
    ],
  },
];

export const CLASS_BY_ID: Record<ClassId, ClassDef> = Object.fromEntries(
  CLASSES.map((c) => [c.id, c]),
) as Record<ClassId, ClassDef>;

export function classSkillById(id: string): ClassSkillDef | undefined {
  for (const c of CLASSES) {
    for (const t of c.tiers) {
      const s = t.skills.find((s) => s.id === id);
      if (s) return s;
    }
  }
  return undefined;
}
