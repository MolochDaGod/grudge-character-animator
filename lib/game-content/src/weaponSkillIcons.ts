// ── Weapon skill icon resolution (canonical paths + aliases) ─────────────────
//
// Priority for UI consumers:
//   1. Live feed `icon` field (ObjectStore-relative) — passed through at runtime.
//   2. Bundled first-party art slug (`public/assets/skills/<slug>.png`).
//   3. Legacy CDN pack paths under /icons/pack/…
//
// API matrix ids (sword_vengeful_slash) alias to legacy tree ids (sword.slash)
// for bundled/CDN fallbacks when the feed icon is absent.

import { ALL_API_WEAPON_SKILLS } from "./apiWeaponMatrix";
import { WEAPON_SKILL_TREES } from "./weaponSkills";

/** Legacy WEAPON_SKILL_TREES id → ObjectStore CDN path. */
export const LEGACY_WEAPON_SKILL_CDN: Record<string, string> = {
  "sword.slash": "icons/pack/misc/Slash_07.png",
  "sword.dash": "icons/pack/misc/Flow.png",
  "sword.finisher": "icons/pack/misc/Chaos.png",
  "axe.chop": "icons/pack/weapons/Axe_01.png",
  "axe.rend": "icons/pack/misc/Burns.png",
  "hammer.smash": "icons/pack/weapons/Hammer_01.png",
  "hammer.quake": "icons/pack/misc/Effect.png",
  "spear.thrust": "icons/pack/weapons/Spear_01.png",
  "spear.sweep": "icons/pack/misc/Power.png",
  "staff.bolt": "icons/pack/misc/fire_05.png",
  "staff.nova": "icons/pack/misc/frozen.png",
  "bow.shot": "icons/pack/weapons/Bow_01.png",
  "bow.volley": "icons/pack/misc/Effect.png",
  "dagger.stab": "icons/pack/misc/smoke.png",
  "dagger.backstab": "icons/pack/misc/smoke.png",
  "mace.bash": "icons/pack/misc/Power.png",
  "shield.bash": "icons/pack/weapons/shield_01.png",
  "shield.dash": "icons/pack/weapons/shield_01.png",
  unarmed_hook: "icons/pack/misc/Power.png",
  unarmed_uppercut: "icons/pack/misc/Chaos.png",
  unarmed_spin: "icons/pack/misc/Effect.png",
  throw_overhand: "icons/pack/misc/Flow.png",
  "unarmed.jab": "icons/pack/misc/Flow.png",
  "unarmed.hook": "icons/pack/misc/smoke.png",
  "unarmed.spin": "icons/pack/misc/Power.png",
  "unarmed.channel": "icons/pack/misc/Chaos.png",
  "unarmed.leap": "icons/pack/misc/Flow.png",
  "staff.lance": "icons/pack/misc/fire_05.png",
  "pick.mine": "icons/pack/misc/Effect.png",
  "fish.cast": "icons/pack/weapons/Bow_01.png",
  "fish.idle": "icons/pack/misc/Flow.png",
};

/** Skill id → bundled art slug in `assets/skills/<slug>.png`. */
export const BUNDLED_WEAPON_SKILL_ART: Record<string, string> = {
  "sword.slash": "sword-slash",
  "sword.dash": "sword-dash",
  "sword.finisher": "sword-finisher",
  "axe.chop": "axe-chop",
  "axe.rend": "axe-rend",
  "hammer.smash": "hammer-smash",
  "hammer.quake": "hammer-quake",
  "spear.thrust": "spear-thrust",
  "dagger.stab": "dagger-stab",
  "bow.shot": "bow-shot",
  "bow.volley": "bow-volley",
  "shield.bash": "shield-bash",
  "shield.dash": "shield-dash",
  unarmed_uppercut: "unarmed-uppercut",
  "unarmed.jab": "sword-dash",
  "unarmed.hook": "dagger-stab",
  "unarmed.spin": "spear-thrust",
  "unarmed.channel": "hammer-quake",
  "unarmed.leap": "sword-dash",
};

/** animKey → bundled slug when skill id is an API matrix id without direct art. */
const ANIM_KEY_BUNDLED: Record<string, string> = {
  sword_attack_a: "sword-slash",
  sword_attack_b: "sword-slash",
  sword_attack_c: "sword-slash",
  sword_dash_attack: "sword-dash",
  sword_combo_finisher: "sword-finisher",
  bow_shot: "bow-shot",
  throw_overhand: "bow-volley",
  shield_bash: "shield-bash",
  sword_block: "shield-bash",
  unarmed_uppercut: "unarmed-uppercut",
  unarmed_punch: "sword-dash",
  unarmed_spin: "unarmed-uppercut",
  unarmed_hook: "dagger-stab",
  magic_cast: "hammer-quake",
  magic_cast_2h: "hammer-quake",
  crawl: "dagger-stab",
  run_jump_attack: "sword-finisher",
  rifle_fire: "bow-shot",
  rifle_fire_2: "bow-volley",
  rifle_reload: "bow-volley",
  rifle_melee: "axe-chop",
  mine: "hammer-quake",
  fishing_cast: "bow-shot",
  fishing_idle: "bow-shot",
  fishing_reel: "bow-shot",
  fishing_catch: "bow-shot",
};

/** Hand-authored API id → legacy id overrides (animKey match is insufficient). */
const MANUAL_WEAPON_SKILL_ICON_ALIAS: Record<string, string> = {
  sword_vengeful_slash: "sword.slash",
  sword_lunging_strike: "sword.slash",
  sword_fearful_swipe: "sword.dash",
  sword_iron_grudge: "sword.finisher",
  axe_rending_chop: "axe.chop",
  axe_ground_slam: "hammer.quake",
  bow_quick_shot: "bow.shot",
  bow_aimed_shot: "bow.shot",
  bow_multishot: "bow.volley",
  hammer_earthshatter: "hammer.smash",
  hammer_quake_strike: "hammer.quake",
  spear_thrust: "spear.thrust",
  spear_sweep: "spear.sweep",
  dagger_shadow_stab: "dagger.stab",
  staff_fire_bolt: "staff.bolt",
  staff_ice_nova: "staff.nova",
  gs_cleave: "sword.slash",
  gs_overhead: "sword.finisher",
};

function hasLegacyIcon(legacyId: string): boolean {
  return Boolean(
    LEGACY_WEAPON_SKILL_CDN[legacyId] || BUNDLED_WEAPON_SKILL_ART[legacyId],
  );
}

/** Build API→legacy alias map: manual overrides, then animKey match against trees. */
function buildWeaponSkillIconAliases(): Record<string, string> {
  const out = { ...MANUAL_WEAPON_SKILL_ICON_ALIAS };
  for (const node of ALL_API_WEAPON_SKILLS) {
    if (out[node.id]) continue;
    for (const tree of WEAPON_SKILL_TREES) {
      let matched = false;
      for (const leg of tree.nodes) {
        if (leg.animKey !== node.animKey) continue;
        if (!hasLegacyIcon(leg.id)) continue;
        out[node.id] = leg.id;
        matched = true;
        break;
      }
      if (matched) break;
    }
  }
  return out;
}

/** API matrix skill id → legacy WEAPON_SKILL_TREES id for icon fallback. */
export const WEAPON_SKILL_ICON_ALIAS: Record<string, string> =
  buildWeaponSkillIconAliases();

function resolveAlias(id: string): string {
  return WEAPON_SKILL_ICON_ALIAS[id] ?? id;
}

/** Bundled `assets/skills/<slug>.png` slug for a weapon skill id. */
export function bundledArtSlugForSkillId(
  id: string,
  animKey?: string,
): string | undefined {
  const direct = BUNDLED_WEAPON_SKILL_ART[id];
  if (direct) return direct;
  const aliased = BUNDLED_WEAPON_SKILL_ART[resolveAlias(id)];
  if (aliased) return aliased;
  if (animKey) return ANIM_KEY_BUNDLED[animKey];
  return undefined;
}

/** Legacy ObjectStore CDN path for a weapon skill id. */
export function legacyCdnPathForSkillId(id: string): string | undefined {
  return (
    LEGACY_WEAPON_SKILL_CDN[id] ?? LEGACY_WEAPON_SKILL_CDN[resolveAlias(id)]
  );
}

/** True when a skill id resolves to bundled art, legacy CDN, or animKey fallback. */
export function hasWeaponSkillIconFallback(
  id: string,
  animKey?: string,
): boolean {
  return Boolean(
    bundledArtSlugForSkillId(id, animKey) || legacyCdnPathForSkillId(id),
  );
}