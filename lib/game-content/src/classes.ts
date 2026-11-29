// ── Classes & class skill trees ───────────────────────────────────────────────
//
// Eight Warlords specs (four families × two). SSOT for trees, not a viewer copy.
// Viewer `grudgeClasses.ts` is a presentation adapter over this module.
//
// Each class skill carries an optional stat bag + glyph (authored), the effect ids
// it fires (forward hook — empty until the effect system binds them) and an
// optional bound animation key (see animations.ts ANIM_BY_KEY).

import { metaForClassSkill } from "./classSkillMeta";
import { iconPathForClassSkill } from "./skillIcons";
import { toSlug } from "./ids";
import {
  CLASS_FOUNDRY_KIT,
  RAW_CLASSES,
  type FoundryClassKit,
  type FoundryStarterItem,
  type FoundryKitSkill,
} from "./foundryCanon";

export type { FoundryClassKit, FoundryStarterItem, FoundryKitSkill };
export { CLASS_FOUNDRY_KIT };

/** Eight Warlords specs (Casting / ObjectStore). Four families × two specs. */
export type ClassId =
  | "warrior"
  | "raider"
  | "mage"
  | "priest"
  | "ranger"
  | "thief"
  | "worge"
  | "verduror";

/** Product family — kit preset / prefab / anim pack. */
export const CLASS_FAMILY: Record<ClassId, "warrior" | "mage" | "ranger" | "worge"> = {
  warrior: "warrior",
  raider: "warrior",
  mage: "mage",
  priest: "mage",
  ranger: "ranger",
  thief: "ranger",
  worge: "worge",
  verduror: "worge",
};

export const PRODUCT_CLASS_IDS: readonly ClassId[] = [
  "mage",
  "priest",
  "warrior",
  "raider",
  "ranger",
  "thief",
  "worge",
  "verduror",
];

/** Studio / HUD family groups — one domain per pair. */
export const CLASS_FAMILY_GROUPS: readonly {
  family: "mage" | "warrior" | "ranger" | "worge";
  label: string;
  domain: string;
  ids: readonly ClassId[];
}[] = [
  { family: "mage", label: "Arcane", domain: "Staff · magic_cast · fire / frost / holy", ids: ["mage", "priest"] },
  { family: "warrior", label: "Arms", domain: "Sword / shield · melee tree · tank or dual-wield", ids: ["warrior", "raider"] },
  { family: "ranger", label: "Hunt", domain: "Longbow · traps · stealth", ids: ["ranger", "thief"] },
  { family: "worge", label: "Forms", domain: "Bear / boar / goat · jade iguana", ids: ["worge", "verduror"] },
];

export const CLASS_DOMAIN: Record<
  ClassId,
  { family: "mage" | "warrior" | "ranger" | "worge"; label: string; domain: string }
> = {
  mage: { family: "mage", label: "Arcane", domain: "Missile, fireball, blink, meteor" },
  priest: { family: "mage", label: "Faith", domain: "Smite, ward, mend, barrier" },
  warrior: { family: "warrior", label: "Guardian", domain: "Taunt, shield, execute, avatar" },
  raider: { family: "warrior", label: "Raider", domain: "Rend, charge, bladestorm" },
  ranger: { family: "ranger", label: "Hunter", domain: "Power shot, traps, volley" },
  thief: { family: "ranger", label: "Outlaw", domain: "Stealth, flurry, vanish" },
  worge: { family: "worge", label: "Worg", domain: "Bear form · pack howl" },
  verduror: { family: "worge", label: "Mist", domain: "Jade iguana · soothing mist" },
};

export interface ClassSkillDef {
  id: string;
  label: string;
  /** Class skill effect ids fired when the skill triggers. */
  effects: string[];
  /** Animation key (animations.ts) played on cast. */
  animKey?: string;
  cooldown?: number;
  /** Glyph fallback from the authored selector. */
  icon?: string;
  /** Root-relative skill icon PNG (`/assets/skills/...`). */
  iconPath?: string;
  /** Loose authored stat bag (Mana / CD / DMG / Range / …). */
  stats?: Record<string, string | number>;
  description: string;
}

export interface ClassTier {
  /** Unlock level: 0 (auto) / 1 / 5 / 10 / 15 / 20. */
  level: number;
  label: string;
  /** How many skills the player picks from this tier (auto = all). */
  picks: number;
  /** Authored hint text, e.g. "Pick 1 of 2" / "Automatic". */
  hint?: string;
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
  kit: FoundryClassKit;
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
  { id: "fx.priest.heal", label: "Heal Light", kind: "buff", color: "#fde68a", classId: "priest", description: "Holy restore." },
  { id: "fx.priest.ward", label: "Word Shield", kind: "aura", color: "#e5e7eb", classId: "priest", description: "Absorbing ward ring." },
  { id: "fx.raider.cleave", label: "Overpower", kind: "impact", color: "#f97316", classId: "raider", description: "Heavy melee impact." },
  { id: "fx.thief.shot", label: "Pistol Shot", kind: "projectile", color: "#64748b", classId: "thief", description: "Close-range shot." },
  { id: "fx.verduror.mist", label: "Jade Mist", kind: "aura", color: "#34d399", classId: "verduror", description: "Ground mist ring." },
];

export const CLASS_EFFECT_BY_ID: Record<string, ClassEffectDef> = Object.fromEntries(
  CLASS_EFFECTS.map((e) => [e.id, e]),
);

export const CLASSES: ClassDef[] = RAW_CLASSES.map((c) => ({
  id: c.id,
  name: c.name,
  role: c.role,
  color: c.color,
  presetId: c.presetId,
  description: c.description,
  kit: CLASS_FOUNDRY_KIT[c.id],
  tiers: c.tiers.map((t) => ({
    level: t.lvl,
    label: t.label,
    hint: t.hint,
    auto: t.auto,
    picks: t.auto ? t.skills.length : t.picks ?? 1,
    skills: t.skills.map((s) => {
      const id = `${c.id}.${toSlug(s.n)}`;
      const meta = metaForClassSkill(id);
      return {
        id,
        label: s.n,
        icon: s.i,
        iconPath: s.iconPath || iconPathForClassSkill(c.id, s.n) || undefined,
        description: s.d,
        stats: s.stats,
        animKey: meta?.animKey,
        effects: meta?.effects ?? [],
      };
    }),
  })),
}));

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

/** Stable digest of the authored class trees (drift detection across apps). */
export function classTreeDigest(): string {
  const rows: string[] = [];
  for (const c of RAW_CLASSES) {
    for (const t of c.tiers) {
      for (const s of t.skills) {
        rows.push(
          `${c.id}|${t.lvl}|${s.n}|${s.d}|${JSON.stringify(s.stats)}`,
        );
      }
    }
  }
  return rows.join("\n");
}
