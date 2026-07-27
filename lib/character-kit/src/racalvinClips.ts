// Racalvin the Pirate King — Meshy biped clip catalog.
// Served from /assets/danger/anims/{loco,shooter,pistol}/

import type { FireStance, LocoDir, LocoSpeed } from "./heavyClips";

export type RacalvinPack = "loco" | "shooter" | "pistol";

export interface RacalvinClip {
  key: string;
  pack: RacalvinPack;
  file: string;
  label: string;
  loop: boolean;
  inPlace: boolean;
  /** Mixamo pistol pack → Meshy biped skeleton rename + rest re-anchor. */
  retarget?: boolean;
  additive?: boolean;
}

function titleCase(file: string): string {
  return file
    .split("-")
    .map((w) => (w.length <= 2 ? w : w[0].toUpperCase() + w.slice(1)))
    .join(" ");
}

const LOCO_ONE_SHOT = new Set([
  "standing-run-forward-stop",
  "standing-turn-90-left",
  "standing-turn-90-right",
]);

const SHOOTER_ONE_SHOT = new Set([
  "firing-rifle",
  "reloading",
  "rifle-jump",
  "toss-grenade",
  "hit-reaction",
  "turning-right-45-degrees",
  "turn-left",
]);

const PISTOL_ONE_SHOT = new Set([
  "pistol-jump",
  "pistol-jump-2",
  "pistol-stand-to-kneel",
  "pistol-kneel-to-stand",
  "pistol-reload",
  "pistol-shooting",
]);

function locoEntry(file: string): RacalvinClip {
  return {
    key: `rac-loco/${file}`,
    pack: "loco",
    file,
    label: titleCase(file),
    loop: !LOCO_ONE_SHOT.has(file),
    inPlace: true,
  };
}

function shooterEntry(file: string): RacalvinClip {
  return {
    key: `rac-shooter/${file}`,
    pack: "shooter",
    file,
    label: titleCase(file),
    loop: !SHOOTER_ONE_SHOT.has(file),
    inPlace: true,
  };
}

function pistolEntry(file: string): RacalvinClip {
  return {
    key: `rac-pistol/${file}`,
    pack: "pistol",
    file,
    label: titleCase(file),
    loop: !PISTOL_ONE_SHOT.has(file),
    inPlace: true,
    retarget: true,
  };
}

const LOCO_FILES = [
  "standing-idle-01",
  "standing-walk-forward",
  "standing-walk-back",
  "standing-walk-left",
  "standing-walk-right",
  "standing-run-forward",
  "standing-run-back",
  "standing-run-left",
  "standing-run-right",
  "standing-run-forward-stop",
  "standing-turn-90-left",
  "standing-turn-90-right",
];

const SHOOTER_FILES = [
  "rifle-aiming-idle",
  "firing-rifle",
  "reloading",
  "rifle-run",
  "rifle-jump",
  "strafe-left",
  "strafe-right",
  "strafe",
  "strafe-2",
  "walking",
  "walking-backwards",
  "run-backwards",
  "toss-grenade",
  "hit-reaction",
  "turning-right-45-degrees",
  "turn-left",
];

const PISTOL_FILES = [
  "pistol-idle",
  "pistol-kneeling-idle",
  "pistol-walk",
  "pistol-walk-backward",
  "pistol-walk-arc",
  "pistol-walk-arc-2",
  "pistol-walk-backward-arc",
  "pistol-walk-backward-arc-2",
  "pistol-run",
  "pistol-run-backward",
  "pistol-run-arc",
  "pistol-run-arc-2",
  "pistol-run-backward-arc",
  "pistol-run-backward-arc-2",
  "pistol-strafe",
  "pistol-strafe-2",
  "pistol-jump",
  "pistol-jump-2",
  "pistol-stand-to-kneel",
  "pistol-kneel-to-stand",
];

export const RACALVIN_CLIPS: RacalvinClip[] = [
  ...LOCO_FILES.map(locoEntry),
  ...SHOOTER_FILES.map(shooterEntry),
  ...PISTOL_FILES.map(pistolEntry),
  {
    key: "rac-pistol/pistol-pull",
    pack: "pistol",
    file: "pistol-pull",
    label: "Pistol Pull",
    loop: false,
    inPlace: true,
  },
  {
    key: "rac-shooter/firing-rifle#recoil",
    pack: "shooter",
    file: "firing-rifle",
    label: "Rifle Recoil Overlay",
    loop: false,
    inPlace: true,
    additive: true,
  },
];

export const RACALVIN_CLIPS_BY_KEY: Record<string, RacalvinClip> = Object.fromEntries(
  RACALVIN_CLIPS.map((c) => [c.key, c]),
);

export function racalvinClipUrl(clip: RacalvinClip): string {
  if (clip.file === "pistol-pull") return "/assets/danger/anims/pistol-pull.fbx";
  return `/assets/danger/anims/${clip.pack}/${clip.file}.fbx`;
}

export const RACALVIN_LOCO = {
  idle: "rac-loco/standing-idle-01",
  jump: "rac-shooter/rifle-jump",
} as const;

export const RACALVIN_PISTOL = {
  idle: "rac-pistol/pistol-idle",
  idleKneel: "rac-pistol/pistol-kneeling-idle",
  pull: "rac-pistol/pistol-pull",
  reload: "rac-pistol/pistol-stand-to-kneel",
} as const;

export const RACALVIN_RIFLE = {
  aimIdle: "rac-shooter/rifle-aiming-idle",
  run: "rac-shooter/rifle-run",
  jump: "rac-shooter/rifle-jump",
  reload: "rac-shooter/reloading",
  fire: "rac-shooter/firing-rifle",
  fireOverlay: "rac-shooter/firing-rifle#recoil",
} as const;

/** Optional one-shots (may be missing on disk — ensure* no-ops). */
export const RACALVIN_SPECIAL = {
  dance: "rac-loco/standing-idle-01",
} as const;

export function racalvinLocoClipKey(speed: LocoSpeed, dir: LocoDir): string {
  const isWalk = speed === "walk";
  if (dir === "left" || dir.endsWith("-left")) {
    return isWalk ? "rac-loco/standing-walk-left" : "rac-loco/standing-run-left";
  }
  if (dir === "right" || dir.endsWith("-right")) {
    return isWalk ? "rac-loco/standing-walk-right" : "rac-loco/standing-run-right";
  }
  if (dir.startsWith("backward")) {
    return isWalk ? "rac-loco/standing-walk-back" : "rac-loco/standing-run-back";
  }
  if (speed === "sprint") return "rac-loco/standing-run-forward";
  return isWalk ? "rac-loco/standing-walk-forward" : "rac-loco/standing-run-forward";
}

export function racalvinPistolClipKey(speed: LocoSpeed, dir: LocoDir): string {
  const base = speed === "walk" ? "pistol-walk" : "pistol-run";
  if (dir === "left") return "rac-pistol/pistol-strafe";
  if (dir === "right") return "rac-pistol/pistol-strafe-2";
  const backward = dir.startsWith("backward");
  const diagLeft = dir.endsWith("-left");
  const diagRight = dir.endsWith("-right");
  if (diagLeft || diagRight) {
    const arc = diagLeft ? "arc" : "arc-2";
    const key = backward
      ? `rac-pistol/${base}-backward-${arc}`
      : `rac-pistol/${base}-${arc}`;
    if (key in RACALVIN_CLIPS_BY_KEY) return key;
  }
  const straight = backward ? `rac-pistol/${base}-backward` : `rac-pistol/${base}`;
  return straight in RACALVIN_CLIPS_BY_KEY ? straight : RACALVIN_PISTOL.idle;
}

export function racalvinShooterClipKey(speed: LocoSpeed, dir: LocoDir): string {
  if (dir === "left") return "rac-shooter/strafe-left";
  if (dir === "right") return "rac-shooter/strafe-right";
  if (dir.startsWith("backward")) {
    return speed === "walk" ? "rac-shooter/walking-backwards" : "rac-shooter/run-backwards";
  }
  if (speed === "walk") return "rac-shooter/walking";
  return "rac-shooter/rifle-run";
}

export function racalvinStanceIdleKey(stance: FireStance): string {
  switch (stance) {
    case "pistol":
      return RACALVIN_PISTOL.idle;
    case "rifle":
    case "shotgun":
    case "bow":
      return RACALVIN_RIFLE.aimIdle;
    default:
      return RACALVIN_LOCO.idle;
  }
}

export function resolveRacalvinLocoBand(
  band: "idle" | "walk" | "run" | "sprint",
  dir: LocoDir,
  opts: {
    stance: FireStance | "none";
    crouch: boolean;
    aiming: boolean;
    pistolToggle: boolean;
  },
): string {
  let speed: LocoSpeed =
    band === "walk" ? "walk" : band === "run" ? "run" : "sprint";
  const stance =
    opts.stance === "none" && opts.pistolToggle ? ("pistol" as const) : opts.stance;

  if (opts.crouch && stance === "none") speed = "walk";

  if (stance === "none") {
    if (band === "idle") return RACALVIN_LOCO.idle;
    return racalvinLocoClipKey(speed, dir);
  }

  if (band === "idle") {
    if (stance === "pistol" && opts.crouch) return RACALVIN_PISTOL.idleKneel;
    return racalvinStanceIdleKey(stance);
  }

  if (stance === "pistol") return racalvinPistolClipKey(speed, dir);
  return racalvinShooterClipKey(speed, dir);
}

export function racalvinFireOverlayKey(stance: FireStance | "none"): string | null {
  if (stance === "rifle" || stance === "shotgun" || stance === "pistol") {
    return RACALVIN_RIFLE.fireOverlay;
  }
  return null;
}

export function racalvinReloadKey(stance: FireStance | "none"): string | null {
  if (stance === "pistol") return RACALVIN_PISTOL.reload;
  if (stance === "rifle" || stance === "shotgun") return RACALVIN_RIFLE.reload;
  return null;
}