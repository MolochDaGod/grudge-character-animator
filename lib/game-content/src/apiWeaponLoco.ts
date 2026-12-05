// ── Per-API-weapon locomotion (Mixamo / baked stance families) ───────────────
//
// /world resolves idle / walk / run / sprint from the EQUIPPED weapon type, not
// only the class loadout animPack. Paths are kebab SSOT under /anims/baked.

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
    run: bakedOr("run", "mixamo/locomotion/running"),
    sprint: bakedOr("sprint", "mixamo/locomotion/running"),
  },
  sword1h: {
    idle: bakedOr("idle_shield", "sword_shield/sword-and-shield-idle"),
    walk: bakedOr("walk", "locomotion/walking"),
    run: bakedOr("run", "sword_shield/sword-and-shield-run"),
    sprint: bakedOr("sprint", "sword_shield/sword-and-shield-run"),
  },
  sword2h: {
    idle: bakedOr("gs_idle", "2h_melee/great-sword-idle"),
    walk: bakedOr("gs_walk", "2h_melee/great-sword-walk"),
    run: bakedOr("gs_run", "2h_melee/great-sword-run"),
    sprint: bakedOr("gs_run", "2h_melee/great-sword-run"),
  },
  pistol: {
    idle: bakedOr("pistol_idle_loco", "pistol/pistol-idle"),
    walk: bakedOr("pistol_walk", "pistol/pistol-walk"),
    run: bakedOr("pistol_run", "pistol/pistol-run"),
    sprint: bakedOr("pistol_run", "pistol/pistol-run"),
  },
  axe: {
    idle: bakedOr("axe_idle_loco", "sword_shield/sword-and-shield-idle"),
    walk: bakedOr("axe_walk_loco", "locomotion/walking"),
    run: bakedOr("run", "mixamo/locomotion/running"),
    sprint: bakedOr("sprint", "mixamo/locomotion/running"),
  },
  club: {
    idle: bakedOr("idle_shield", "sword_shield/sword-and-shield-idle"),
    walk: bakedOr("walk", "locomotion/walking"),
    run: bakedOr("run", "mixamo/locomotion/running"),
    sprint: bakedOr("sprint", "mixamo/locomotion/running"),
  },
  spear: {
    idle: bakedOr("gs_idle", "sword_shield/sword-and-shield-idle"),
    walk: bakedOr("gs_walk", "locomotion/walking"),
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
  magic: {
    idle: bakedOr("magic_idle", "magic/standing-idle"),
    walk: bakedOr("magic_walk_fwd", "magic/standing-walk-forward"),
    run: bakedOr("magic_run", "magic/standing-run-forward"),
    sprint: bakedOr("magic_run", "magic/standing-sprint-forward"),
  },
  dual: {
    idle: bakedOr("idle", "unarmed/fight_idle"),
    walk: bakedOr("walk", "locomotion/walking"),
    run: bakedOr("run", "mixamo/locomotion/running"),
    sprint: bakedOr("sprint", "mixamo/locomotion/running"),
  },
} as const satisfies Record<string, LocoBakedSet>;

/**
 * Single SSOT: each ApiWeaponId → loco bands + omniPack + attackKey.
 * omniPack MUST match API_WEAPON_ANIM_PACK in apiWeaponMatrix.ts.
 */
/** attackKey = first step of attackChainKeysForWeapon (light LMB opener). */
export const API_WEAPON_LOCO: Record<ApiWeaponId, ApiWeaponLocoProfile> = {
  SWORD: { ...LOCO.sword1h, omniPack: "sword_shield", attackKey: "slash" },
  SHIELD: { ...LOCO.sword1h, omniPack: "sword_shield", attackKey: "torch_run" },
  AXE: { ...LOCO.axe, omniPack: "sword_shield", attackKey: "sword_attack_c" },
  GREATAXE: { ...LOCO.sword2h, omniPack: "2h_melee", attackKey: "sword_attack_c" },
  GREATSWORD: { ...LOCO.sword2h, omniPack: "2h_melee", attackKey: "sword_attack_a" },
  HAMMER: { ...LOCO.club, omniPack: "sword_shield", attackKey: "sword_attack_c" },
  MACE: { ...LOCO.club, omniPack: "sword_shield", attackKey: "sword_attack_c" },
  SPEAR: { ...LOCO.spear, omniPack: "sword_shield", attackKey: "sword_attack_b" },
  DAGGER: { ...LOCO.dual, omniPack: "unarmed", attackKey: "unarmed_hook" },
  SCYTHE: { ...LOCO.sword2h, omniPack: "2h_melee", attackKey: "spin_low" },
  BOW: { ...LOCO.bow, omniPack: "longbow", attackKey: "bow_shot" },
  CROSSBOW: { ...LOCO.crossbow, omniPack: "longbow", attackKey: "bow_shot" },
  GUN: { ...LOCO.rifle, omniPack: "rifle", attackKey: "rifle_fire" },
  STAFF: { ...LOCO.magic, omniPack: "magic", attackKey: "staffattack" },
  WAND: { ...LOCO.magic, omniPack: "magic", attackKey: "staffattack" },
  TOME: { ...LOCO.magic, omniPack: "magic", attackKey: "staffattack" },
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
