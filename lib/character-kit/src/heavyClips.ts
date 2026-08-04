// Heavy character — animation clip catalog.
//
// The Heavy is a single Mixamo-rigged FBX (`mixamorig:` skeleton) shipped with
// four packs of raw Mixamo FBX clips. Because the model is already Mixamo-rigged,
// every clip applies directly via AnimationMixer — no Bip001 retarget needed.
//
// Asset layout (served from the configured asset base, see config/assets.ts):
//   /assets/grudges/heavy/heavy.fbx
//   /assets/grudges/heavy/anim/<pack>/<file>.fbx

export const HEAVY_MODEL_URL = "/assets/grudges/heavy/heavy.fbx";

export type HeavyPack =
  | "shooter"
  | "pistol"
  | "action"
  | "extra"
  | "parkour"
  | "rifle"
  | "shotgun"
  | "bow"
  | "knockout"
  | "magic"
  | "demon_1h"
  | "demon_2h"
  | "miya_longbow"
  | "monkey_staff";

export interface HeavyClip {
  /** Stable unique key: `<pack>/<file>`. */
  key: string;
  pack: HeavyPack;
  /** File name without extension, kebab-cased. */
  file: string;
  /** Human label for the browser/HUD. */
  label: string;
  /** Whether the clip should loop (locomotion / idles) vs play once. */
  loop: boolean;
  /**
   * Strip horizontal (XZ) root translation so the clip plays in place. Used for
   * locomotion the controller drives positionally. One-shots (jumps, deaths,
   * cover transitions) keep their authored root motion.
   */
  inPlace: boolean;
  /**
   * The racShooter rifle pack is authored on a DIFFERENT skeleton (bare
   * `Hips`/`Spine01`/`neck`/`Armature` bones, no `mixamorig` prefix), so its
   * tracks won't bind to the Heavy/soldier `mixamorig:` rig as-is. When true,
   * `loadHeavyClip` renames each track's bone to its `mixamorig*` equivalent
   * (and drops the unmatched root) so the clip drives the shared rig.
   */
  retarget?: boolean;
  /**
   * Play this clip as an ADDITIVE upper-body overlay (e.g. firing recoil) layered
   * on top of locomotion instead of replacing the whole body. The loader strips
   * the hips position track entirely (no root translation → no hop) and converts
   * every remaining track to additive relative to the clip's first frame, so the
   * legs keep their locomotion pose and only the authored recoil delta is added.
   */
  additive?: boolean;
  /** Baked rotation-only JSON vs raw Mixamo FBX. */
  format?: "fbx" | "json";
  /**
   * When set, load from `/anims/baked/<bakedRel>.json` (Bip001 tracks for race
   * characters). Prefer over heavy FBX path. Mixamo twin via `bakedRelMixamo`.
   */
  bakedRel?: string;
  /** Mixamo-named twin of `bakedRel` (explorer / Heavy mixamorig loaders). */
  bakedRelMixamo?: string;
}

function clipUrl(pack: HeavyPack, file: string, format: "fbx" | "json" = "fbx"): string {
  return `/assets/grudges/heavy/anim/${pack}/${file}.${format}`;
}

export function heavyClipUrl(clip: HeavyClip): string {
  return clipUrl(clip.pack, clip.file, clip.format ?? "fbx");
}

function titleCase(file: string): string {
  return file
    .split("-")
    .map((w) => (w.length <= 2 ? w : w[0].toUpperCase() + w.slice(1)))
    .join(" ");
}

// Files that read as one-shot transitions / actions (not looping locomotion).
const ONE_SHOT = new Set<string>([
  "cover-to-stand",
  "cover-to-stand-2",
  "falling-to-roll",
  "hard-landing",
  "jumping-up",
  "left-turn",
  "right-turn",
  "run-to-stop",
  "stand-to-cover",
  "stand-to-cover-2",
  "turn-90-left",
  "turn-90-right",
  "crouching-turn-90-left",
  "crouching-turn-90-right",
  "jump-up",
  "jump-down",
  "pistol-jump",
  "pistol-jump-2",
  "pistol-kneel-to-stand",
  "pistol-stand-to-kneel",
  "pistol-reload",
  "pistol-shooting",
  "sword-and-shield-slash",
  "death-crouching-headshot-front",
  "death-from-back-headshot",
  "death-from-front-headshot",
  "death-from-right",
  "death-from-the-back",
  "death-from-the-front",
]);

function entry(pack: HeavyPack, file: string): HeavyClip {
  const loop = !ONE_SHOT.has(file);
  // Deaths/jumps/falls keep authored root motion; everything looping plays in place.
  const isDeath = file.startsWith("death");
  const keepsRoot =
    isDeath ||
    file.includes("jump") ||
    file.includes("falling") ||
    file.includes("landing") ||
    file.includes("to-cover") ||
    file.includes("cover-to") ||
    file.includes("to-roll") ||
    file.includes("to-stop");
  return { key: `${pack}/${file}`, pack, file, label: titleCase(file), loop, inPlace: !keepsRoot };
}

const SHOOTER_FILES = [
  "idle",
  "idle-aiming",
  "idle-crouching",
  "idle-crouching-aiming",
  "walk-forward",
  "walk-forward-left",
  "walk-forward-right",
  "walk-backward",
  "walk-backward-left",
  "walk-backward-right",
  "walk-left",
  "walk-right",
  "run-forward",
  "run-forward-left",
  "run-forward-right",
  "run-backward",
  "run-backward-left",
  "run-backward-right",
  "run-left",
  "run-right",
  "sprint-forward",
  "sprint-forward-left",
  "sprint-forward-right",
  "sprint-backward",
  "sprint-backward-left",
  "sprint-backward-right",
  "sprint-left",
  "sprint-right",
  "walk-crouching-forward",
  "walk-crouching-forward-left",
  "walk-crouching-forward-right",
  "walk-crouching-backward",
  "walk-crouching-backward-left",
  "walk-crouching-backward-right",
  "walk-crouching-left",
  "walk-crouching-right",
  "jump-up",
  "jump-loop",
  "jump-down",
  "turn-90-left",
  "turn-90-right",
  "crouching-turn-90-left",
  "crouching-turn-90-right",
  "death-from-the-front",
  "death-from-the-back",
  "death-from-right",
  "death-from-front-headshot",
  "death-from-back-headshot",
  "death-crouching-headshot-front",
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
  "pistol-reload",
  "pistol-shooting",
];

const ACTION_FILES = [
  "idle",
  "idle-2",
  "idle-3",
  "idle-4",
  "idle-5",
  "walking",
  "running",
  "left-turn",
  "right-turn",
  "run-to-stop",
  "jumping-up",
  "falling-idle",
  "falling-to-roll",
  "hard-landing",
  "stand-to-cover",
  "stand-to-cover-2",
  "cover-to-stand",
  "cover-to-stand-2",
  "left-cover-sneak",
  "right-cover-sneak",
  "crouched-sneaking-left",
  "crouched-sneaking-right",
];

// Magic staff / spellcaster locomotion (Grudge6 Magic Locomotion Pack).
const MAGIC_FILES = [
  "standing-idle",
  "standing-walk-forward",
  "standing-walk-back",
  "standing-walk-left",
  "standing-walk-right",
  "standing-run-forward",
  "standing-run-back",
  "standing-run-left",
  "standing-run-right",
  "standing-sprint-forward",
  "standing-jump",
  "standing-jump-running",
  "standing-jump-running-landing",
  "standing-land-to-standing-idle",
  "standing-turn-left-90",
  "standing-turn-right-90",
];

const MAGIC_ONE_SHOT = new Set<string>([
  "standing-jump",
  "standing-jump-running",
  "standing-jump-running-landing",
  "standing-land-to-standing-idle",
  "standing-turn-left-90",
  "standing-turn-right-90",
]);

function magicEntry(file: string): HeavyClip {
  return {
    key: `magic/${file}`,
    pack: "magic",
    file,
    label: titleCase(file),
    loop: !MAGIC_ONE_SHOT.has(file),
    inPlace: true,
  };
}

export const MAGIC = {
  idle: "magic/standing-idle",
  walkForward: "magic/standing-walk-forward",
  walkBack: "magic/standing-walk-back",
  walkLeft: "magic/standing-walk-left",
  walkRight: "magic/standing-walk-right",
  runForward: "magic/standing-run-forward",
  runBack: "magic/standing-run-back",
  runLeft: "magic/standing-run-left",
  runRight: "magic/standing-run-right",
  sprintForward: "magic/standing-sprint-forward",
} as const;

export function magicClipKey(speed: LocoSpeed, dir: LocoDir): string {
  const isWalk = speed === "walk";
  if (dir === "left" || dir.endsWith("-left")) {
    return isWalk ? MAGIC.walkLeft : MAGIC.runLeft;
  }
  if (dir === "right" || dir.endsWith("-right")) {
    return isWalk ? MAGIC.walkRight : MAGIC.runRight;
  }
  if (dir.startsWith("backward")) {
    return isWalk ? MAGIC.walkBack : MAGIC.runBack;
  }
  if (speed === "sprint") return MAGIC.sprintForward;
  return isWalk ? MAGIC.walkForward : MAGIC.runForward;
}

const EXTRA_FILES = ["wall-run", "diagonal-wall-run", "sword-and-shield-slash"];

// Knockout / knockdown reactions (Mixamo clips staged from user uploads).
const KNOCKOUT_FILES = [
  "knocked-out",
  "knocked-unconscious",
  "knocked-up",
  "knocked-up-and-back",
];

function knockoutEntry(file: string): HeavyClip {
  const loop = file === "knocked-unconscious";
  // Fall / get-up one-shots keep authored root motion; the unconscious hold is in-place.
  const inPlace = file === "knocked-unconscious";
  return {
    key: `knockout/${file}`,
    pack: "knockout",
    file,
    label: titleCase(file),
    loop,
    inPlace,
  };
}

// Parkour pack — Mixamo clips copied from the same batch as the rest of the
// Heavy anims (compatible skeleton). These back the obstacle-course traversal
// moves. The controller drives all displacement itself, so every parkour clip is
// stripped to in-place (`parkourEntry` forces `inPlace: true`). `sliding` loops
// so it can hold for the duration of a crawl; `stand-to-roll` is a one-shot vault.
const PARKOUR_FILES = ["sliding", "stand-to-roll"];

function parkourEntry(file: string): HeavyClip {
  return {
    key: `parkour/${file}`,
    pack: "parkour",
    file,
    label: titleCase(file),
    loop: file === "sliding",
    inPlace: true,
  };
}

// ── racShooter rifle pack (retargeted to the mixamorig rig at load) ──────────
// Authored on a bare-bone skeleton (see HeavyClip.retarget). Every clip plays
// in place — the controller drives all displacement — and these one-shots are
// upper-body actions (fire/reload/turn/etc.) rather than looping locomotion.
const RIFLE_FILES = [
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

const RIFLE_ONE_SHOT = new Set<string>([
  "firing-rifle",
  "reloading",
  "rifle-jump",
  "toss-grenade",
  "hit-reaction",
  "turning-right-45-degrees",
  "turn-left",
]);

function rifleEntry(file: string): HeavyClip {
  return {
    key: `rifle/${file}`,
    pack: "rifle",
    file,
    label: titleCase(file),
    loop: !RIFLE_ONE_SHOT.has(file),
    inPlace: true,
    retarget: true,
  };
}

// A clean mixamorig-authored rifle aim-idle (NOT the bare-bone RAC pack, so no
// retarget). Used as the edit-mode "rifle / shotgun / crossbow" aim-pose hold.
export const RIFLE_DOWNRANGE_AIM: HeavyClip = {
  key: "rifle/downrange-aiming-idle",
  pack: "rifle",
  file: "downrange-aiming-idle",
  label: "Downrange Aiming Idle",
  loop: true,
  inPlace: true,
};

// ── Shotgun stance (Basic_Shooter mixamorig pack — no retarget) ───────────────
// A clean mixamorig clip set (aim-idle / run / walk / strafe / fire / reload /
// jump) that drives the SHOTGUN stance independently of the RAC rifle pack.
const SHOTGUN_FILES = [
  "aiming-idle",
  "run",
  "walking",
  "walking-backwards",
  "run-backwards",
  "strafe-left",
  "strafe-right",
  "strafe",
  "firing",
  "jump",
  "hit-reaction",
  "reload",
];

const SHOTGUN_ONE_SHOT = new Set<string>([
  "firing",
  "jump",
  "hit-reaction",
  "reload",
]);

function shotgunEntry(file: string): HeavyClip {
  return {
    key: `shotgun/${file}`,
    pack: "shotgun",
    file,
    label: titleCase(file),
    loop: !SHOTGUN_ONE_SHOT.has(file),
    inPlace: true,
  };
}

// ── Bow stance (arpgPro Longbow mixamorig pack — no retarget) ─────────────────
// Full bow set: hip + aim idle, draw / overdraw (hold) / recoil (release),
// equip / disarm one-shots, and 4-direction run / walk / aim-walk loco.
const BOW_FILES = [
  "idle",
  "aim-idle",
  "draw",
  "overdraw",
  "recoil",
  "equip",
  "disarm",
  "run-forward",
  "run-back",
  "run-left",
  "run-right",
  "walk-forward",
  "walk-back",
  "walk-left",
  "walk-right",
  "aim-walk-forward",
  "aim-walk-back",
  "aim-walk-left",
  "aim-walk-right",
];

const BOW_ONE_SHOT = new Set<string>(["draw", "recoil", "equip", "disarm"]);

function bowEntry(file: string): HeavyClip {
  return {
    key: `bow/${file}`,
    pack: "bow",
    file,
    label: titleCase(file),
    loop: !BOW_ONE_SHOT.has(file),
    inPlace: true,
  };
}

// The pistol-fire overlay is authored on the bare-bone RAC skeleton (like the
// rifle pack), NOT the mixamorig pistol pack, so it needs `retarget: true` and
// can't go through `entry()` (which sets retarget false). Declared standalone.
const PISTOL_FIRE_CLIP: HeavyClip = {
  key: "pistol/pistol-fire",
  pack: "pistol",
  file: "pistol-fire",
  label: "Pistol Fire",
  loop: false,
  inPlace: true,
  retarget: true,
};

// ── Additive firing-recoil overlays ─────────────────────────────────────────
// Same source FBX as the browseable `rifle/firing-rifle` / `pistol/pistol-fire`
// clips, but carry a UNIQUE `#recoil` key + `additive: true` so the loader caches
// their additive (hips-stripped, frame-0-relative) variant INDEPENDENTLY of the
// full-body clip the animation browser previews. The controller layers these on
// top of locomotion (AdditiveAnimationBlendMode) so firing never moves the legs
// or root — no hopping while shooting or run-and-gunning.
export const RIFLE_FIRE_OVERLAY: HeavyClip = {
  key: "rifle/firing-rifle#recoil",
  pack: "rifle",
  file: "firing-rifle",
  label: "Firing Rifle (recoil)",
  loop: false,
  inPlace: true,
  retarget: true,
  additive: true,
};

// Pistol fire recoil — the clean mixamorig "pistolShooting" clip (NOT the RAC
// pistol-fire), additive over locomotion so firing never moves the legs/root.
export const PISTOL_FIRE_OVERLAY: HeavyClip = {
  key: "pistol/pistol-shooting#recoil",
  pack: "pistol",
  file: "pistol-shooting",
  label: "Pistol Fire (recoil)",
  loop: false,
  inPlace: true,
  additive: true,
};

// Shotgun fire recoil — additive variant of the mixamorig shotgun firing clip.
export const SHOTGUN_FIRE_OVERLAY: HeavyClip = {
  key: "shotgun/firing#recoil",
  pack: "shotgun",
  file: "firing",
  label: "Shotgun Fire (recoil)",
  loop: false,
  inPlace: true,
  additive: true,
};

// Bow release recoil — additive variant of the bow recoil (string-snap) clip,
// layered over the aim/overdraw hold when an arrow looses.
export const BOW_RECOIL_OVERLAY: HeavyClip = {
  key: "bow/recoil#recoil",
  pack: "bow",
  file: "recoil",
  label: "Bow Release (recoil)",
  loop: false,
  inPlace: true,
  additive: true,
};

/** Baked demon weapon packs — one unique one-shot per attack for combo authoring. */
function demonBaked(
  pack: "demon_1h" | "demon_2h",
  file: string,
  label: string,
  bipRel: string,
  loop = false,
): HeavyClip {
  return {
    key: `${pack}/${file}`,
    pack,
    file,
    label,
    loop,
    inPlace: true,
    format: "json",
    bakedRel: bipRel,
    bakedRelMixamo: bipRel.replace(/^demon_grunt\//, "demon_grunt_mixamo/"),
  };
}

const DEMON_1H_CLIPS: HeavyClip[] = [
  demonBaked("demon_1h", "ready", "Ready", "demon_grunt/combat_1h/combat-1h-ready", true),
  demonBaked("demon_1h", "attack-a", "Attack A", "demon_grunt/combat_1h/combat-1h-attack"),
  demonBaked("demon_1h", "attack-b", "Attack B", "demon_grunt/combat_1h/combat-1h-attack01"),
  demonBaked("demon_1h", "attack-c", "Attack C", "demon_grunt/combat_1h/combat-1h-attack02"),
  demonBaked("demon_1h", "special-a", "Special A", "demon_grunt/combat_1h/combat-1h-attack-special"),
  demonBaked("demon_1h", "special-b", "Special B", "demon_grunt/combat_1h/combat-1h-attack-special01"),
  demonBaked("demon_1h", "off-a", "Offhand A", "demon_grunt/combat_1h/combat-1h-attack-off"),
  demonBaked("demon_1h", "off-b", "Offhand B", "demon_grunt/combat_1h/combat-1h-attack-off01"),
  demonBaked("demon_1h", "off-c", "Offhand C", "demon_grunt/combat_1h/combat-1h-attack-off02"),
  demonBaked("demon_1h", "parry", "Parry", "demon_grunt/combat_1h/combat-1h-parry"),
  demonBaked("demon_1h", "parry-off", "Parry Off", "demon_grunt/combat_1h/combat-1h-parry-off"),
  demonBaked("demon_1h", "parry-dual", "Parry Dual", "demon_grunt/combat_1h/combat-1h-parry-dual"),
  demonBaked("demon_1h", "hit", "Hit React", "demon_grunt/combat_1h/combat-1h-hit"),
  demonBaked("demon_1h", "dodge", "Dodge", "demon_grunt/combat_1h/combat-1h-dodge"),
  demonBaked("demon_1h", "stun", "Stun", "demon_grunt/combat_1h/combat-stun"),
  demonBaked("demon_1h", "death", "Death", "demon_grunt/combat_1h/death"),
  demonBaked("demon_1h", "idle", "Idle", "demon_grunt/locomotion/idle", true),
  demonBaked("demon_1h", "walk", "Walk", "demon_grunt/locomotion/walk-forward", true),
  demonBaked("demon_1h", "run", "Run", "demon_grunt/locomotion/run-forward", true),
];

const DEMON_2H_CLIPS: HeavyClip[] = [
  demonBaked("demon_2h", "ready", "Ready", "demon_grunt/combat_2h/ready", true),
  demonBaked("demon_2h", "attack-a", "Attack A", "demon_grunt/combat_2h/attack"),
  demonBaked("demon_2h", "attack-b", "Attack B", "demon_grunt/combat_2h/attack01"),
  demonBaked("demon_2h", "attack-c", "Attack C", "demon_grunt/combat_2h/attack02"),
  demonBaked("demon_2h", "special", "Special", "demon_grunt/combat_2h/attack-special"),
  demonBaked("demon_2h", "hit", "Hit React", "demon_grunt/combat_2h/hit"),
  demonBaked("demon_2h", "dodge", "Dodge", "demon_grunt/combat_2h/dodge"),
  demonBaked("demon_2h", "idle", "Idle", "demon_grunt/locomotion/idle", true),
  demonBaked("demon_2h", "walk", "Walk", "demon_grunt/locomotion/walk-forward", true),
  demonBaked("demon_2h", "run", "Run", "demon_grunt/locomotion/run-forward", true),
];

function miyaBaked(
  file: string,
  label: string,
  bipRel: string,
  loop = false,
): HeavyClip {
  return {
    key: `miya_longbow/${file}`,
    pack: "miya_longbow",
    file,
    label,
    loop,
    inPlace: true,
    format: "json",
    bakedRel: bipRel,
    bakedRelMixamo: bipRel.replace(/^miya_longbow\//, "miya_longbow_mixamo/"),
  };
}

const MIYA_LONGBOW_CLIPS: HeavyClip[] = [
  miyaBaked("idle", "Aim Idle", "miya_longbow/locomotion/idle-aim", true),
  miyaBaked("idle-fight", "Idle", "miya_longbow/locomotion/idle", true),
  miyaBaked("walk", "Walk", "miya_longbow/locomotion/walk", true),
  miyaBaked("run", "Run", "miya_longbow/locomotion/run", true),
  miyaBaked("run-alt", "Run Alt", "miya_longbow/locomotion/run-alt", true),
  miyaBaked("sprint", "Sprint", "miya_longbow/locomotion/sprint", true),
  miyaBaked("land", "Land", "miya_longbow/locomotion/land"),
  miyaBaked("shot-a", "Shot A", "miya_longbow/combat/shot-a"),
  miyaBaked("shot-b", "Shot B", "miya_longbow/combat/shot-b"),
  miyaBaked("shot-c", "Shot C", "miya_longbow/combat/shot-c"),
  miyaBaked("shot-d", "Shot D", "miya_longbow/combat/shot-d"),
  miyaBaked("skill", "Skill", "miya_longbow/combat/skill"),
  miyaBaked("aim-hold", "Aim Hold", "miya_longbow/combat/aim-hold", true),
  miyaBaked("recall", "Recall", "miya_longbow/combat/recall"),
  miyaBaked("spin", "Spin", "miya_longbow/combat/spin"),
  miyaBaked("taunt-a", "Taunt A", "miya_longbow/combat/taunt-a"),
  miyaBaked("taunt-b", "Taunt B", "miya_longbow/combat/taunt-b"),
  miyaBaked("death", "Death", "miya_longbow/combat/death"),
];

function monkeyBaked(
  file: string,
  label: string,
  bipRel: string,
  loop = false,
): HeavyClip {
  return {
    key: `monkey_staff/${file}`,
    pack: "monkey_staff",
    file,
    label,
    loop,
    inPlace: true,
    format: "json",
    bakedRel: bipRel,
    bakedRelMixamo: bipRel.replace(/^monkey_staff\//, "monkey_staff_mixamo/"),
  };
}

const MONKEY_STAFF_CLIPS: HeavyClip[] = [
  monkeyBaked("idle", "Idle", "monkey_staff/locomotion/idle", true),
  monkeyBaked("run", "Run", "monkey_staff/locomotion/run", true),
  monkeyBaked("land", "Land", "monkey_staff/locomotion/land"),
  monkeyBaked("attack-a", "Attack A", "monkey_staff/combat/attack-a"),
  monkeyBaked("attack-b", "Attack B", "monkey_staff/combat/attack-b"),
  monkeyBaked("attack-c", "Attack C", "monkey_staff/combat/attack-c"),
  monkeyBaked("skill-1", "Skill 1", "monkey_staff/combat/skill-1"),
  monkeyBaked("skill-2a", "Skill 2A", "monkey_staff/combat/skill-2a"),
  monkeyBaked("skill-2b", "Skill 2B", "monkey_staff/combat/skill-2b"),
  monkeyBaked("skill-2c", "Skill 2C", "monkey_staff/combat/skill-2c"),
  monkeyBaked("skill-2d", "Skill 2D", "monkey_staff/combat/skill-2d"),
  monkeyBaked("skill-3", "Skill 3", "monkey_staff/combat/skill-3"),
  monkeyBaked("skill-4", "Skill 4", "monkey_staff/combat/skill-4"),
  monkeyBaked("skill-5", "Skill 5", "monkey_staff/combat/skill-5"),
  monkeyBaked("spin", "Spin", "monkey_staff/combat/spin"),
  monkeyBaked("recall", "Recall", "monkey_staff/combat/recall"),
  monkeyBaked("taunt", "Taunt", "monkey_staff/combat/taunt"),
  monkeyBaked("death", "Death", "monkey_staff/combat/death"),
  monkeyBaked("death-alt", "Death Alt", "monkey_staff/combat/death-alt"),
];

export const HEAVY_CLIPS: HeavyClip[] = [
  ...SHOOTER_FILES.map((f) => entry("shooter", f)),
  ...PISTOL_FILES.map((f) => entry("pistol", f)),
  PISTOL_FIRE_CLIP,
  ...ACTION_FILES.map((f) => entry("action", f)),
  ...EXTRA_FILES.map((f) => entry("extra", f)),
  ...PARKOUR_FILES.map(parkourEntry),
  ...RIFLE_FILES.map(rifleEntry),
  RIFLE_DOWNRANGE_AIM,
  ...SHOTGUN_FILES.map(shotgunEntry),
  ...BOW_FILES.map(bowEntry),
  ...KNOCKOUT_FILES.map(knockoutEntry),
  ...MAGIC_FILES.map(magicEntry),
  ...DEMON_1H_CLIPS,
  ...DEMON_2H_CLIPS,
  ...MIYA_LONGBOW_CLIPS,
  ...MONKEY_STAFF_CLIPS,
];

export const HEAVY_CLIPS_BY_KEY: Record<string, HeavyClip> = Object.fromEntries(
  HEAVY_CLIPS.map((c) => [c.key, c]),
);

export const HEAVY_PACK_LABELS: Record<HeavyPack, string> = {
  shooter: "Shooter",
  pistol: "Pistol",
  action: "Action",
  extra: "Extra",
  parkour: "Parkour",
  rifle: "Rifle",
  shotgun: "Shotgun",
  bow: "Bow",
  knockout: "Knockout",
  magic: "Magic",
  demon_1h: "1H Melee",
  demon_2h: "2H Melee",
  miya_longbow: "Longbow",
  monkey_staff: "Staff / 2H",
};

/** Stable keys for the knockdown state machine (out → unconscious loop → get up). */
export const KNOCKOUT = {
  out: "knockout/knocked-out",
  unconscious: "knockout/knocked-unconscious",
  up: "knockout/knocked-up",
  upAndBack: "knockout/knocked-up-and-back",
} as const;

// ── Traversal clip mapping (obstacle-course moves) ────────────────────────────
// Maps each interaction-volume kind to the body clip played while the controller
// drives that move. Keys index HEAVY_CLIPS_BY_KEY. The pack has no true
// brachiation/hang clip, so the overhead grabs reuse the closest dangling pose
// (the hands are pulled onto the bar/hoop by IK regardless):
//   - vault            → parkour `stand-to-roll` (dive-roll over the obstacle)
//   - crawl            → parkour `sliding` (low slide through the gap)
//   - hoop / monkeybars → action `falling-idle` (a loose dangling hold)
//   - deadlift         → shooter `idle-crouching` (a braced low stance; the
//     controller adds a hip dip for the heave). IN-PLACE so it never drifts the
//     body off the obstacle while the per-frame recenter is suspended mid-move.
export const TRAVERSAL: Record<string, string | null> = {
  vault: "parkour/stand-to-roll",
  crawl: "parkour/sliding",
  hoop: "action/falling-idle",
  deadlift: "shooter/idle-crouching",
  monkeybars: "action/falling-idle",
};

// Per-move crossfade time (seconds) into the traversal body clip. A vault snaps
// in fast (explosive launch) while the grabs/holds ease on so the body settles
// onto the obstacle smoothly. Consumed by HeavyRig.playTraversalClip; falls back
// to the default locomotion crossfade for any unlisted kind.
export const TRAVERSAL_FADE: Record<string, number> = {
  vault: 0.1,
  crawl: 0.2,
  hoop: 0.28,
  deadlift: 0.22,
  monkeybars: 0.28,
};

// ── Named locomotion set used by the third-person controller ─────────────────
// All from the shooter pack (the richest 8-directional set). Keys index
// HEAVY_CLIPS_BY_KEY.
export const LOCO = {
  idle: "shooter/idle",
  idleAim: "shooter/idle-aiming",
  idleCrouch: "shooter/idle-crouching",
  idleCrouchAim: "shooter/idle-crouching-aiming",
  jumpUp: "shooter/jump-up",
  jumpLoop: "shooter/jump-loop",
  jumpDown: "shooter/jump-down",
} as const;

export type LocoSpeed = "walk" | "run" | "sprint";
export type LocoDir =
  | "forward"
  | "forward-left"
  | "forward-right"
  | "backward"
  | "backward-left"
  | "backward-right"
  | "left"
  | "right";

// Resolve a directional locomotion clip key for a speed + 8-way direction.
// Sprint has no backward-left/right diagonal in the pack → fall back to the
// straight component. Crouch only has walk speed.
export function locoClipKey(
  speed: LocoSpeed,
  dir: LocoDir,
  crouch: boolean,
): string {
  if (crouch) {
    const key = `shooter/walk-crouching-${dir}`;
    return key in HEAVY_CLIPS_BY_KEY ? key : LOCO.idleCrouch;
  }
  const key = `shooter/${speed}-${dir}`;
  if (key in HEAVY_CLIPS_BY_KEY) return key;
  // Fallbacks for missing diagonals at a given speed.
  const straight = dir.startsWith("forward")
    ? `${speed}-forward`
    : dir.startsWith("backward")
      ? `${speed}-backward`
      : `${speed}-${dir}`;
  const fk = `shooter/${straight}`;
  return fk in HEAVY_CLIPS_BY_KEY ? fk : LOCO.idle;
}

// ── One-shot action clips driven by the controller (roll / melee) ────────────
// These reuse existing source FBX files but carry a UNIQUE key (with a `#suffix`)
// and `inPlace: true` so their stripped-root variant caches independently of any
// browser preview of the same file (the clip loader caches + mutates per key).
// The controller drives displacement itself, so the body clip must play in place.
export const ROLL_CLIP: HeavyClip = {
  key: "parkour/stand-to-roll#dodge",
  pack: "parkour",
  file: "stand-to-roll",
  label: "Dodge Roll",
  loop: false,
  inPlace: true,
};

/** Hip-hop dance for the Danger Room DJ booth (mixamorig, in-place). */
export const DANCE_DJ_CLIP: HeavyClip = {
  key: "extra/hip-hop-dancing#dj",
  pack: "extra",
  file: "hip-hop-dancing",
  label: "Hip Hop Dance",
  loop: true,
  inPlace: true,
};

export const MELEE_CLIP: HeavyClip = {
  key: "extra/sword-and-shield-slash#melee",
  pack: "extra",
  file: "sword-and-shield-slash",
  label: "Slash",
  loop: false,
  inPlace: true,
};

export const THROW_CLIP: HeavyClip = {
  key: "rifle/toss-grenade#throw",
  pack: "rifle",
  file: "toss-grenade",
  label: "Toss Grenade",
  loop: false,
  inPlace: true,
  retarget: true,
};

/** Map a gait band + 8-way direction to a locomotion clip for the active stance. */
export function resolveLocoBand(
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

  // Crouch locomotion only ships walk-tier clips — fold run/sprint bands onto walk.
  if (opts.crouch && stance === "none") speed = "walk";

  if (stance === "none") {
    if (band === "idle") {
      return opts.crouch
        ? opts.aiming
          ? LOCO.idleCrouchAim
          : LOCO.idleCrouch
        : opts.aiming
          ? LOCO.idleAim
          : LOCO.idle;
    }
    return locoClipKey(speed, dir, opts.crouch);
  }

  if (band === "idle") return stanceIdleKey(stance);

  if (stance === "pistol") return pistolClipKey(speed, dir);
  if (stance === "bow") return bowClipKey(speed, dir, opts.aiming);
  return stanceLocoKey(stance, speed, dir, opts.aiming);
}

// ── Pistol-stance locomotion mapping ────────────────────────────────────────
// The pistol pack is NOT a full 8-direction set: it ships straight forward/back,
// left/right "arc" diagonals, and a lateral strafe. Map the controller's
// speed+direction onto the closest available pistol clip so toggling the pistol
// stance changes the whole locomotion feel, not just the idle pose.
export const PISTOL = {
  idle: "pistol/pistol-idle",
  idleKneel: "pistol/pistol-kneeling-idle",
  fire: "pistol/pistol-fire",
  reload: "pistol/pistol-reload",
} as const;

export function pistolClipKey(speed: LocoSpeed, dir: LocoDir): string {
  // Pistol pack has only walk + run sets; sprint borrows the run clips.
  const base = speed === "walk" ? "pistol-walk" : "pistol-run";
  // Pure lateral → strafe (two variants read as left / right).
  if (dir === "left") return "pistol/pistol-strafe";
  if (dir === "right") return "pistol/pistol-strafe-2";
  const backward = dir.startsWith("backward");
  const diagLeft = dir.endsWith("-left");
  const diagRight = dir.endsWith("-right");
  if (diagLeft || diagRight) {
    const arc = diagLeft ? "arc" : "arc-2";
    const key = backward
      ? `pistol/${base}-backward-${arc}`
      : `pistol/${base}-${arc}`;
    if (key in HEAVY_CLIPS_BY_KEY) return key;
  }
  const straight = backward ? `pistol/${base}-backward` : `pistol/${base}`;
  return straight in HEAVY_CLIPS_BY_KEY ? straight : PISTOL.idle;
}

// ── Rifle stance (mixamorig-native locomotion) ───────────────────────────────
// Gameplay NEVER uses the racShooter retarget pack (bare-bone skeleton → mixamorig
// rename scrambles hands/grip on the 25-bone rig). Idle = downrange-aiming-idle;
// locomotion / fire / reload / jump = the Basic_Shooter shotgun pack (same
// two-handed mixamorig clips, proven on Heavy + WW2 soldier).
export const RIFLE = {
  aimIdle: RIFLE_DOWNRANGE_AIM.key,
  run: "shotgun/run",
  walk: "shotgun/walking",
  walkBack: "shotgun/walking-backwards",
  runBack: "shotgun/run-backwards",
  strafeLeft: "shotgun/strafe-left",
  strafeRight: "shotgun/strafe-right",
  fire: "shotgun/firing",
  reload: "shotgun/reload",
  jump: "shotgun/jump",
} as const;

// Resolve a rifle-stance locomotion clip for a speed + 8-way direction. The pack
// ships forward run/walk, a backward walk + run, and lateral strafes; diagonals
// fall back to the straight forward/backward clip.
export function rifleClipKey(speed: LocoSpeed, dir: LocoDir): string {
  if (dir === "left") return RIFLE.strafeLeft;
  if (dir === "right") return RIFLE.strafeRight;
  if (dir.startsWith("backward")) {
    return speed === "walk" ? RIFLE.walkBack : RIFLE.runBack;
  }
  return speed === "walk" ? RIFLE.walk : RIFLE.run;
}

// ── Shotgun stance (Basic_Shooter mixamorig pack) ────────────────────────────
// Same loco shape as the rifle stance (forward run/walk, backward walk+run,
// lateral strafes); diagonals fall back to the straight forward/backward clip.
export const SHOTGUN = {
  aimIdle: "shotgun/aiming-idle",
  run: "shotgun/run",
  walk: "shotgun/walking",
  walkBack: "shotgun/walking-backwards",
  runBack: "shotgun/run-backwards",
  strafeLeft: "shotgun/strafe-left",
  strafeRight: "shotgun/strafe-right",
  fire: "shotgun/firing",
  reload: "shotgun/reload",
  jump: "shotgun/jump",
} as const;

export function shotgunClipKey(speed: LocoSpeed, dir: LocoDir): string {
  if (dir === "left") return SHOTGUN.strafeLeft;
  if (dir === "right") return SHOTGUN.strafeRight;
  if (dir.startsWith("backward")) {
    return speed === "walk" ? SHOTGUN.walkBack : SHOTGUN.runBack;
  }
  return speed === "walk" ? SHOTGUN.walk : SHOTGUN.run;
}

// ── Bow stance (arpgPro Longbow mixamorig pack) ──────────────────────────────
// Hip idle + aim idle, draw/overdraw/recoil archery cycle, equip/disarm, and a
// 4-direction run/walk loco set plus a dedicated aim-walk set used while drawn.
export const BOW = {
  idle: "bow/idle",
  aimIdle: "bow/aim-idle",
  draw: "bow/draw",
  overdraw: "bow/overdraw",
  recoil: "bow/recoil",
  equip: "bow/equip",
  disarm: "bow/disarm",
  run: "bow/run-forward",
  runBack: "bow/run-back",
  runLeft: "bow/run-left",
  runRight: "bow/run-right",
  walk: "bow/walk-forward",
  walkBack: "bow/walk-back",
  walkLeft: "bow/walk-left",
  walkRight: "bow/walk-right",
  aimWalk: "bow/aim-walk-forward",
  aimWalkBack: "bow/aim-walk-back",
  aimWalkLeft: "bow/aim-walk-left",
  aimWalkRight: "bow/aim-walk-right",
} as const;

// Resolve a bow-stance loco clip. While aiming (drawn) the dedicated aim-walk set
// keeps the bow trained downrange; otherwise the hip-carry run/walk set plays.
// run/sprint share the run set; lateral + diagonal map onto the nearest cardinal.
export function bowClipKey(
  speed: LocoSpeed,
  dir: LocoDir,
  aiming: boolean,
): string {
  const back = dir.startsWith("backward");
  const left = dir === "left" || dir.endsWith("-left");
  const right = dir === "right" || dir.endsWith("-right");
  if (aiming) {
    if (back) return BOW.aimWalkBack;
    if (left) return BOW.aimWalkLeft;
    if (right) return BOW.aimWalkRight;
    return BOW.aimWalk;
  }
  const isWalk = speed === "walk";
  if (back) return isWalk ? BOW.walkBack : BOW.runBack;
  if (left) return isWalk ? BOW.walkLeft : BOW.runLeft;
  if (right) return isWalk ? BOW.walkRight : BOW.runRight;
  return isWalk ? BOW.walk : BOW.run;
}

// ── Stance family (per-weapon-kind animation group) ──────────────────────────
// Mirrors weapons.ts#weaponStance. The rifle family covers rifle / sniper / rpg
// and the crossbow stub. Used to pick aim poses, fire overlays, and reload clips.
export type FireStance = "pistol" | "rifle" | "shotgun" | "bow";

// The held aim pose per stance — used by the pause/edit mode so the character
// stands in the correct posture while the equipped weapon is positioned.
export const STANCE_AIM_IDLE: Record<FireStance, string> = {
  pistol: PISTOL.idle,
  rifle: RIFLE_DOWNRANGE_AIM.key,
  shotgun: SHOTGUN.aimIdle,
  bow: BOW.aimIdle,
};

// The additive firing-recoil overlay per stance (layered over locomotion).
export function fireOverlayFor(stance: FireStance): HeavyClip {
  switch (stance) {
    case "pistol":
      return PISTOL_FIRE_OVERLAY;
    case "shotgun":
      return SHOTGUN_FIRE_OVERLAY;
    case "bow":
      return BOW_RECOIL_OVERLAY;
    default:
      // Rifle/sniper/rpg: native mixamorig shotgun fire overlay (not RAC retarget).
      return SHOTGUN_FIRE_OVERLAY;
  }
}

// The full-body reload clip key per stance. For the bow "reload" = nock a fresh
// arrow (the draw clip).
export function reloadKeyFor(stance: FireStance): string {
  switch (stance) {
    case "pistol":
      return PISTOL.reload;
    case "shotgun":
      return SHOTGUN.reload;
    case "bow":
      return BOW.draw;
    default:
      return RIFLE.reload;
  }
}

// Stance-aware locomotion resolver. Centralizes the per-stance clip-key choice so
// the controller can ask once. `bare` (no firearm) returns null → caller uses the
// default shooter loco set.
export function stanceLocoKey(
  stance: FireStance,
  speed: LocoSpeed,
  dir: LocoDir,
  aiming: boolean,
): string {
  switch (stance) {
    case "pistol":
      return pistolClipKey(speed, dir);
    case "shotgun":
      return shotgunClipKey(speed, dir);
    case "bow":
      return bowClipKey(speed, dir, aiming);
    default:
      return rifleClipKey(speed, dir);
  }
}

// Stance-aware standing idle (still / not moving). Pistol & bow have dedicated
// idles; rifle uses the downrange aim hold (rifle-aiming-idle palms face the
// wrong way on the mixamorig rig); shotgun uses its aim-idle hold.
export function stanceIdleKey(stance: FireStance): string {
  switch (stance) {
    case "pistol":
      return PISTOL.idle;
    case "shotgun":
      return SHOTGUN.aimIdle;
    case "bow":
      return BOW.aimIdle;
    default:
      return RIFLE_DOWNRANGE_AIM.key;
  }
}
