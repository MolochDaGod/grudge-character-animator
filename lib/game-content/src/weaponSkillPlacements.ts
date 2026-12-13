// ── Top-tier weapon-skill placements (anim + VFX + motion) ───────────────────
//
// The API matrix assigns anims by hotbar slot index; this layer re-authors each
// feed skill with semantic baked clips, catalog effects, slash/impact tuning, and
// afterimage motion for dashes/leaps/blinks.

import type { SkillVfxProfile } from "./skillVfxProfile";
import type { WeaponSkillNode } from "./weaponSkills";

/** Partial VFX profile patch (deep-merged onto catalog/derived defaults). */
export type SkillVfxPatch = {
  castTimeMs?: number;
  charge?: Partial<SkillVfxProfile["charge"]>;
  cast?: Partial<SkillVfxProfile["cast"]>;
  slashTrail?: Partial<SkillVfxProfile["slashTrail"]>;
  travel?: Partial<SkillVfxProfile["travel"]>;
  impact?: Partial<SkillVfxProfile["impact"]>;
  ground?: Partial<SkillVfxProfile["ground"]>;
  aoe?: Partial<SkillVfxProfile["aoe"]>;
  physics?: Partial<SkillVfxProfile["physics"]>;
  afterimage?: Partial<SkillVfxProfile["afterimage"]>;
};

export interface WeaponSkillPlacement {
  animKey?: string;
  effects?: string[];
  /** Catalog effect id (vfxEffectCatalog). */
  effectId?: string;
  blend?: number;
  castExtend?: number;
  followAnimKey?: string;
  vfx?: SkillVfxPatch;
}

type MotionArchetype =
  | "slash"
  | "thrust"
  | "overhead"
  | "dash"
  | "leap"
  | "spin"
  | "slam"
  | "block"
  | "buff"
  | "heal"
  | "bolt"
  | "nova"
  | "wave"
  | "shot"
  | "volley"
  | "explosive"
  | "reload"
  | "gun_melee"
  | "stealth"
  | "poison"
  | "pull"
  | "drain"
  | "trap";

const ARCHETYPE: Record<
  MotionArchetype,
  {
    animKey: string;
    effectId: string;
    effects: string[];
    blend?: number;
    castExtend?: number;
    vfx?: SkillVfxPatch;
  }
> = {
  slash: {
    animKey: "sword_attack_a",
    effectId: "getsuga_slash",
    effects: ["fx.warrior.cleave"],
    vfx: {
      slashTrail: { enabled: true, reach: 2.2, arcDeg: 155, wave: true, knockback: 7 },
      impact: { enabled: true, size: 0.1 },
    },
  },
  thrust: {
    animKey: "sword_attack_b",
    effectId: "getsuga_slash",
    effects: ["fx.warrior.cleave"],
    vfx: {
      slashTrail: { enabled: true, reach: 2.6, arcDeg: 40, wave: true, knockback: 6 },
      travel: { mode: "directional", distance: 4, speed: 22 },
    },
  },
  overhead: {
    animKey: "sword_attack_c",
    effectId: "getsuga_slash",
    effects: ["fx.warrior.cleave"],
    vfx: {
      slashTrail: { enabled: true, reach: 2.8, arcDeg: 90, wave: true, knockback: 9 },
      impact: { enabled: true, size: 0.14 },
      physics: { impulse: 11, up: 2 },
    },
  },
  dash: {
    animKey: "sword_dash_attack",
    effectId: "getsuga_slash",
    effects: ["fx.warrior.cleave"],
    blend: 0.88,
    vfx: {
      slashTrail: { enabled: true, reach: 3.2, arcDeg: 120, wave: true, knockback: 8 },
      afterimage: { enabled: true, count: 5, spacingMs: 45, fadeMs: 320, scale: 0.92 },
    },
  },
  leap: {
    animKey: "run_jump_attack",
    effectId: "getsuga_slash",
    effects: ["fx.warrior.cleave"],
    vfx: {
      slashTrail: { enabled: true, reach: 3.5, arcDeg: 130, wave: true, knockback: 10 },
      afterimage: { enabled: true, count: 4, spacingMs: 55, fadeMs: 380, scale: 0.95 },
      impact: { enabled: true, size: 0.16 },
      physics: { impulse: 12, up: 3.5 },
    },
  },
  spin: {
    animKey: "unarmed_spin",
    effectId: "getsuga_slash",
    effects: ["fx.warrior.cleave"],
    vfx: {
      slashTrail: { enabled: true, reach: 3.8, arcDeg: 360, wave: true, knockback: 9 },
      aoe: { radius: 3.6, aroundPlayer: true },
    },
  },
  slam: {
    animKey: "sword_combo_finisher",
    effectId: "frost_wave",
    effects: ["fx.warrior.ground_slam"],
    vfx: {
      slashTrail: { enabled: true, reach: 3, arcDeg: 180, wave: true, knockback: 11 },
      ground: { enabled: true },
      impact: { enabled: true, size: 0.18 },
      aoe: { radius: 4.2, aroundPlayer: false },
      physics: { impulse: 13, up: 4 },
    },
  },
  block: {
    animKey: "sword_block",
    effectId: "arcane_swirl",
    effects: ["fx.mage.arcane_shield"],
    blend: 0.75,
    vfx: {
      charge: { enabled: true, size: 0.09 },
      cast: { enabled: true, size: 0.08 },
      slashTrail: { enabled: false },
      travel: { mode: "none" },
      aoe: { radius: 2.2, aroundPlayer: true },
      physics: { impulse: 0, up: 0, falloff: false },
    },
  },
  buff: {
    animKey: "magic_cast",
    effectId: "arcane_swirl",
    effects: ["fx.mage.arcane"],
    blend: 0.55,
    castExtend: 1.8,
    vfx: {
      charge: { enabled: true, size: 0.1 },
      cast: { enabled: true, size: 0.12 },
      slashTrail: { enabled: false },
      travel: { mode: "none" },
      aoe: { radius: 2.8, aroundPlayer: true },
    },
  },
  heal: {
    animKey: "magic_cast_2h",
    effectId: "holy_hands",
    effects: ["fx.mage.arcane"],
    blend: 0.55,
    castExtend: 1.8,
    vfx: {
      charge: { enabled: true, size: 0.09 },
      cast: { enabled: true, size: 0.11 },
      slashTrail: { enabled: false },
      travel: { mode: "none" },
      aoe: { radius: 3.5, aroundPlayer: true },
      physics: { impulse: 0, up: 0, falloff: false },
    },
  },
  bolt: {
    // Quick staff bolt pose (not full cast plant).
    animKey: "staffattack",
    effectId: "fireball",
    effects: ["fx.mage.firebolt"],
    blend: 0.55,
    castExtend: 1.05,
    vfx: {
      travel: { mode: "directional", distance: 9, speed: 20, startAnchor: "hand" },
      impact: { enabled: true, size: 0.13 },
    },
  },
  nova: {
    animKey: "magic_cast_2h",
    effectId: "ice_lightning_burst",
    effects: ["fx.mage.frost_nova"],
    blend: 0.7,
    castExtend: 1.8,
    vfx: {
      slashTrail: { enabled: true, reach: 4, arcDeg: 360, wave: true },
      ground: { enabled: true },
      aoe: { radius: 4.8, aroundPlayer: true },
      physics: { impulse: 8, up: 2 },
    },
  },
  wave: {
    animKey: "magic_cast_2h",
    effectId: "frost_wave",
    effects: ["fx.mage.frost_nova"],
    blend: 0.65,
    castExtend: 1.8,
    vfx: {
      slashTrail: { enabled: true, reach: 4.5, arcDeg: 360, wave: true, knockback: 8 },
      ground: { enabled: true },
      aoe: { radius: 4.5, aroundPlayer: true },
    },
  },
  shot: {
    animKey: "bow_shot",
    effectId: "fireball",
    effects: ["fx.ranger.piercing_shot"],
    blend: 0.65,
    vfx: {
      slashTrail: { enabled: false },
      travel: { mode: "directional", distance: 10, speed: 28, startAnchor: "weaponTip" },
      impact: { enabled: true, size: 0.1 },
    },
  },
  volley: {
    animKey: "bow_shot",
    effectId: "fire_wisps",
    effects: ["fx.ranger.volley"],
    blend: 0.7,
    vfx: {
      travel: { mode: "directional", distance: 8, speed: 22 },
      aoe: { radius: 3, aroundPlayer: false },
    },
  },
  explosive: {
    animKey: "throw_overhand",
    effectId: "inferno",
    effects: ["fx.ranger.piercing_shot"],
    blend: 0.8,
    vfx: {
      travel: { mode: "spline", distance: 9, arc: 2.5, speed: 18 },
      impact: { enabled: true, size: 0.2 },
      ground: { enabled: true },
      aoe: { radius: 4.5, aroundPlayer: false },
      physics: { impulse: 14, up: 4 },
    },
  },
  reload: {
    animKey: "rifle_reload",
    effectId: "arcane_swirl",
    effects: ["fx.ranger.piercing_shot"],
    blend: 0.85,
    vfx: {
      charge: { enabled: true, size: 0.06 },
      slashTrail: { enabled: false },
      travel: { mode: "none" },
      aoe: { radius: 1.5, aroundPlayer: true },
      physics: { impulse: 0, up: 0, falloff: false },
    },
  },
  gun_melee: {
    animKey: "rifle_melee",
    effectId: "getsuga_slash",
    effects: ["fx.warrior.cleave"],
    blend: 0.85,
    vfx: {
      slashTrail: { enabled: true, reach: 1.8, arcDeg: 90, wave: true, knockback: 6 },
      impact: { enabled: true, size: 0.11 },
    },
  },
  stealth: {
    animKey: "crouch_idle",
    effectId: "poison_cloud",
    effects: ["fx.ranger.camouflage"],
    blend: 0.7,
    vfx: {
      slashTrail: { enabled: false },
      travel: { mode: "none" },
      afterimage: { enabled: true, count: 3, spacingMs: 60, fadeMs: 400, scale: 0.85 },
      aoe: { radius: 2.5, aroundPlayer: true },
    },
  },
  poison: {
    animKey: "unarmed_hook",
    effectId: "poison_cloud",
    effects: ["fx.ranger.camouflage"],
    vfx: {
      slashTrail: { enabled: true, reach: 1.6, arcDeg: 60, wave: false },
      travel: { mode: "directional", distance: 3, speed: 14, endAnchor: "ground" },
      ground: { enabled: true },
      aoe: { radius: 3.2, aroundPlayer: false },
    },
  },
  pull: {
    animKey: "magic_cast",
    effectId: "arcane_swirl",
    effects: ["fx.mage.arcane"],
    blend: 0.6,
    castExtend: 1.8,
    vfx: {
      travel: { mode: "directional", distance: 6, speed: 18, endAnchor: "atPlayer" },
      impact: { enabled: true, size: 0.12 },
    },
  },
  drain: {
    animKey: "magic_cast_2h",
    effectId: "poison_cloud",
    effects: ["fx.ranger.camouflage"],
    blend: 0.55,
    castExtend: 2,
    vfx: {
      charge: { enabled: true, size: 0.1 },
      travel: { mode: "none" },
      aoe: { radius: 3.8, aroundPlayer: true },
    },
  },
  trap: {
    animKey: "throw_overhand",
    effectId: "frost_wave",
    effects: ["fx.ranger.piercing_shot"],
    blend: 0.75,
    vfx: {
      travel: { mode: "directional", distance: 5, speed: 12, endAnchor: "ground" },
      ground: { enabled: true },
      impact: { enabled: true, size: 0.09 },
      aoe: { radius: 2.8, aroundPlayer: false },
      physics: { impulse: 2, up: 0.5 },
    },
  },
};

/** Explicit per-skill archetype (wins over keyword inference). */
const SKILL_ARCHETYPE: Record<string, MotionArchetype> = {
  // Sword
  sword_vengeful_slash: "slash",
  sword_lunging_strike: "thrust",
  sword_fearful_swipe: "dash",
  sword_blood_rush: "dash",
  sword_iron_grudge: "block",
  sword_clan_charge: "leap",
  // Axe
  axe_rending_chop: "overhead",
  axe_lunging_chop: "thrust",
  axe_ground_slam: "slam",
  axe_adrenaline_surge: "buff",
  axe_whirl_pain: "spin",
  axe_bloodletting: "leap",
  // Bow
  bow_quick_shot: "shot",
  bow_aimed_shot: "shot",
  bow_fire_arrow: "explosive",
  bow_multishot: "volley",
  bow_piercing: "shot",
  bow_bear_trap: "trap",
  // Crossbow
  xbow_heavy_bolt: "shot",
  xbow_rapid_fire: "volley",
  xbow_explosive_round: "explosive",
  xbow_knockback_bolt: "shot",
  xbow_trap_bolt: "trap",
  xbow_sniper_shot: "shot",
  // Gun
  gun_grudge_shot: "shot",
  gun_reload: "reload",
  gun_quick_reload: "reload",
  gun_smoke_shot: "shot",
  gun_explosive_round: "shot",
  gun_flame_burst: "shot",
  gun_sniper_round: "shot",
  // Dagger
  dagger_shadow_stab: "thrust",
  dagger_chain_slash: "dash",
  dagger_poison_shiv: "stealth",
  dagger_phantom_dash: "dash",
  dagger_assassin_focus: "buff",
  dagger_lunging_stabs: "thrust",
  // Staff
  staff_fire_bolt: "bolt",
  staff_frost_bolt: "bolt",
  staff_holy_light: "heal",
  staff_flame_wave: "wave",
  staff_ice_nova: "nova",
  staff_divine_wave: "wave",
  // Hammer
  hammer_earthshatter: "slam",
  hammer_skullbash: "overhead",
  hammer_ground_pound: "slam",
  hammer_thunderous_charge: "dash",
  hammer_quake_strike: "spin",
  hammer_iron_skin: "block",
  // Greatsword
  gs_cleave: "slash",
  gs_overhead: "overhead",
  gs_executioner: "dash",
  gs_whirlwind: "spin",
  gs_impale: "thrust",
  gs_giant_reach: "slash",
  // Greataxe
  ga_brutal: "overhead",
  ga_rending: "spin",
  ga_skull_split: "overhead",
  ga_primal_rage: "buff",
  ga_berserker_charge: "dash",
  ga_war_cry: "wave",
  // Spear
  spear_thrust: "thrust",
  spear_lunge: "dash",
  spear_sweep: "slash",
  spear_javelin: "explosive",
  spear_vault: "leap",
  spear_wall: "trap",
  // Mace
  mace_holy_strike: "slash",
  mace_crushing: "overhead",
  mace_judgement: "slam",
  mace_sanctify: "heal",
  mace_divine_rush: "dash",
  mace_consecrate: "wave",
  // Wand
  wand_missile: "bolt",
  wand_pulse: "nova",
  wand_void_bolt: "bolt",
  wand_blink: "dash",
  wand_barrier: "block",
  wand_time_warp: "buff",
  // Scythe
  scythe_reap: "slash",
  scythe_harvest: "overhead",
  scythe_embrace: "pull",
  scythe_shadow_step: "stealth",
  scythe_life_drain: "drain",
  scythe_chains: "nova",
};

/** Per-skill fine-tuning on top of archetype defaults. */
const SKILL_OVERRIDES: Record<string, WeaponSkillPlacement> = {
  staff_frost_bolt: {
    animKey: "staffattack",
    effectId: "ice_lightning_burst",
    effects: ["fx.mage.frost_nova"],
    vfx: { travel: { color: "#5fd6ff" }, impact: { color: "#5fd6ff" } },
  },
  staff_fire_bolt: {
    animKey: "staffattack",
    vfx: { travel: { color: "#ff7a1a" }, impact: { color: "#ff5a1e" } },
  },
  staff_flame_wave: {
    effectId: "inferno",
    effects: ["fx.mage.firebolt"],
    vfx: { slashTrail: { color: "#ff5a1e" }, ground: { color: "#ff4400" } },
  },
  staff_divine_wave: {
    animKey: "magic_cast_2h",
    effectId: "moon_beam",
    vfx: { aoe: { aroundPlayer: true, radius: 5 } },
  },
  bow_fire_arrow: { effectId: "fireball", vfx: { travel: { color: "#ff7a1a" } } },
  bow_piercing: { castExtend: 1.4, vfx: { travel: { distance: 14, speed: 32 } } },
  bow_aimed_shot: { castExtend: 1.3, vfx: { charge: { enabled: true, size: 0.07 } } },
  gun_grudge_shot: { animKey: "rifle_fire" },
  gun_reload: { animKey: "rifle_reload" },
  gun_quick_reload: { animKey: "rifle_reload" },
  gun_smoke_shot: { animKey: "rifle_fire_2" },
  gun_explosive_round: { animKey: "rifle_fire_2", effectId: "inferno" },
  gun_flame_burst: { animKey: "rifle_fire_2", effectId: "inferno" },
  gun_sniper_round: {
    animKey: "rifle_fire",
    castExtend: 1.5,
    vfx: { charge: { enabled: true }, travel: { distance: 16 } },
  },
  // Hammer / spear family openers for skill fidelity.
  hammer_earthshatter: {
    animKey: "sword_attack_c",
    vfx: { ground: { enabled: true }, aoe: { radius: 4.5 } },
  },
  hammer_skullbash: { animKey: "attack3" },
  hammer_ground_pound: { animKey: "spin_low" },
  hammer_thunderous_charge: { animKey: "torch_run" },
  spear_thrust: { animKey: "sword_attack_b" },
  spear_lunge: { animKey: "sword_attack_a" },
  spear_sweep: { animKey: "spin_low" },
  xbow_sniper_shot: { animKey: "bow_shot", castExtend: 1.4, vfx: { travel: { distance: 14 } } },
  dagger_phantom_dash: {
    animKey: "sword_dash_attack",
    effectId: "poison_cloud",
    vfx: { afterimage: { enabled: true, count: 6, spacingMs: 35, fadeMs: 280, color: "#9a5cff" } },
  },
  scythe_shadow_step: {
    animKey: "sword_dash_attack",
    vfx: { afterimage: { enabled: true, count: 5, spacingMs: 40, fadeMs: 300, color: "#7a4aff" } },
  },
  wand_void_bolt: { effectId: "arcane_swirl", effects: ["fx.mage.arcane"] },
  wand_blink: {
    animKey: "sword_dash_attack",
    effectId: "arcane_swirl",
    vfx: { afterimage: { enabled: true, count: 7, spacingMs: 30, fadeMs: 250, color: "#b06bff" } },
  },
  gs_giant_reach: { effectId: "getsuga_slash", vfx: { slashTrail: { reach: 4.8, wave: true } } },
  ga_war_cry: { animKey: "magic_cast", effectId: "frost_wave" },
  spear_javelin: { animKey: "throw_overhand" },
  mace_judgement: { animKey: "shield_bash" },
};

function inferArchetype(node: WeaponSkillNode): MotionArchetype | null {
  const direct = SKILL_ARCHETYPE[node.id];
  if (direct) return direct;

  const hay = `${node.id} ${node.label} ${node.description ?? ""}`.toLowerCase();
  if (/reload|reloa/.test(hay)) return "reload";
  if (/trap|root|snare|bear/.test(hay)) return "trap";
  if (/blink|phantom|shadow.?step|dash|rush|charge(?!d)/.test(hay)) return "dash";
  if (/leap|jump|vault|charge/.test(hay)) return "leap";
  if (/whirl|spin|cyclone/.test(hay)) return "spin";
  if (/slam|pound|earth|quake|shatter/.test(hay)) return "slam";
  if (/block|barrier|skin|grudge|shield|sanctify|iron/.test(hay)) return "block";
  if (/heal|holy|divine|light|sanct/.test(hay)) return "heal";
  if (/nova|blizzard|burst/.test(hay)) return "nova";
  if (/wave|cone|surge/.test(hay)) return "wave";
  if (/drain|channel/.test(hay)) return "drain";
  if (/pull|embrace|chain/.test(hay)) return "pull";
  if (/poison|venom|shiv|toxic/.test(hay)) return /stealth|crawl|shadow/.test(hay) ? "stealth" : "poison";
  if (/explosive|inferno|meteor|flame.?burst|fire.?arrow/.test(hay)) return "explosive";
  if (/volley|multishot|rapid|wisp/.test(hay)) return "volley";
  if (/sniper|aimed|pierc|shot|bolt|arrow/.test(hay)) return "shot";
  if (/frost|ice/.test(hay)) return "bolt";
  if (/fire|flame|bolt/.test(hay)) return "bolt";
  if (/buff|rage|focus|warp|adrenaline|primal/.test(hay)) return "buff";
  if (/overhead|skull|execution|chop|rend/.test(hay)) return "overhead";
  if (/thrust|lunge|stab|impale|pierc/.test(hay)) return "thrust";
  if (/cleave|slash|swipe|reap/.test(hay)) return "slash";
  if (/gun|rifle|round/.test(hay)) return "shot";
  if (/melee|bash|strike/.test(hay)) return "gun_melee";
  return null;
}

function archetypePlacement(arch: MotionArchetype): WeaponSkillPlacement {
  const base = ARCHETYPE[arch];
  return {
    animKey: base.animKey,
    effects: [...base.effects],
    effectId: base.effectId,
    blend: base.blend,
    castExtend: base.castExtend,
    vfx: base.vfx ? JSON.parse(JSON.stringify(base.vfx)) : undefined,
  };
}

function mergePlacement(
  base: WeaponSkillPlacement,
  patch: WeaponSkillPlacement,
): WeaponSkillPlacement {
  return {
    animKey: patch.animKey ?? base.animKey,
    effects: patch.effects ?? base.effects,
    effectId: patch.effectId ?? base.effectId,
    blend: patch.blend ?? base.blend,
    castExtend: patch.castExtend ?? base.castExtend,
    followAnimKey: patch.followAnimKey ?? base.followAnimKey,
    vfx: mergeVfxPatch(base.vfx, patch.vfx),
  };
}

/** Deep-merge partial VFX patches (used by placements + runtime overrides). */
export function mergeVfxPatch(
  base: SkillVfxPatch | undefined,
  patch: SkillVfxPatch | undefined,
): SkillVfxPatch | undefined {
  if (!base && !patch) return undefined;
  if (!base) return patch ? JSON.parse(JSON.stringify(patch)) : undefined;
  if (!patch) return JSON.parse(JSON.stringify(base));
  const out: SkillVfxPatch = JSON.parse(JSON.stringify(base));
  if (patch.castTimeMs !== undefined) out.castTimeMs = patch.castTimeMs;
  for (const key of [
    "charge",
    "cast",
    "slashTrail",
    "travel",
    "impact",
    "ground",
    "aoe",
    "physics",
    "afterimage",
  ] as const) {
    if (patch[key]) out[key] = { ...out[key], ...patch[key] };
  }
  return out;
}

/** Apply a partial VFX patch onto a full profile (placements + editor). */
export function applyVfxPatchToProfile(
  profile: SkillVfxProfile,
  patch: SkillVfxPatch | undefined,
): SkillVfxProfile {
  if (!patch) return profile;
  const cfg: SkillVfxProfile = JSON.parse(JSON.stringify(profile));
  if (patch.castTimeMs !== undefined) cfg.castTimeMs = patch.castTimeMs;
  if (patch.charge) cfg.charge = { ...cfg.charge, ...patch.charge };
  if (patch.cast) cfg.cast = { ...cfg.cast, ...patch.cast };
  if (patch.slashTrail) cfg.slashTrail = { ...cfg.slashTrail, ...patch.slashTrail };
  if (patch.travel) cfg.travel = { ...cfg.travel, ...patch.travel };
  if (patch.impact) cfg.impact = { ...cfg.impact, ...patch.impact };
  if (patch.ground) cfg.ground = { ...cfg.ground, ...patch.ground };
  if (patch.aoe) cfg.aoe = { ...cfg.aoe, ...patch.aoe };
  if (patch.physics) cfg.physics = { ...cfg.physics, ...patch.physics };
  if (patch.afterimage) cfg.afterimage = { ...cfg.afterimage, ...patch.afterimage };
  return cfg;
}

/** Resolve the authored placement for a weapon skill id. */
export function weaponSkillPlacementFor(
  skillId: string,
  node?: WeaponSkillNode | null,
): WeaponSkillPlacement | null {
  const arch =
    SKILL_ARCHETYPE[skillId] ??
    (node ? inferArchetype(node) : null);
  if (!arch) return SKILL_OVERRIDES[skillId] ?? null;

  let placement = archetypePlacement(arch);
  const override = SKILL_OVERRIDES[skillId];
  if (override) placement = mergePlacement(placement, override);
  return placement;
}

/** Merge placement onto a feed node (anim, effects, rank preserved). */
export function applyWeaponSkillPlacement(node: WeaponSkillNode): WeaponSkillNode {
  const placement = weaponSkillPlacementFor(node.id, node);
  if (!placement) return node;
  return {
    ...node,
    animKey: placement.animKey ?? node.animKey,
    effects: placement.effects ?? node.effects,
  };
}

/** VFX patch for a skill (catalog merge happens in vfxProfileForSkill). */
export function placementVfxPatchFor(skillId: string): SkillVfxPatch | undefined {
  const placement = weaponSkillPlacementFor(skillId, null);
  return placement?.vfx;
}

/** Catalog effect id from placement (if any). */
export function placementEffectIdFor(skillId: string): string | undefined {
  return weaponSkillPlacementFor(skillId, null)?.effectId;
}

/** Overlay blend override from placement. */
export function placementBlendFor(skillId: string, animKey?: string): number | undefined {
  return weaponSkillPlacementFor(skillId, null)?.blend;
}

/** Cast windup override from placement. */
export function placementCastExtendFor(skillId: string): number | undefined {
  return weaponSkillPlacementFor(skillId, null)?.castExtend;
}

/** Follow-up anim key after a slowed cast (if authored). */
export function placementFollowAnimKeyFor(skillId: string): string | undefined {
  return weaponSkillPlacementFor(skillId, null)?.followAnimKey;
}