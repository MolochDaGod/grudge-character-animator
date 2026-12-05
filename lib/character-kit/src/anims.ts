import * as THREE from "three";
import { bakedCandidates } from "./clipFallback";
import { assetLoadError, resolveAssetUrl } from "./assetBase";
import type { FireStance, LocoDir } from "./heavyClips";

// Animation packs match the gear-preset `animPack` field. Each pack maps to a
// set of pre-baked Bip001 clips (idle / walk / run / attack). The clips were
// retargeted offline to Bip001 by the viewer's bake tool and shipped as JSON
// under `/anims/baked/<rel>.json`; we load them directly (no runtime retarget).
export type AnimPack = "magic" | "sword_shield" | "longbow" | "rifle" | "pistol" | "2h_melee" | "unarmed" | "demon_grunt";

export interface LoadoutClips {
  idle: string;
  walk: string;
  run: string;
  attack: string;
}

// Paths are relative to `/anims/baked/`, WITHOUT the `.json` extension.
// Re-verified 2026-12-05 against assets.grudge-studio.com/anims/baked (fetched
// and parsed as Bip001 JSON). Note the CDN answers some missing paths with the
// HTML info page and HTTP 200, so "it returned 200" is not proof a clip exists.
// `locomotion/running` is a 2.53 s ROLL, never a run: runs use
// `mixamo/locomotion/running` (0.53 s).
export const ANIM_PACK_CLIPS: Record<AnimPack, LoadoutClips> = {
  unarmed: {
    idle: "unarmed/fight_idle",
    walk: "locomotion/walking",
    run: "mixamo/locomotion/running",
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
    idle: "magic/standing-idle",
    walk: "magic/standing-walk-forward",
    run: "magic/standing-run-forward",
    attack: "magic/staffattack",
  },
  // sword_shield/{idle,walk,run,attack} and longbow/{walk,run,attack} are not on
  // the CDN (HTML 200); these are the real files.
  sword_shield: {
    idle: "sword_shield/sword-and-shield-idle",
    walk: "locomotion/walking",
    run: "mixamo/locomotion/running",
    attack: "sword_shield/sword-and-shield-slash",
  },
  longbow: {
    idle: "longbow/idle",
    walk: "longbow/walk-forward",
    run: "longbow/run-forward",
    attack: "longbow/recoil",
  },
  rifle: {
    idle: "rifle/idle",
    walk: "rifle/walk forward",
    run: "rifle/run forward",
    attack: "rifle/firing",
  },
  // The pistol files use spaces ("pistol idle"); the hyphenated names 404.
  pistol: {
    idle: "pistol/pistol idle",
    walk: "pistol/pistol walk",
    run: "pistol/pistol run",
    attack: "pistol/gunplay",
  },
  // 2h_melee/* is not on the CDN; the great-sword set lives under sword/.
  "2h_melee": {
    idle: "sword/great sword idle",
    walk: "sword/great sword walk",
    run: "sword/great sword run",
    attack: "greatsword_samurai/gs_samurai_combo_a",
  },
};

export function asAnimPack(value: string): AnimPack {
  return value in ANIM_PACK_CLIPS ? (value as AnimPack) : "unarmed";
}

/**
 * Play-host clip map — only paths that exist on assets.grudge-studio.com
 * (or are bundled same-origin on arpg-game). Viewer monkey_staff / miya packs
 * 404 on the CDN and T-pose Toon kits.
 */
export const TOON_PLAY_PACK_CLIPS: Record<AnimPack, LoadoutClips> = {
  unarmed: { ...ANIM_PACK_CLIPS.unarmed },
  demon_grunt: { ...ANIM_PACK_CLIPS.demon_grunt },
  magic: { ...ANIM_PACK_CLIPS.magic },
  sword_shield: { ...ANIM_PACK_CLIPS.sword_shield },
  longbow: { ...ANIM_PACK_CLIPS.longbow },
  rifle: { ...ANIM_PACK_CLIPS.rifle },
  pistol: { ...ANIM_PACK_CLIPS.pistol },
  "2h_melee": { ...ANIM_PACK_CLIPS["2h_melee"] },
};

export function playPackClips(pack: AnimPack): LoadoutClips {
  return TOON_PLAY_PACK_CLIPS[pack] ?? ANIM_PACK_CLIPS[pack];
}

/**
 * Mage / worge 1–4 cast bodies. The four named magic/standing-*-attack/cast
 * clips 404 on the CDN; magic/staffattack (1.05 s) is the only verified cast.
 * Bake and upload real cast variants, then point these back at them.
 */
export const TOON_SPELL_CLIPS = Object.freeze({
  frost: "magic/staffattack",
  storm: "magic/staffattack",
  ember: "magic/staffattack",
  nova: "magic/staffattack",
});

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
  for (const t of tracks) t.name = normalizeBakedTrackName(t.name);
  return new THREE.AnimationClip(clip.name, clip.duration, tracks);
}

/**
 * Some baked clips on the CDN keep 3ds Max bone names with spaces
 * ("Bip001 R Hand.quaternion": treading-water, rifle/idle, unarmed/punching),
 * while GLTFLoader sanitizes skeleton node names to underscores ("Bip001_R_Hand").
 * Unnormalized, those tracks bind to nothing and the clip silently does not play,
 * which is why wrong substitute clips crept into the catalog. Normalize the node
 * part with the same sanitizer GLTFLoader uses so either spelling binds.
 */
export function normalizeBakedTrackName(name: string): string {
  const dot = name.lastIndexOf(".");
  if (dot <= 0) return name;
  const node = name.slice(0, dot);
  if (!node.includes(" ")) return name;
  return `${THREE.PropertyBinding.sanitizeNodeName(node)}${name.slice(dot)}`;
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
 * the matching pistol/rifle/longbow pack. 8-way + crouch live in
 * game-content `omniLoco.ts` (resolveOmniLocoBaked). These four bands are
 * the AnimationDirector idle/walk/run/sprint bootstrap only.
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
  const tried: string[] = [];
  let lastErr: unknown = null;
  for (const candidate of bakedCandidates(rel)) {
    tried.push(candidate);
    try {
      const json = await fetchBakedClipJson(candidate, baseOverride);
      const clip = toRotationOnlyClip(THREE.AnimationClip.parse(json));
      // Remember which file actually played (after aliases/fallbacks) so callers
      // can stride-match playback speed (locoStride.ts) and debug substitutions.
      clip.userData = { ...(clip.userData ?? {}), bakedRel: candidate, requestedRel: rel };
      return clip;
    } catch (err) {
      lastErr = err;
    }
  }
  const url = bakedClipUrl(rel, baseOverride);
  throw assetLoadError(`${url} (tried ${tried.join(", ")})`, lastErr);
}
