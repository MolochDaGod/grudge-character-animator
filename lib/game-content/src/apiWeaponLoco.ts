// ── Per-API-weapon locomotion (Mixamo / baked stance families) ───────────────
//
// /world resolves idle / walk / run / sprint from the EQUIPPED weapon type, not
// only the class loadout animPack. Walk + run use weapon-appropriate Mixamo clips
// (catalog bake targets) instead of generic locomotion/walking while holding a
// sword or rifle.

import type { ApiWeaponId } from "./apiWeaponMatrix";
import { ANIM_BY_KEY } from "./animations";
import {
  type AnimPackId,
  type LocoBand,
  type LocoBakedSet,
  locoBakedForPack,
} from "./animDefaults";

function bakedOr(key: string, fallback: string): string {
  return ANIM_BY_KEY[key]?.baked ?? fallback;
}

export interface ApiWeaponLocoProfile extends LocoBakedSet {
  /** Omni / gait resolver pack id (feeds resolveOmniLocoBaked fallback). */
  omniPack: AnimPackId;
  /** Stable attack anim key for light-attack fallback. */
  attackKey: string;
}

/** Mixamo-forward walk/run per weapon family (catalog paths under /anims/baked). */
const LOCO = {
  unarmed: {
    idle: bakedOr("idle", "unarmed/fight_idle"),
    walk: bakedOr("walk", "locomotion/walking"),
    run: bakedOr("run", "locomotion/running"),
    sprint: bakedOr("sprint", "uploads_2026_06/locomotion/running"),
  },
  sword1h: {
    idle: bakedOr("idle_shield", "sword_shield/sword and shield idle"),
    walk: bakedOr("venom_walk", "longbow/walk-forward"),
    run: bakedOr("run", "mixamo/locomotion/running"),
    sprint: bakedOr("sprint", "mixamo/locomotion/running"),
    walk: bakedOr("walk", "longbow/standing walk forward"),
    run: bakedOr("run", "sword_shield/sword and shield run"),
    sprint: bakedOr("sprint", "sword_shield/sword and shield run"),
  },
  sword2h: {
    idle: bakedOr("gs_idle", "sword/great sword idle"),
    walk: bakedOr("gs_walk", "sword/great sword walk"),
    // gs_run is focused walk-back, not forward 2H run — use mixamo run forward.
    run: bakedOr("run", "mixamo/locomotion/running"),
    sprint: bakedOr("sprint", "mixamo/locomotion/running"),
  },
  axe: {
    idle: bakedOr("axe_idle_loco", "axe/idle"),
    walk: bakedOr("axe_walk_loco", "axe/walk"),
    run: bakedOr("venom_run", "mixamo/locomotion/running"),
    sprint: bakedOr("sprint", "mixamo/locomotion/running"),
  },
  club: {
    idle: bakedOr("idle_shield", "sword_shield/sword and shield idle"),
    walk: bakedOr("venom_walk", "locomotion/walking"),
    run: bakedOr("run", "mixamo/locomotion/running"),
    sprint: bakedOr("sprint", "mixamo/locomotion/running"),
    run: bakedOr("run", "locomotion/running"),
    sprint: bakedOr("sprint", "uploads_2026_06/locomotion/running"),
  },
  club: {
    idle: bakedOr("idle_shield", "sword_shield/sword and shield idle"),
    walk: bakedOr("walk", "locomotion/walking"),
    run: bakedOr("run", "locomotion/running"),
    sprint: bakedOr("sprint", "uploads_2026_06/locomotion/running"),
  },
  spear: {
    idle: bakedOr("gs_idle", "sword/great sword idle"),
    walk: bakedOr("gs_walk", "sword/great sword walk"),
    run: bakedOr("run", "mixamo/locomotion/running"),
    sprint: bakedOr("sprint", "mixamo/locomotion/running"),
  },
  bow: {
    idle: bakedOr("bow_idle", "longbow/aim-idle"),
    walk: bakedOr("bow_walk_fwd", "longbow/walk-forward"),
    run: bakedOr("bow_run", "longbow/run-forward"),
    sprint: bakedOr("bow_run", "longbow/run-forward"),
  },
  crossbow: {
    idle: bakedOr("bow_idle", "longbow/aim-idle"),
    walk: bakedOr("bow_aim_walk_fwd", "longbow/aim-walk-forward"),
    run: bakedOr("bow_run", "longbow/run-forward"),
    sprint: bakedOr("bow_run", "longbow/run-forward"),
  },
  rifle: {
    idle: bakedOr("rifle_idle_loco", "rifle/rifle-aiming-idle"),
    walk: bakedOr("rifle_walk_fwd", "rifle/walking"),
    run: bakedOr("rifle_run_fwd", "rifle/rifle-run"),
    sprint: bakedOr("rifle_run_fwd", "rifle/rifle-run"),
  },
  /** Staff / wand / tome — walk is always magic_walk_fwd (mage staff gait). */
  magic: {
    // Staff-in-hand ~1.87s idle (never the ~2.6s unarmed idle while staff equipped).
    idle: bakedOr("magic_idle", "magic/standing-idle"),
    walk: bakedOr("magic_walk_fwd", "magic/standing-walk-forward"),
    run: bakedOr("magic_run", "magic/standing-run-forward"),
    sprint: bakedOr("magic_run", "magic/standing-sprint-forward"),
  },
  dual: {
    idle: bakedOr("idle", "unarmed/fight_idle"),
    walk: bakedOr("walk", "locomotion/walking"),
    run: bakedOr("run", "locomotion/running"),
    sprint: bakedOr("sprint", "uploads_2026_06/locomotion/running"),
  },
} as const satisfies Record<string, LocoBakedSet>;

export const API_WEAPON_LOCO: Record<ApiWeaponId, ApiWeaponLocoProfile> = {
  SWORD: { ...LOCO.sword1h, omniPack: "sword_shield", attackKey: "slash" },
  SHIELD: { ...LOCO.sword1h, omniPack: "sword_shield", attackKey: "torch_run" },
  AXE: { ...LOCO.axe, omniPack: "sword_shield", attackKey: "sword_attack_c" },
  GREATAXE: { ...LOCO.axe, omniPack: "sword_shield", attackKey: "sword_attack_c" },
  GREATSWORD: { ...LOCO.sword2h, omniPack: "sword_shield", attackKey: "sword_attack_a" },
  HAMMER: { ...LOCO.club, omniPack: "sword_shield", attackKey: "sword_attack_c" },
  MACE: { ...LOCO.club, omniPack: "sword_shield", attackKey: "sword_attack_c" },
  // Spear light attack = thrust, not sword combo.
  SPEAR: { ...LOCO.spear, omniPack: "sword_shield", attackKey: "sword_attack_b" },
  DAGGER: { ...LOCO.dual, omniPack: "unarmed", attackKey: "sword_attack_b" },
  SCYTHE: { ...LOCO.venom, omniPack: "unarmed", attackKey: "spin_low" },
  BOW: { ...LOCO.bow, omniPack: "longbow", attackKey: "bow_shot" },
  CROSSBOW: { ...LOCO.crossbow, omniPack: "longbow", attackKey: "bow_shot" },
  GUN: { ...LOCO.rifle, omniPack: "longbow", attackKey: "rifle_fire" },
  // Any staff (and caster implements) use magic_walk_fwd for walk.
  STAFF: { ...LOCO.magic, omniPack: "magic", attackKey: "staffattack" },
  WAND: { ...LOCO.magic, omniPack: "magic", attackKey: "staffattack" },
  TOME: { ...LOCO.magic, omniPack: "magic", attackKey: "staffattack" },
  DAGGER: { ...LOCO.dual, omniPack: "unarmed", attackKey: "sword_attack_a" },
  SCYTHE: { ...LOCO.sword2h, omniPack: "sword_shield", attackKey: "sword_attack_c" },
  BOW: { ...LOCO.bow, omniPack: "longbow", attackKey: "bow_shot" },
  CROSSBOW: { ...LOCO.crossbow, omniPack: "longbow", attackKey: "bow_shot" },
  GUN: { ...LOCO.rifle, omniPack: "rifle", attackKey: "rifle_fire" },
  STAFF: { ...LOCO.magic, omniPack: "magic", attackKey: "magic_cast" },
  WAND: { ...LOCO.magic, omniPack: "magic", attackKey: "magic_cast" },
  TOME: { ...LOCO.magic, omniPack: "magic", attackKey: "magic_cast" },
};

/** Locomotion baked path for an API weapon type + gait band. */
export function locoBakedForApiWeapon(
  apiId: string | null | undefined,
  band: LocoBand,
  fallbackPack: AnimPackId = "unarmed",
): string {
  if (!apiId) return locoBakedForPack(fallbackPack, band);
  const prof = API_WEAPON_LOCO[apiId.toUpperCase() as ApiWeaponId];
  return prof?.[band] ?? locoBakedForPack(fallbackPack, band);
}

/** Full locomotion set + omni pack for an equipped API weapon. */
export function locoProfileForApiWeapon(
  apiId: string | null | undefined,
  fallbackPack: AnimPackId = "unarmed",
): ApiWeaponLocoProfile & { bands: LocoBakedSet } {
  const up = apiId?.toUpperCase() as ApiWeaponId | undefined;
  const prof = up ? API_WEAPON_LOCO[up] : undefined;
  if (prof) {
    return {
      ...prof,
      bands: {
        idle: prof.idle,
        walk: prof.walk,
        run: prof.run,
        sprint: prof.sprint,
      },
    };
  }
  return {
    omniPack: fallbackPack,
    attackKey: "unarmed_hook",
    bands: {
      idle: locoBakedForPack(fallbackPack, "idle"),
      walk: locoBakedForPack(fallbackPack, "walk"),
      run: locoBakedForPack(fallbackPack, "run"),
      sprint: locoBakedForPack(fallbackPack, "sprint"),
    },
    idle: locoBakedForPack(fallbackPack, "idle"),
    walk: locoBakedForPack(fallbackPack, "walk"),
    run: locoBakedForPack(fallbackPack, "run"),
    sprint: locoBakedForPack(fallbackPack, "sprint"),
  };
}