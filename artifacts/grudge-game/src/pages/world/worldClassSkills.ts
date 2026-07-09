import {
  ANIM_BY_KEY,
  CLASS_BY_ID,
  CLASS_EFFECTS,
  classSkillById,
  skillBlendFor,
  type ClassId,
  type ClassSkillDef,
} from "@workspace/game-content";
import { pickDeterministic } from "@/lib/usePersisted";
import type { WorldSkill } from "./worldSkills";

// ── Class skill bar (dev /world) ─────────────────────────────────────────────
// Five class slots on the Shift row (⇧1–⇧5); Z/X/C remain aliases for slots 0–2.
// to baked clips via inferClassAnimKey until animKey is set on every ClassSkillDef.

export const CLASS_SLOT_COUNT = 5;
/** Legacy Z/X/C aliases — still wired for class slots 0–2. */
export const CLASS_SLOT_KEY_CODES = ["KeyZ", "KeyX", "KeyC"] as const;
export const CLASS_SLOT_LABELS = ["⇧1", "⇧2", "⇧3", "⇧4", "⇧5"];

export type ClassBarSlots = [
  string | null,
  string | null,
  string | null,
  string | null,
  string | null,
];

export const EMPTY_CLASS_BAR: ClassBarSlots = [null, null, null, null, null];

function labelHints(label: string): string {
  return label.toLowerCase();
}

/** Heuristic anim binding until every class skill carries an explicit animKey. */
export function inferClassAnimKey(classId: ClassId, skill: ClassSkillDef): string | undefined {
  if (skill.animKey) return skill.animKey;
  const n = labelHints(skill.label);

  if (classId === "mage") {
    if (n.includes("blink") || n.includes("portal") || n.includes("bolt") || n.includes("fire"))
      return "magic_cast";
    if (n.includes("frost") || n.includes("ice") || n.includes("nova")) return "magic_cast";
    if (n.includes("shield") || n.includes("ward")) return "sword_block";
    if (n.includes("heal") || n.includes("holy") || n.includes("light")) return "magic_cast_2h";
    return "magic_cast";
  }

  if (classId === "warrior") {
    if (n.includes("slam") || n.includes("ground") || n.includes("quake")) return "sword_attack_c";
    if (n.includes("shield") && (n.includes("bash") || n.includes("smash") || n.includes("charge")))
      return "torch_run";
    if (n.includes("charge") || n.includes("dash") || n.includes("lunge")) return "sword_dash_attack";
    if (n.includes("whirl") || n.includes("spin") || n.includes("cleave")) return "unarmed_spin";
    if (n.includes("finisher") || n.includes("execute")) return "sword_attack_a";
    if (n.includes("cry") || n.includes("shout") || n.includes("block")) return "sword_block";
    // Default warrior basic = simple slash attacks (1H light).
    return "sword_combo_finisher";
  }

  if (classId === "ranger") {
    if (n.includes("shot") || n.includes("arrow") || n.includes("bolt") || n.includes("aim"))
      return "bow_shot";
    if (n.includes("volley") || n.includes("multi")) return "bow_shot";
    if (n.includes("trap") || n.includes("snare")) return "throw_overhand";
    if (n.includes("camouflage") || n.includes("stealth") || n.includes("shadow"))
      return "crawl";
    if (n.includes("pierce") || n.includes("throw")) return "throw_overhand";
    return "bow_shot";
  }

  // worge
  if (n.includes("howl") || n.includes("fear")) return "magic_cast";
  if (n.includes("shift") || n.includes("form") || n.includes("bear") || n.includes("raptor"))
    return "magic_cast_2h";
  if (n.includes("fury") || n.includes("predator") || n.includes("primal")) return "unarmed_spin";
  if (n.includes("spin") || n.includes("whirl")) return "unarmed_spin";
  if (n.includes("maul") || n.includes("bite") || n.includes("claw")) return "unarmed_hook";
  return "unarmed_hook";
}

function inferClassEffects(classId: ClassId, skill: ClassSkillDef): string[] {
  if (skill.effects.length) return skill.effects;
  const n = labelHints(skill.label);
  const pool = CLASS_EFFECTS.filter((e) => e.classId === classId);
  for (const fx of pool) {
    const slug = fx.id.split(".").pop() ?? "";
    if (n.includes(slug.replace(/_/g, " ")) || n.includes(slug)) return [fx.id];
  }
  if (classId === "mage" && (n.includes("fire") || n.includes("bolt"))) return ["fx.mage.firebolt"];
  if (classId === "mage" && n.includes("frost")) return ["fx.mage.frost_nova"];
  if (classId === "warrior" && (n.includes("slam") || n.includes("ground"))) return ["fx.warrior.ground_slam"];
  if (classId === "warrior") return ["fx.warrior.cleave"];
  if (classId === "ranger") return ["fx.ranger.piercing_shot"];
  return ["fx.worge.maul"];
}

function parseCooldown(skill: ClassSkillDef): number | undefined {
  if (skill.cooldown != null) return skill.cooldown;
  const cd = skill.stats?.CD;
  if (typeof cd === "number") return cd;
  if (typeof cd === "string") {
    const m = cd.match(/([\d.]+)/);
    if (m) return parseFloat(m[1]);
  }
  return undefined;
}

function parseManaCost(skill: ClassSkillDef): number {
  const mana = skill.stats?.Mana;
  if (typeof mana === "number") return mana;
  if (typeof mana === "string") {
    const m = mana.match(/([\d.]+)/);
    if (m) return parseFloat(m[1]);
  }
  return 12;
}

export function classSkillToWorldSkill(skill: ClassSkillDef, classId: ClassId): WorldSkill | null {
  const animKey = inferClassAnimKey(classId, skill);
  if (!animKey) return null;
  const def = ANIM_BY_KEY[animKey];
  if (!def?.baked) return null;
  const magical =
    classId === "mage" ||
    labelHints(skill.label).includes("magic") ||
    labelHints(skill.label).includes("arcane") ||
    labelHints(skill.label).includes("holy");
  const cd = parseCooldown(skill);
  const mana = parseManaCost(skill);
  return {
    id: skill.id,
    label: skill.label,
    iconPath: skill.iconPath,
    animKey,
    baked: def.baked,
    description: skill.description,
    cooldown: cd,
    damage: magical ? 24 : 18,
    damageType: magical ? "magical" : "physical",
    cost: magical ? { mana } : { stamina: Math.max(8, Math.round(mana * 0.6)) },
    effects: inferClassEffects(classId, skill),
    blend: skillBlendFor(skill.id, animKey),
    slotKind: "ability",
  };
}

export function isClassSkillUnlocked(
  classId: ClassId,
  tierLevel: number,
  tier: { auto?: boolean; picks: number; skills: ClassSkillDef[] },
  skillId: string,
  entityLevel: number,
  skillStore: Record<string, string[]>,
  devUnlockAll: boolean,
): boolean {
  if (devUnlockAll) return true;
  if (entityLevel < tierLevel) return false;
  if (tier.auto) return true;
  const key = `${classId}:${tierLevel}`;
  const stored = skillStore[key];
  const chosen = stored
    ? new Set(stored)
    : pickDeterministic(
        `dev:${classId}:${tierLevel}`,
        tier.skills.map((s) => s.id),
        tier.picks,
      );
  return chosen.has(skillId);
}

/** All class skills the player can assign to the ⇧1–⇧5 bar. */
export function listUnlockedClassSkills(
  classId: ClassId,
  entityLevel: number,
  skillStore: Record<string, string[]>,
  devUnlockAll: boolean,
): ClassSkillDef[] {
  const cls = CLASS_BY_ID[classId];
  const out: ClassSkillDef[] = [];
  for (const tier of cls.tiers) {
    for (const sk of tier.skills) {
      if (isClassSkillUnlocked(classId, tier.level, tier, sk.id, entityLevel, skillStore, devUnlockAll)) {
        out.push(sk);
      }
    }
  }
  return out;
}

export function defaultClassBar(
  classId: ClassId,
  entityLevel: number,
  skillStore: Record<string, string[]>,
  devUnlockAll: boolean,
): ClassBarSlots {
  const playable = listUnlockedClassSkills(classId, entityLevel, skillStore, devUnlockAll)
    .map((sk) => classSkillToWorldSkill(sk, classId))
    .filter((s): s is WorldSkill => s !== null)
    .slice(0, CLASS_SLOT_COUNT);
  return [
    playable[0]?.id ?? null,
    playable[1]?.id ?? null,
    playable[2]?.id ?? null,
    playable[3]?.id ?? null,
    playable[4]?.id ?? null,
  ];
}

export function resolveClassBarSkills(
  classId: ClassId,
  bar: ClassBarSlots,
): (WorldSkill | null)[] {
  return bar.map((id) => {
    if (!id) return null;
    const def = classSkillById(id);
    if (!def) return null;
    return classSkillToWorldSkill(def, classId);
  });
}