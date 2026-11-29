// ── TPS animation plan — controller intent → clip keys ─────────────────────
//
// Single routing table for third-person shooter blending across Grudge characters.
// Consumed by arpg-game (HeavyRig), grudge-game (/world GameCharacter), and any
// future TPS surface. Does NOT load clips — returns stable keys/paths for the
// profile-specific loader (loadBakedClip / loadHeavyClip / gltf embedded).

import {
  TRAVERSAL_DEFAULTS,
  type AnimPackId,
  type LocoBand,
  bakedPathForKey,
  locoBakedForPack,
} from "./animDefaults";
import {
  classifyOmniDir,
  resolveOmniLocoBaked,
  type OmniLocoDir,
} from "./omniLoco";
import { TERRAIN_LOCO, type TerrainLocoMode } from "./terrainLoco";
import { WEAPON_ATTACK_ANIM } from "./animations";

/** Character animation profile (from character-kit loadGameCharacter). */
export type TpsAnimProfile = "baked-bip001" | "mixamorig-fbx" | "gltf-native";

/** Firearm / melee stance driving locomotion packs. */
export type TpsFireStance =
  | "unarmed"
  | "pistol"
  | "rifle"
  | "shotgun"
  | "bow"
  | "sword"
  | "greatsword";

/** Overlay channel categories — maps to AnimationDirector one-shots / terrain loops. */
export type TpsOverlayKind =
  | "fire"
  | "reload"
  | "melee"
  | "throw"
  | "dodge"
  | "jump"
  | "traversal"
  | "skill"
  | "block";

/**
 * Per-frame locomotion intent from controller input (WASD, aim, sprint, terrain).
 * Both arpg `inputState` and world `moveInput` normalize into this shape.
 */
export interface TpsLocoIntent {
  /** Character-local move (-1..1). */
  forward: number;
  right: number;
  sprint: boolean;
  crouch: boolean;
  /** RMB / LT — aim down sights. */
  aiming: boolean;
  grounded: boolean;
  /** Active terrain context (swim, ladder, wall_run, …). */
  terrain: TerrainLocoMode;
  /** Equipped weapon stance. */
  stance: TpsFireStance;
  /** Pistol hip-carry toggle (arpg Key P). */
  pistolToggle?: boolean;
}

export interface TpsClipPlan {
  /** Gait band target 0..1 (idle → sprint). */
  gaitTarget: number;
  /** Eight-way sector for omni locomotion. */
  omniDir: OmniLocoDir;
  /** Baked Bip001 relative paths per band (empty = use overlay-only terrain). */
  bakedBands: Partial<Record<LocoBand, string>>;
  /** Mixamorig heavy clip keys per band (arpg resolveLocoBand). */
  mixamorigBands: Partial<Record<LocoBand, string>>;
  /** Looping terrain overlay baked path, if any. */
  terrainOverlay?: string;
  terrainOverlayBlend?: number;
  /** Whether gait blend is allowed under terrain overlay. */
  allowGait: boolean;
}

export interface TpsOverlayPlan {
  kind: TpsOverlayKind;
  /** Baked relative path (Bip001). */
  baked?: string;
  /** Mixamorig HEAVY_CLIPS key. */
  mixamorig?: string;
  loop?: boolean;
  /** Peak overlay influence 0..1. */
  blend?: number;
}

/** Classify stick → 8-way. */
export { classifyOmniDir } from "./omniLoco";

/** Map AnimPackId from fire stance (matches character-kit animPackForFireStance). */
export function animPackForStance(stance: TpsFireStance): AnimPackId {
  switch (stance) {
    case "pistol":
      return "pistol";
    case "rifle":
    case "shotgun":
      return "rifle";
    case "bow":
      return "longbow";
    case "sword":
      return "sword_shield";
    case "greatsword":
      return "2h_melee";
    default:
      return "unarmed";
  }
}

/** Boot idle clip — play before first visible frame to avoid T-pose. */
export function bootIdleForProfile(
  profile: TpsAnimProfile,
  stance: TpsFireStance,
): { baked?: string; mixamorig?: string } {
  const pack = animPackForStance(stance);
  if (profile === "baked-bip001") {
    return { baked: locoBakedForPack(pack, "idle") };
  }
  if (profile === "mixamorig-fbx") {
    // Stance aim-idles live in character-kit heavyClips (import at call site).
    return { mixamorig: `stance:${stance}` };
  }
  return { baked: locoBakedForPack(pack, "idle") };
}

function gaitFromIntent(intent: TpsLocoIntent): number {
  const mag = Math.hypot(intent.forward, intent.right);
  const moving = mag > 0.05 && intent.grounded;
  if (!moving) return 0;
  if (intent.sprint) return 1;
  const t = Math.min(1, mag);
  if (t < 0.6) return 0.34 + (t / 0.6) * 0.36;
  return 0.7 + ((t - 0.6) / 0.4) * 0.29;
}

/**
 * Resolve locomotion clip plan for one frame of TPS controller input.
 * Profile selects which of bakedBands vs mixamorigBands the driver consumes.
 */
export function resolveTpsLocoPlan(intent: TpsLocoIntent): TpsClipPlan {
  const omniDir = classifyOmniDir(intent.forward, intent.right);
  const terrainSet = TERRAIN_LOCO[intent.terrain] ?? TERRAIN_LOCO.ground;
  const pack = animPackForStance(intent.stance);
  const gaitTarget = terrainSet.allowGait === false ? 0 : gaitFromIntent(intent);

  const bakedBands: Partial<Record<LocoBand, string>> = {};
  if (terrainSet.bands) {
    Object.assign(bakedBands, terrainSet.bands);
  } else if (intent.terrain === "ground") {
    for (const band of ["idle", "walk", "run", "sprint"] as LocoBand[]) {
      bakedBands[band] = resolveOmniLocoBaked(pack, band, omniDir, {
        crouch: intent.crouch,
      });
    }
  } else {
    for (const band of ["idle", "walk", "run", "sprint"] as LocoBand[]) {
      bakedBands[band] = locoBakedForPack(pack, band);
    }
  }

  return {
    gaitTarget,
    omniDir,
    bakedBands,
    mixamorigBands: {},
    terrainOverlay: terrainSet.overlay,
    terrainOverlayBlend: terrainSet.overlayBlend,
    allowGait: terrainSet.allowGait !== false,
  };
}

/** Overlay plans for combat / traversal actions. */
export function resolveTpsOverlay(
  kind: TpsOverlayKind,
  stance: TpsFireStance,
): TpsOverlayPlan {
  switch (kind) {
    case "reload":
      return {
        kind,
        baked: bakedPathForKey("rifle_reload") ?? "rifle/reloading",
        mixamorig: `reload:${stance}`,
        loop: false,
      };
    case "melee":
      return {
        kind,
        baked: bakedPathForKey(WEAPON_ATTACK_ANIM.sword) ?? "unarmed/punching",
        mixamorig: "melee:slash",
        loop: false,
      };
    case "dodge":
      return {
        kind,
        baked: bakedPathForKey("roll_forward") ?? "parkour/stand-to-roll#dodge",
        mixamorig: "roll:forward",
        loop: false,
      };
    case "traversal":
      return {
        kind,
        baked: TRAVERSAL_DEFAULTS.mantle,
        mixamorig: "traversal:mantle",
        loop: false,
      };
    case "throw":
      return {
        kind,
        mixamorig: "throw:grenade",
        loop: false,
      };
    case "fire":
      return {
        kind,
        baked: bakedPathForKey("rifle_fire") ?? "rifle/firing",
        mixamorig: `fire:${stance}`,
        blend: stance === "rifle" || stance === "pistol" || stance === "shotgun" ? 0.85 : 1,
        loop: false,
      };
    default:
      return { kind };
  }
}

/**
 * Clip categories backed in data today (see ANIM_LIBRARY + HEAVY_CLIPS).
 * Runtime wiring status varies by profile — see skill grudge-animation.
 */
export const TPS_CLIP_CATALOG = {
  locomotion: ["idle", "walk", "run", "sprint", "8-way strafe", "crouch walk"],
  firearms: ["pistol", "rifle", "shotgun", "bow", "aim idle", "fire", "reload", "additive recoil"],
  melee: ["unarmed combo", "sword attacks", "rifle bash", "Mixamo melee"],
  traversal: ["jump", "dodge roll", "mantle", "vault", "ladder", "wall run", "wall climb", "slide", "crawl"],
  swimming: ["tread_water", "swim", "swim_fast", "swim_edge_exit"],
  survival: ["knockout", "death", "hit react"],
  social: ["emotes", "idle variety"],
} as const;