// ── Authored class-skill bindings (anim + VFX) ─────────────────────────────
//
// Canonical animKey + effect ids for every class-tree skill. worldClassSkills and
// skillVfx read these instead of inferring from label heuristics.

import type { ClassId } from "./classes";

export interface ClassSkillMeta {
  animKey: string;
  effects: string[];
}

/** Keyed by skill id (`mage.fireball`, `warrior.execute`, …). */
export const CLASS_SKILL_META: Record<string, ClassSkillMeta> = {
  // mage
  "mage.leyline": { animKey: "magic_cast_2h", effects: ["fx.mage.arcane_shield"] },
  "mage.mana-shield": { animKey: "sword_block", effects: ["fx.mage.arcane_shield"] },
  "mage.magic-missile": { animKey: "magic_cast", effects: ["fx.mage.firebolt"] },
  "mage.heal": { animKey: "magic_cast_2h", effects: ["fx.mage.arcane_shield"] },
  "mage.fireball": { animKey: "magic_cast", effects: ["fx.mage.firebolt"] },
  "mage.greater-heal": { animKey: "magic_cast_2h", effects: ["fx.mage.arcane_shield"] },
  "mage.lightning-chain": { animKey: "magic_cast", effects: ["fx.mage.firebolt"] },
  "mage.blink": { animKey: "magic_cast", effects: [] },
  "mage.group-heal": { animKey: "magic_cast_2h", effects: ["fx.mage.arcane_shield"] },
  "mage.meteor": { animKey: "magic_cast", effects: ["fx.mage.firebolt"] },
  "mage.portal": { animKey: "magic_cast", effects: [] },
  "mage.archmage": { animKey: "magic_cast", effects: ["fx.mage.arcane_shield"] },
  "mage.reality-tear": { animKey: "magic_cast", effects: ["fx.mage.firebolt"] },

  // warrior
  "warrior.warbound": { animKey: "sword_block", effects: ["fx.warrior.warcry"] },
  "warrior.invulnerability": { animKey: "sword_block", effects: ["fx.warrior.warcry"] },
  "warrior.taunt": { animKey: "sword_block", effects: ["fx.warrior.warcry"] },
  "warrior.quick-strike": { animKey: "sword_attack_a", effects: ["fx.warrior.cleave"] },
  "warrior.damage-surge": { animKey: "sword_attack_a", effects: ["fx.warrior.cleave"] },
  "warrior.guardian-s-aura": { animKey: "sword_block", effects: ["fx.warrior.warcry"] },
  "warrior.dual-wield": { animKey: "sword_attack_a", effects: ["fx.warrior.cleave"] },
  "warrior.shield-specialist": { animKey: "sword_block", effects: ["fx.warrior.warcry"] },
  "warrior.life-drain": { animKey: "sword_attack_a", effects: ["fx.warrior.cleave"] },
  "warrior.execute": { animKey: "sword_combo_finisher", effects: ["fx.warrior.cleave"] },
  "warrior.double-strike": { animKey: "sword_attack_a", effects: ["fx.warrior.cleave"] },
  "warrior.avatar-form": { animKey: "sword_block", effects: ["fx.warrior.warcry"] },
  "warrior.perfect-counter": { animKey: "sword_block", effects: ["fx.warrior.warcry"] },

  // ranger
  "ranger.trail-log": { animKey: "bow_shot", effects: ["fx.ranger.piercing_shot"] },
  "ranger.precision": { animKey: "bow_shot", effects: ["fx.ranger.piercing_shot"] },
  "ranger.power-shot": { animKey: "bow_shot", effects: ["fx.ranger.piercing_shot"] },
  "ranger.stealth-strike": { animKey: "crawl", effects: ["fx.ranger.camouflage"] },
  "ranger.dire-wolf": { animKey: "bow_shot", effects: [] },
  "ranger.great-ape": { animKey: "bow_shot", effects: [] },
  "ranger.war-kangaroo": { animKey: "bow_shot", effects: [] },
  "ranger.multi-shot": { animKey: "bow_shot", effects: ["fx.ranger.volley"] },
  "ranger.shadow-step": { animKey: "crawl", effects: ["fx.ranger.camouflage"] },
  "ranger.explosive-shot": { animKey: "bow_shot", effects: ["fx.ranger.piercing_shot"] },
  "ranger.poison-blade": { animKey: "sword_attack_b", effects: ["fx.ranger.piercing_shot"] },
  "ranger.trap-mastery": { animKey: "throw_overhand", effects: [] },
  "ranger.rain-of-arrows": { animKey: "bow_shot", effects: ["fx.ranger.volley"] },
  "ranger.assassinate": { animKey: "crawl", effects: ["fx.ranger.camouflage"] },
  "ranger.storm-of-arrows": { animKey: "bow_shot", effects: ["fx.ranger.volley"] },
  "ranger.shadow-master": { animKey: "crawl", effects: ["fx.ranger.camouflage"] },

  // worge
  "worge.bear-form": { animKey: "magic_cast_2h", effects: ["fx.worge.shapeshift"] },
  "worge.howl": { animKey: "magic_cast", effects: ["fx.worge.howl"] },
  "worge.pack-hunt": { animKey: "unarmed_hook", effects: ["fx.worge.maul"] },
  "worge.feral-rage": { animKey: "unarmed_spin", effects: ["fx.worge.maul"] },
  "worge.alpha-call": { animKey: "magic_cast", effects: ["fx.worge.howl"] },
  "worge.alpha-bear": { animKey: "magic_cast", effects: ["fx.worge.howl"] },
  "worge.raptor-form": { animKey: "magic_cast_2h", effects: ["fx.worge.shapeshift"] },
  "worge.blood-frenzy": { animKey: "unarmed_spin", effects: ["fx.worge.maul"] },
  "worge.apex-predator": { animKey: "unarmed_spin", effects: ["fx.worge.maul"] },
  "worge.primal-fury": { animKey: "unarmed_spin", effects: ["fx.worge.maul"] },
  "worge.worg-lord": { animKey: "magic_cast_2h", effects: ["fx.worge.shapeshift"] },
  "worge.primal-avatar": { animKey: "magic_cast_2h", effects: ["fx.worge.howl"] },

  // priest
  "priest.dawn-vow": { animKey: "magic_cast_2h", effects: ["fx.priest.heal"] },
  "priest.atonement": { animKey: "magic_cast_2h", effects: ["fx.priest.heal"] },
  "priest.smite": { animKey: "magic_cast", effects: ["fx.mage.firebolt"] },
  "priest.flash-mend": { animKey: "magic_cast_2h", effects: ["fx.priest.heal"] },
  "priest.word-shield": { animKey: "sword_block", effects: ["fx.priest.ward"] },
  "priest.purify": { animKey: "magic_cast", effects: ["fx.priest.heal"] },
  "priest.pain-reflect": { animKey: "sword_block", effects: ["fx.priest.ward"] },
  "priest.mass-dispel": { animKey: "magic_cast", effects: ["fx.priest.ward"] },
  "priest.barrier-dome": { animKey: "magic_cast_2h", effects: ["fx.priest.ward"] },
  "priest.evangelism": { animKey: "magic_cast", effects: ["fx.priest.heal"] },
  "priest.spirit-shell": { animKey: "sword_block", effects: ["fx.priest.ward"] },
  "priest.rapture": { animKey: "magic_cast_2h", effects: ["fx.priest.ward"] },
  "priest.penance": { animKey: "magic_cast", effects: ["fx.priest.heal"] },

  // raider
  "raider.bloodbound": { animKey: "sword_block", effects: ["fx.warrior.warcry"] },
  "raider.riposte-stance": { animKey: "sword_block", effects: ["fx.warrior.warcry"] },
  "raider.overpower": { animKey: "sword_attack_a", effects: ["fx.raider.cleave"] },
  "raider.rend": { animKey: "sword_attack_a", effects: ["fx.warrior.cleave"] },
  "raider.sweeping-strikes": { animKey: "sword_attack_a", effects: ["fx.raider.cleave"] },
  "raider.iron-parry": { animKey: "sword_block", effects: ["fx.warrior.warcry"] },
  "raider.mortal-strike": { animKey: "sword_combo_finisher", effects: ["fx.raider.cleave"] },
  "raider.charge": { animKey: "crawl", effects: ["fx.warrior.ground_slam"] },
  "raider.colossus-smash": { animKey: "sword_combo_finisher", effects: ["fx.warrior.ground_slam"] },
  "raider.die-by-the-sword": { animKey: "sword_block", effects: ["fx.warrior.warcry"] },
  "raider.bladestorm": { animKey: "sword_attack_a", effects: ["fx.warrior.ground_slam"] },
  "raider.recklessness": { animKey: "sword_block", effects: ["fx.warrior.warcry"] },
  "raider.last-stand": { animKey: "sword_block", effects: ["fx.warrior.warcry"] },

  // thief
  "thief.night-log": { animKey: "crawl", effects: ["fx.ranger.camouflage"] },
  "thief.between-the-eyes": { animKey: "bow_shot", effects: ["fx.thief.shot"] },
  "thief.sinister-strike": { animKey: "sword_attack_a", effects: ["fx.warrior.cleave"] },
  "thief.pistol-shot": { animKey: "bow_shot", effects: ["fx.thief.shot"] },
  "thief.blade-flurry": { animKey: "sword_attack_a", effects: ["fx.warrior.cleave"] },
  "thief.grappling-hook": { animKey: "crawl", effects: [] },
  "thief.roll-the-bones": { animKey: "magic_cast", effects: ["fx.ranger.camouflage"] },
  "thief.kidney-shot": { animKey: "sword_attack_b", effects: ["fx.warrior.cleave"] },
  "thief.smoke-bomb": { animKey: "throw_overhand", effects: ["fx.ranger.camouflage"] },
  "thief.adrenaline-rush": { animKey: "crawl", effects: ["fx.warrior.warcry"] },
  "thief.vanish": { animKey: "crawl", effects: ["fx.ranger.camouflage"] },
  "thief.killing-spree": { animKey: "sword_combo_finisher", effects: ["fx.thief.shot"] },
  "thief.dreadblades": { animKey: "sword_attack_a", effects: ["fx.warrior.cleave"] },

  // verduror
  "verduror.grove-root": { animKey: "magic_cast_2h", effects: ["fx.verduror.mist"] },
  "verduror.jade-mist-form": { animKey: "magic_cast_2h", effects: ["fx.verduror.mist"] },
  "verduror.soothing-mist": { animKey: "magic_cast", effects: ["fx.priest.heal"] },
  "verduror.crane-kick": { animKey: "unarmed_spin", effects: ["fx.worge.maul"] },
  "verduror.enveloping-mist": { animKey: "magic_cast_2h", effects: ["fx.verduror.mist"] },
  "verduror.rising-sun-kick": { animKey: "unarmed_hook", effects: ["fx.worge.maul"] },
  "verduror.chi-ji-form": { animKey: "magic_cast_2h", effects: ["fx.verduror.mist"] },
  "verduror.revival": { animKey: "magic_cast_2h", effects: ["fx.priest.heal"] },
  "verduror.detox": { animKey: "magic_cast", effects: ["fx.priest.heal"] },
  "verduror.thunder-focus-tea": { animKey: "magic_cast", effects: ["fx.verduror.mist"] },
  "verduror.essence-font": { animKey: "magic_cast_2h", effects: ["fx.verduror.mist"] },
  "verduror.celestial-form": { animKey: "magic_cast_2h", effects: ["fx.verduror.mist"] },
  "verduror.invoke-serpent": { animKey: "magic_cast", effects: ["fx.verduror.mist"] },
};

export function metaForClassSkill(skillId: string): ClassSkillMeta | undefined {
  return CLASS_SKILL_META[skillId];
}

/** Default primary weapon per class (drives EntitySpec + handoff gear). */
export const CLASS_DEFAULT_WEAPON = {
  mage: "staff",
  priest: "staff",
  warrior: "sword",
  raider: "sword",
  ranger: "bow",
  thief: "dagger",
  worge: "axe",
  verduror: "staff",
} as const satisfies Record<ClassId, import("./index").WeaponType>;

/** Viewer mesh preset id (family kit). Knight look is Worge. */
export const CLASS_GEAR_PRESET: Record<ClassId, string> = {
  warrior: "warrior",
  raider: "warrior",
  mage: "mage",
  priest: "mage",
  ranger: "ranger",
  thief: "ranger",
  worge: "knight",
  verduror: "mage",
};