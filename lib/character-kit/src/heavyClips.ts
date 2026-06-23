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

export type HeavyPack = "shooter" | "pistol" | "action" | "extra" | "parkour" | "rifle";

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
}

function clipUrl(pack: HeavyPack, file: string): string {
  return `/assets/grudges/heavy/anim/${pack}/${file}.fbx`;
}

export function heavyClipUrl(clip: HeavyClip): string {
  return clipUrl(clip.pack, clip.file);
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

const EXTRA_FILES = ["wall-run", "diagonal-wall-run", "sword-and-shield-slash"];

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

export const PISTOL_FIRE_OVERLAY: HeavyClip = {
  key: "pistol/pistol-fire#recoil",
  pack: "pistol",
  file: "pistol-fire",
  label: "Pistol Fire (recoil)",
  loop: false,
  inPlace: true,
  retarget: true,
  additive: true,
};

export const HEAVY_CLIPS: HeavyClip[] = [
  ...SHOOTER_FILES.map((f) => entry("shooter", f)),
  ...PISTOL_FILES.map((f) => entry("pistol", f)),
  PISTOL_FIRE_CLIP,
  ...ACTION_FILES.map((f) => entry("action", f)),
  ...EXTRA_FILES.map((f) => entry("extra", f)),
  ...PARKOUR_FILES.map(parkourEntry),
  ...RIFLE_FILES.map(rifleEntry),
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
};

// ── Traversal clip mapping (obstacle-course moves) ───────────────────────────
// Maps each interaction-volume kind to the body clip played while the controller
// drives that move. Keys index HEAVY_CLIPS_BY_KEY. The asset pack has no true
// hang / deadlift / brachiation clips, so those reuse the closest pose:
//   - hoop / monkeybars → action `falling-idle` (a loose hanging/flailing hold)
//   - deadlift          → null (no clip; the controller just plants the body)
// Documented here so a future asset drop can wire dedicated clips in one place.
export const TRAVERSAL: Record<string, string | null> = {
  vault: "parkour/stand-to-roll",
  crawl: "parkour/sliding",
  hoop: "action/falling-idle",
  deadlift: null,
  monkeybars: "action/falling-idle",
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
  key: "action/falling-to-roll#dodge",
  pack: "action",
  file: "falling-to-roll",
  label: "Dodge Roll",
  loop: false,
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

// ── Pistol-stance locomotion mapping ────────────────────────────────────────
// The pistol pack is NOT a full 8-direction set: it ships straight forward/back,
// left/right "arc" diagonals, and a lateral strafe. Map the controller's
// speed+direction onto the closest available pistol clip so toggling the pistol
// stance changes the whole locomotion feel, not just the idle pose.
export const PISTOL = {
  idle: "pistol/pistol-idle",
  idleKneel: "pistol/pistol-kneeling-idle",
  fire: "pistol/pistol-fire",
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

// ── Rifle (racShooter) stance ────────────────────────────────────────────────
// Driven when a RIFLE-kind gun is equipped: aim-idle when still, run/walk/strafe
// while moving, plus the fire/reload one-shots the shooter controller overlays.
export const RIFLE = {
  aimIdle: "rifle/rifle-aiming-idle",
  run: "rifle/rifle-run",
  walk: "rifle/walking",
  walkBack: "rifle/walking-backwards",
  runBack: "rifle/run-backwards",
  strafeLeft: "rifle/strafe-left",
  strafeRight: "rifle/strafe-right",
  fire: "rifle/firing-rifle",
  reload: "rifle/reloading",
  jump: "rifle/rifle-jump",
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
