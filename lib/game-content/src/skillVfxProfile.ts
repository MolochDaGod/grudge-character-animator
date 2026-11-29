// ── Unified skill VFX profile (canonical contract) ───────────────────────────
//
// Shared by the viewer lab preview, /world SkillVfxOverlay + editor, API
// skill-vfx overrides, and the AI assistant patch seam. World persistence
// layers overrides on top of `defaultVfxProfileForNode`.

import { ANIM_BY_KEY } from "./animations";
import { classSkillById, CLASSES, type ClassSkillDef } from "./classes";
import { mergedWeaponSkillNodes, weaponSkillNodeById } from "./weaponSkillCatalog";
import type { WeaponSkillNode } from "./weaponSkills";

export type TravelMode = "none" | "directional" | "spline";
export type StartAnchor = "feet" | "hand" | "chest" | "weaponTip";
export type EndAnchor = "forward" | "ground" | "atPlayer";

/** Full authored/runtime VFX + impact profile for a skill cast. */
export interface SkillVfxProfile {
  castTimeMs: number;
  charge: { enabled: boolean; color: string; size: number };
  cast: { enabled: boolean; color: string; size: number };
  slashTrail: {
    enabled: boolean;
    color: string;
    reach: number;
    arcDeg: number;
    wave: boolean;
    knockback: number;
  };
  travel: {
    mode: TravelMode;
    distance: number;
    arc: number;
    speed: number;
    color: string;
    startAnchor: StartAnchor;
    endAnchor: EndAnchor;
  };
  impact: { enabled: boolean; color: string; size: number };
  ground: { enabled: boolean; color: string };
  aoe: { radius: number; aroundPlayer: boolean };
  physics: { impulse: number; up: number; falloff: boolean };
  /** Ghost silhouettes during dash/leap/blink skills. */
  afterimage: {
    enabled: boolean;
    color: string;
    count: number;
    spacingMs: number;
    fadeMs: number;
    scale: number;
  };
}

/** Alias kept for world editor / API docs that already say SkillVfxConfig. */
export type SkillVfxConfig = SkillVfxProfile;

export type VfxElement =
  | "fire"
  | "frost"
  | "arcane"
  | "nature"
  | "shadow"
  | "arrow"
  | "physical"
  | "earth";

/** Minimal skill shape for VFX derivation (weapon + class trees). */
export type VfxSkillNode = Pick<
  WeaponSkillNode,
  "id" | "label" | "effects" | "animKey" | "description"
> & { rank?: number };

const ELEMENT: Record<
  VfxElement,
  { label: string; color: string; magical: boolean; travel: TravelMode }
> = {
  fire: { label: "Fire", color: "#ff7a1a", magical: true, travel: "directional" },
  frost: { label: "Frost", color: "#5fd6ff", magical: true, travel: "none" },
  arcane: { label: "Arcane", color: "#b06bff", magical: true, travel: "directional" },
  nature: { label: "Nature", color: "#7fe06b", magical: true, travel: "spline" },
  shadow: { label: "Shadow", color: "#9a5cff", magical: true, travel: "none" },
  arrow: { label: "Arrow", color: "#e8d9a0", magical: false, travel: "directional" },
  physical: { label: "Physical", color: "#d8c38a", magical: false, travel: "none" },
  earth: { label: "Earth", color: "#c79a5b", magical: false, travel: "none" },
};

const EFFECT_ELEMENT: Record<string, VfxElement> = {
  "fx.mage.firebolt": "fire",
  "fx.mage.frost_nova": "frost",
  "fx.mage.arcane": "arcane",
  "fx.mage.arcane_shield": "arcane",
  "fx.warrior.warcry": "earth",
  "fx.worge.howl": "shadow",
  "fx.worge.shapeshift": "nature",
  "fx.worge.maul": "physical",
  "fx.warrior.cleave": "physical",
  "fx.warrior.ground_slam": "earth",
  "fx.ranger.piercing_shot": "arrow",
  "fx.ranger.volley": "arrow",
  "fx.ranger.camouflage": "shadow",
  "fx.priest.heal": "arcane",
  "fx.priest.ward": "arcane",
  "fx.raider.cleave": "physical",
  "fx.thief.shot": "arrow",
  "fx.verduror.mist": "nature",
};

function elementFromLabel(label: string): VfxElement {
  const k = label.toLowerCase();
  if (/fire|flame|ember|scorch|burn|ignite/.test(k)) return "fire";
  if (/frost|ice|nova|chill|freeze|glaci/.test(k)) return "frost";
  if (/holy|smite|mend|atonement|penance|bless|divine/.test(k)) return "arcane";
  if (/arcane|magic|rune|spell|mist|jade/.test(k)) return "arcane";
  if (/nature|leaf|thorn|poison|venom|vine|entangle|crane/.test(k)) return "nature";
  if (/shadow|stealth|camou|vanish|smoke/.test(k)) return "shadow";
  if (/shot|arrow|volley|pierc|snipe|pistol/.test(k)) return "arrow";
  if (/slam|quake|earth|ground|crush|bladestorm/.test(k)) return "earth";
  return "physical";
}

export function elementForSkill(node: VfxSkillNode): VfxElement {
  for (const e of node.effects) {
    const hit = EFFECT_ELEMENT[e];
    if (hit) return hit;
  }
  return elementFromLabel(node.label);
}

export function isMagicalSkill(node: VfxSkillNode): boolean {
  return ELEMENT[elementForSkill(node)].magical;
}

export function elementProfile(el: VfxElement): { label: string; color: string } {
  return { label: ELEMENT[el].label, color: ELEMENT[el].color };
}

export function defaultVfxProfileForNode(node: VfxSkillNode): SkillVfxProfile {
  const el = elementForSkill(node);
  const prof = ELEMENT[el];
  const magical = prof.magical;
  const color = prof.color;
  const rank = Math.max(1, node.rank ?? 1);
  const power = 1 + (rank - 1) * 0.45;
  const aroundPlayer = el === "frost" || el === "earth";
  const travelMode: TravelMode = aroundPlayer ? "none" : prof.travel;

  return {
    castTimeMs: magical ? Math.round(350 + (rank - 1) * 150) : 120,
    charge: { enabled: magical, color, size: 0.07 + 0.01 * rank },
    cast: { enabled: true, color, size: magical ? 0.1 : 0.06 },
    slashTrail: {
      enabled: !magical || el === "arcane",
      color: magical ? color : "#fff0c0",
      reach: Math.min(5, (el === "arcane" ? 1.6 : 1.1) + (rank - 1) * 1.1),
      arcDeg: 150,
      wave: el !== "arrow",
      knockback: (magical ? 7 : 5) * power,
    },
    travel: {
      mode: travelMode,
      distance: travelMode === "none" ? 0 : 7 + rank,
      arc: travelMode === "spline" ? 3.5 : 0,
      speed: el === "arrow" ? 26 : 16,
      color,
      startAnchor: magical ? "hand" : "weaponTip",
      endAnchor: aroundPlayer ? "atPlayer" : "forward",
    },
    impact: { enabled: true, color, size: (magical ? 0.12 : 0.08) * power },
    ground: { enabled: magical || el === "earth", color },
    aoe: {
      radius: (aroundPlayer ? 4 : magical ? 3 : 2) * (0.85 + 0.15 * rank),
      aroundPlayer,
    },
    physics: {
      impulse: (magical ? 9 : 5) * power,
      up: magical ? 3 : 1.5,
      falloff: true,
    },
    afterimage: {
      enabled: false,
      color: magical ? color : "#fff0c0",
      count: 4,
      spacingMs: 50,
      fadeMs: 350,
      scale: 0.9,
    },
  };
}

/** @deprecated Use `defaultVfxProfileForNode`. */
export const defaultVfxForSkill = defaultVfxProfileForNode;

export function classSkillAsVfxNode(
  skill: ClassSkillDef,
  tierLevel: number,
): VfxSkillNode {
  return {
    id: skill.id,
    label: skill.label,
    effects: skill.effects,
    animKey: skill.animKey,
    description: skill.description,
    rank: Math.max(1, Math.floor(tierLevel / 5) + 1),
  };
}

export function allClassVfxNodes(): VfxSkillNode[] {
  const out: VfxSkillNode[] = [];
  for (const cls of CLASSES) {
    for (const tier of cls.tiers) {
      for (const sk of tier.skills) {
        if (sk.animKey) out.push(classSkillAsVfxNode(sk, tier.level));
      }
    }
  }
  return out;
}

/** Every weapon + class skill node that can drive VFX derivation. */
export function allVfxSkillNodes(): VfxSkillNode[] {
  return [...mergedWeaponSkillNodes(), ...allClassVfxNodes()];
}

export function vfxNodeBySkillId(skillId: string): VfxSkillNode | null {
  const weapon = weaponSkillNodeById(skillId);
  if (weapon) return weapon;
  const classSk = classSkillById(skillId);
  if (!classSk?.animKey) return null;
  for (const cls of CLASSES) {
    for (const tier of cls.tiers) {
      if (tier.skills.some((s) => s.id === skillId)) {
        return classSkillAsVfxNode(classSk, tier.level);
      }
    }
  }
  return classSkillAsVfxNode(classSk, 1);
}

/** Derived default profile for any weapon or class skill id. */
export function defaultVfxProfileForSkillId(skillId: string): SkillVfxProfile | null {
  const node = vfxNodeBySkillId(skillId);
  return node ? defaultVfxProfileForNode(node) : null;
}

/** Primary burst color for lightweight preview consumers (viewer lab). */
export function previewColorForSkillId(skillId: string, fallback = "#8b5cf6"): string {
  const node = vfxNodeBySkillId(skillId);
  if (!node) return fallback;
  return elementProfile(elementForSkill(node)).color;
}

/** Baked clip path (no `.json`) for a VFX node, if resolvable. */
export function bakedClipForVfxNode(node: VfxSkillNode): string | null {
  if (!node.animKey) return null;
  const def = ANIM_BY_KEY[node.animKey];
  return (def?.baked as string | undefined) ?? null;
}