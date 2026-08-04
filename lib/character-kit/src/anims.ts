import * as THREE from "three";
import { assetLoadError, resolveAssetUrl } from "./assetBase";
import type { FireStance, LocoDir } from "./heavyClips";

// Animation packs match the gear-preset `animPack` field. Each pack maps to a
// set of pre-baked Bip001 clips (idle / walk / run / attack). The clips were
// retargeted offline to Bip001 by the viewer's bake tool and shipped as JSON
// under `/anims/baked/<rel>.json`; we load them directly (no runtime retarget).
export type AnimPack = "magic" | "sword_shield" | "longbow" | "rifle" | "pistol" | "unarmed" | "demon_grunt";

export interface LoadoutClips {
  idle: string;
  walk: string;
  run: string;
  attack: string;
}

// Paths are relative to `/anims/baked/`, WITHOUT the `.json` extension. Every
// path below is verified to exist on disk (see character-viewer/public/anims/baked).
export const ANIM_PACK_CLIPS: Record<AnimPack, LoadoutClips> = {
  unarmed: {
    idle: "unarmed/fight_idle",
    walk: "locomotion/walking",
    run: "locomotion/running",
    attack: "unarmed/punching",
  },
  /** Stylized demon grunt — Bip001 1H default attack (see combat_2h for 2H chain). */
  demon_grunt: {
    idle: "demon_grunt/locomotion/idle",
    walk: "demon_grunt/locomotion/walk-forward",
    run: "demon_grunt/locomotion/run-forward",
    attack: "demon_grunt/combat_1h/combat-1h-attack",
  },
  magic: {
    // Monkey King staff pack — cool staff/2H body language
    idle: "monkey_staff/locomotion/idle",
    walk: "monkey_staff/locomotion/run", // no walk clip; run used as move band
    run: "monkey_staff/locomotion/run",
    attack: "monkey_staff/combat/attack-a",
  },
  sword_shield: {
    idle: "sword_shield/sword and shield idle",
    walk: "locomotion/walking",
    run: "mixamo/locomotion/running",
    attack: "sword_shield/sword-and-shield-slash",
  },
  longbow: {
    // Miya doom catalyst — cool bow locomotion + shot one-shots
    idle: "miya_longbow/locomotion/idle-aim",
    walk: "miya_longbow/locomotion/walk",
    run: "miya_longbow/locomotion/run",
    attack: "miya_longbow/combat/shot-a",
  },
  rifle: {
    idle: "rifle/idle",
    walk: "rifle/walk forward",
    run: "rifle/run forward",
    attack: "rifle/firing",
  },
  pistol: {
    idle: "pistol/pistol idle",
    walk: "pistol/pistol walk",
    run: "pistol/pistol run",
    attack: "pistol/gunplay",
  },
};

export function asAnimPack(value: string): AnimPack {
  return value in ANIM_PACK_CLIPS ? (value as AnimPack) : "unarmed";
}

// Dedicated sprint locomotion clip. Pack-agnostic body locomotion the world
// crossfades to while sprinting (cadence comes from AnimationDirector
// setLocoTimeScale("sprint", SPRINT_MULT) — do NOT bake a faster clip that
// fights timeScale).
//
// IMPORTANT: `uploads_2026_06/locomotion/running` is intentionally NOT used.
// That Mixamo upload batch was baked ~180° opposite the rest of the loco set
// (same family as the climb clip that needs CLIMB_FACE_OFFSET in GameCharacter).
// Playing it while the body faces travel heading produces moonwalk + spin.
// `mixamo/locomotion/running` matches the catalog `run` key and faces correctly.
export const SPRINT_CLIP = "mixamo/locomotion/running";

// Build the URL for a baked clip. Resolves against the configured asset base
// (see assetBase.ts) so a consumer served from another origin (e.g. the
// standalone-deployed world) can still reach the clips. With the default base
// ("") this yields a root-relative URL, matching the original behavior. Pass an
// explicit `baseOverride` only for one-off resolution against a different host.
export function bakedClipUrl(rel: string, baseOverride?: string): string {
  const path = `/anims/baked/${rel}.json`;
  if (baseOverride !== undefined) {
    return `${baseOverride.replace(/\/+$/, "")}${path}`;
  }
  return resolveAssetUrl(path);
}

// Rotation-only conformation — bone lengths come from the MODEL skeleton, motion
// (rotations) comes from the clip. Ported from AnimationLoader.tsx
// (toRotationOnlyClip). Baked Bip001 clips are already rotation-only, so this is
// effectively a no-op for them, but it stays as a safety net.
export function toRotationOnlyClip(clip: THREE.AnimationClip): THREE.AnimationClip {
  const tracks = clip.tracks.filter((t) => t.name.endsWith(".quaternion"));
  return new THREE.AnimationClip(clip.name, clip.duration, tracks);
}

// Fetch + parse a baked Bip001 clip as a rotation-only AnimationClip.
/** Map an equipped firearm stance to the closest baked Bip001 anim pack. */
export function animPackForFireStance(stance: FireStance | "none"): AnimPack {
  switch (stance) {
    case "pistol":
      return "pistol";
    case "bow":
      return "longbow";
    case "rifle":
    case "shotgun":
      return "rifle";
    default:
      return "unarmed";
  }
}

/** Gait-band → baked clip path for Bip001 race locomotion (unarmed loadout). */
export function bakedLocoBandRel(band: "idle" | "walk" | "run" | "sprint"): string {
  return resolveBakedLocoBand(band, "forward", "none");
}

/**
 * Gait-band → baked clip for Bip001 Nexus/race characters. Weapon stances pick
 * the matching pistol/rifle/longbow pack; locomotion is forward-only (no 8-way
 * baked set) but idle/hold changes with the equipped gun.
 */
export function resolveBakedLocoBand(
  band: "idle" | "walk" | "run" | "sprint",
  _dir: LocoDir,
  stance: FireStance | "none",
): string {
  const pack = ANIM_PACK_CLIPS[animPackForFireStance(stance)];
  switch (band) {
    case "idle":
      return pack.idle;
    case "walk":
      return pack.walk;
    case "run":
    case "sprint":
      return pack.run;
  }
}

/** Baked attack/fire clip for the active firearm stance (Bip001 one-shots). */
export function bakedAttackRelForStance(stance: FireStance | "none"): string {
  return ANIM_PACK_CLIPS[animPackForFireStance(stance)].attack;
}

async function fetchBakedClipJson(
  rel: string,
  baseOverride?: string,
): Promise<THREE.AnimationClipJSON> {
  const url = bakedClipUrl(rel, baseOverride);
  let res: Response;
  try {
    res = await fetch(url);
  } catch (err) {
    throw assetLoadError(url, err);
  }
  if (!res.ok) throw assetLoadError(`${url} (HTTP ${res.status})`);
  return (await res.json()) as THREE.AnimationClipJSON;
}

export async function loadBakedClip(rel: string, baseOverride?: string): Promise<THREE.AnimationClip> {
  const json = await fetchBakedClipJson(rel, baseOverride);
  return toRotationOnlyClip(THREE.AnimationClip.parse(json));
}
