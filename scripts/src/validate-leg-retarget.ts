/**
 * Headless guard for the RAC rifle/pistol-pack retarget path.
 *
 * The "bowed / splayed legs" bug was the rest-anchor correction in
 * `retargetRacClip` (lib/character-kit) being applied to the LEG bones. The fix
 * skips that correction for `*UpLeg` / `*Leg` / `*Foot` so the authored legs bind
 * raw, while the torso is still re-anchored so the body stays upright. It was
 * diagnosed with throwaway scripts; this is the permanent CI-style guard.
 *
 * The SAME `retargetRacClip` path also drives the bare-bone RAC FIRING / one-shot
 * clips (`rifle/firing-rifle`, `rifle/reloading`, `rifle/toss-grenade`,
 * `pistol/pistol-fire`) and the additive fire overlay (`RIFLE_FIRE_OVERLAY`). A
 * rest-anchor regression could scramble those clips' legs or face-plant the torso
 * while the locomotion clips still look fine, so they are guarded here too.
 *
 * GPU-free (no WebGL / R3F / Rapier): we parse the FBX straight from disk with
 * `FBXLoader().parse`, drive the REAL `retargetRacClip` / `makeAdditiveOverlay` /
 * `captureSourceRest` / `captureMixamorigRest` from `@workspace/character-kit`
 * (NOT a copy), pose the skeletons with a plain `AnimationMixer`, and measure
 * bone geometry / track values:
 *
 *   1. Each retargeted rifle LOCOMOTION and FIRING/one-shot clip reproduces the
 *      SOURCE leg directions (thigh + shin, both legs) within a small tolerance,
 *      in the hips-local frame — re-introducing the leg correction scrambles them
 *      90-150° and fails here.
 *   2. The retargeted body stays UPRIGHT (hips->head points near +Y) — dropping
 *      the torso correction face-plants the body and fails here.
 *   3. Each additive fire/recoil overlay keeps its defining properties: NO
 *      hips/root translation track survives, and every remaining track is
 *      frame-0-relative (quaternions start at identity, positions at zero) so it
 *      layers cleanly on top of locomotion instead of moving the legs/root. This
 *      covers the RAC `RIFLE_FIRE_OVERLAY` (retargeted) AND the mixamorig-native
 *      `PISTOL_FIRE_OVERLAY` / `SHOTGUN_FIRE_OVERLAY` / `BOW_RECOIL_OVERLAY`
 *      (authored directly on the rig, no retarget — additive invariant only).
 *
 * Run:
 *     pnpm --filter @workspace/scripts run validate-leg-retarget
 * (also wired into the root `pnpm run validate`). Exits non-zero on any failure.
 */
import * as THREE from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { readFileSync, existsSync } from "node:fs";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  captureMixamorigRest,
  captureSourceRest,
  retargetRacClip,
  makeAdditiveOverlay,
  RIFLE_FIRE_OVERLAY,
  PISTOL_FIRE_OVERLAY,
  SHOTGUN_FIRE_OVERLAY,
  BOW_RECOIL_OVERLAY,
} from "@workspace/character-kit";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "../../..");
const HEAVY_DIR_CANDIDATES = [
  join(REPO_ROOT, "artifacts/character-viewer/public/assets/grudges/heavy"),
  join(REPO_ROOT, "artifacts/arpg-game/public/assets/grudges/heavy"),
];

function resolveHeavyDir(): string | null {
  for (const dir of HEAVY_DIR_CANDIDATES) {
    if (existsSync(join(dir, "heavy.fbx"))) return dir;
  }
  return null;
}

function resolveClipFbx(pack: string, file: string): string | null {
  const rel = join("anim", pack, `${file}.fbx`);
  for (const dir of HEAVY_DIR_CANDIDATES) {
    const path = join(dir, rel);
    if (existsSync(path)) return path;
  }
  return null;
}

interface ClipRef {
  /** Asset pack folder under heavy/anim (e.g. "rifle", "pistol"). */
  pack: string;
  /** Clip file name without extension. */
  file: string;
  /**
   * Per-clip override for the torso-upright floor. Most clips keep the body near
   * vertical, but a few one-shots genuinely lean the torso hard mid-action (e.g.
   * the grenade-throw windup) and need a lower floor that still separates the real
   * lean from a face-plant regression. Defaults to TORSO_UP_MIN.
   */
  torsoUpMin?: number;
  /**
   * Whether this clip rides the bare-bone RAC `retargetRacClip` path before the
   * additive conversion. The RAC rifle/pistol overlays are authored on a bare
   * skeleton and must be retargeted; the pistol/shotgun/bow recoil overlays are
   * authored DIRECTLY on the mixamorig rig and skip retarget entirely. Defaults
   * to false.
   */
  retarget?: boolean;
}

// The retargeted rifle LOCOMOTION clips — the ones the bug visibly broke while
// moving in the aim stance.
const LOCO_CLIPS: ClipRef[] = [
  { pack: "rifle", file: "rifle-run" },
  { pack: "rifle", file: "walking" },
  { pack: "rifle", file: "walking-backwards" },
  { pack: "rifle", file: "run-backwards" },
  { pack: "rifle", file: "strafe" },
  { pack: "rifle", file: "strafe-2" },
  { pack: "rifle", file: "strafe-left" },
  { pack: "rifle", file: "strafe-right" },
];

// The retargeted FIRING / one-shot clips — same `retargetRacClip` path, but
// upper-body actions (fire / reload / grenade) rather than locomotion. A
// rest-anchor regression scrambles their legs / face-plants their torso too, and
// nothing else catches it. `pistol/pistol-fire` is also a bare-bone RAC clip
// (retarget: true), so it rides the identical path.
const FIRE_CLIPS: ClipRef[] = [
  { pack: "rifle", file: "firing-rifle" },
  { pack: "rifle", file: "reloading" },
  // The grenade-throw windup legitimately tips the retargeted torso to up-Y ~0.36
  // at mid-clip (firing/reload stay ≥ 0.45). A face-plant regression instead drives
  // up-Y NEGATIVE at the other sampled frames (~-0.1 to -0.2), so a 0.15 floor
  // passes the real lean while still catching a face-plant at 3 of the 4 samples.
  { pack: "rifle", file: "toss-grenade", torsoUpMin: 0.15 },
  { pack: "pistol", file: "pistol-fire" },
];

// The ADDITIVE fire/recoil overlays — converted to a hips-stripped, frame-0-relative
// additive overlay (makeAdditiveOverlay) layered over locomotion. Driven off the
// exported constants so they can't drift from the lib. The RAC rifle overlay also
// rides the bare-bone `retargetRacClip` path first (retarget: true); the pistol,
// shotgun, and bow recoil overlays are authored DIRECTLY on the mixamorig rig
// (no retarget) and so the additive invariant is the ONLY thing that can break.
const ADDITIVE_OVERLAYS: ClipRef[] = [
  { pack: RIFLE_FIRE_OVERLAY.pack, file: RIFLE_FIRE_OVERLAY.file, retarget: true },
  { pack: PISTOL_FIRE_OVERLAY.pack, file: PISTOL_FIRE_OVERLAY.file },
  { pack: SHOTGUN_FIRE_OVERLAY.pack, file: SHOTGUN_FIRE_OVERLAY.file },
  { pack: BOW_RECOIL_OVERLAY.pack, file: BOW_RECOIL_OVERLAY.file },
];

// Legs must reproduce the authored source within this angle. The fix yields ~0°
// (raw bind); the regression (leg correction) scrambles them 90-150°.
const LEG_TOL_DEG = 8;
// hips->head up-Y must clear this (upright). The fix keeps the body upright:
// forward/back loco yields ~0.91-0.96, and even the heavily-leaning strafe poses
// stay ~0.65. Dropping the torso correction face-plants the body to ~horizontal
// (up-Y near 0 / negative), so this threshold cleanly separates a real lean from
// a face-plant regression without false-flagging the legitimate strafe lean.
const TORSO_UP_MIN = 0.45;
// Normalized clip times sampled per clip (the bug is worst mid-motion).
const SAMPLE_TS = [0, 0.25, 0.5, 0.75];
// An additive overlay is frame-0-relative: after makeClipAdditive every quaternion
// track starts at identity and every position track at zero. Numerically this is
// exact up to float error; this tolerance only catches a real regression (the
// overlay losing its additive/hips-stripped property).
const ADDITIVE_EPS = 1e-4;

// Leg segments measured in the hips-local frame: from the named bone to its
// child (thigh = UpLeg->Leg, shin = Leg->Foot), for both legs. Names are given
// per skeleton (bare source vs mixamorig rig).
const SEGMENTS: Array<{ label: string; from: string; to: string }> = [
  { label: "L-thigh", from: "LeftUpLeg", to: "LeftLeg" },
  { label: "L-shin", from: "LeftLeg", to: "LeftFoot" },
  { label: "R-thigh", from: "RightUpLeg", to: "RightLeg" },
  { label: "R-shin", from: "RightLeg", to: "RightFoot" },
];

function installHeadlessStubs(): void {
  (THREE.TextureLoader.prototype as unknown as { load: () => THREE.Texture }).load =
    () => new THREE.Texture();
  (THREE.ImageLoader.prototype as unknown as { load: () => object }).load = () => ({});
  // FBXLoader.parseImage hits window.URL.createObjectURL for embedded textures,
  // which doesn't exist in Node — stub a minimal window so parsing never throws.
  if (!(globalThis as { window?: unknown }).window) {
    (globalThis as { window?: unknown }).window = {
      URL: { createObjectURL: () => "", revokeObjectURL: () => {} },
    };
  }
}

function parseFbx(path: string): THREE.Group {
  const buf = readFileSync(path);
  const ab = buf.buffer.slice(
    buf.byteOffset,
    buf.byteOffset + buf.byteLength,
  ) as ArrayBuffer;
  return new FBXLoader().parse(ab, "") as unknown as THREE.Group;
}

function findBone(root: THREE.Object3D, name: string): THREE.Object3D | null {
  let found: THREE.Object3D | null = null;
  root.traverse((node) => {
    if (!found && node.name === name) found = node;
  });
  return found;
}

// Direction of a bone segment in the hips-local frame at the given pose.
// Returns null if any bone is missing.
function segmentDirHipsLocal(
  root: THREE.Object3D,
  hips: THREE.Object3D,
  fromName: string,
  toName: string,
): THREE.Vector3 | null {
  const from = findBone(root, fromName);
  const to = findBone(root, toName);
  if (!from || !to) return null;
  const fromW = from.getWorldPosition(new THREE.Vector3());
  const toW = to.getWorldPosition(new THREE.Vector3());
  const dirW = toW.sub(fromW);
  if (dirW.lengthSq() < 1e-12) return null;
  const hipsQ = hips.getWorldQuaternion(new THREE.Quaternion()).invert();
  return dirW.applyQuaternion(hipsQ).normalize();
}

// hips->head direction in WORLD space (upright check).
function torsoUpWorld(
  root: THREE.Object3D,
  hipsName: string,
  headName: string,
): THREE.Vector3 | null {
  const hips = findBone(root, hipsName);
  const head = findBone(root, headName);
  if (!hips || !head) return null;
  const a = hips.getWorldPosition(new THREE.Vector3());
  const b = head.getWorldPosition(new THREE.Vector3());
  const d = b.sub(a);
  if (d.lengthSq() < 1e-12) return null;
  return d.normalize();
}

interface Failure {
  clip: string;
  detail: string;
}

function angleDeg(a: THREE.Vector3, b: THREE.Vector3): number {
  return (Math.acos(THREE.MathUtils.clamp(a.dot(b), -1, 1)) * 180) / Math.PI;
}

// Pose-check ONE retargeted RAC clip against its source: at several sampled times
// assert the retargeted legs reproduce the SOURCE leg directions (hips-local) and
// the retargeted body stays upright. Pushes any failures and returns the number of
// assertions performed. `heavy` is the shared target rig (mixamorig rest already
// captured); each clip gets fresh mixers that are stopped before returning.
function checkPoseClip(
  ref: ClipRef,
  heavy: THREE.Object3D,
  heavyDir: string,
  failures: Failure[],
  skipped: string[],
): number {
  const label = `${ref.pack}/${ref.file}`;
  const path = resolveClipFbx(ref.pack, ref.file);
  if (!path) {
    skipped.push(label);
    console.warn(`[validate-leg-retarget] skip (clip FBX missing): ${label}`);
    return 0;
  }

  // SOURCE: parse the clip's own (bare-bone) rig. Capture its rest pose BEFORE
  // posing it (the mixer overwrites bone transforms).
  const srcFbx = parseFbx(path);
  const srcClip = srcFbx.animations[0];
  if (!srcClip) {
    failures.push({ clip: label, detail: "no AnimationClip in source FBX" });
    return 0;
  }
  const srcRest = captureSourceRest(srcFbx);

  // TARGET: the REAL retarget path on a clone (so the source clip stays intact
  // for source-side posing).
  const retClip = retargetRacClip(srcClip.clone(), srcRest);

  const srcMixer = new THREE.AnimationMixer(srcFbx);
  srcMixer.clipAction(srcClip).play();

  const tgtMixer = new THREE.AnimationMixer(heavy);
  tgtMixer.clipAction(retClip).play();

  const dur = srcClip.duration || 1;
  const srcHips = findBone(srcFbx, "Hips");
  const tgtHips = findBone(heavy, "mixamorigHips");
  if (!srcHips || !tgtHips) {
    failures.push({ clip: label, detail: "hips bone not found" });
    srcMixer.stopAllAction();
    tgtMixer.stopAllAction();
    return 0;
  }

  let checks = 0;
  for (const nt of SAMPLE_TS) {
    const t = nt * dur;
    srcMixer.setTime(t);
    tgtMixer.setTime(t);
    srcFbx.updateMatrixWorld(true);
    heavy.updateMatrixWorld(true);

    // Legs: retargeted must reproduce the source direction (hips-local).
    for (const seg of SEGMENTS) {
      const srcDir = segmentDirHipsLocal(srcFbx, srcHips, seg.from, seg.to);
      const tgtDir = segmentDirHipsLocal(
        heavy,
        tgtHips,
        `mixamorig${seg.from}`,
        `mixamorig${seg.to}`,
      );
      if (!srcDir || !tgtDir) {
        failures.push({
          clip: label,
          detail: `missing bone for ${seg.label} @t=${nt}`,
        });
        continue;
      }
      const diff = angleDeg(srcDir, tgtDir);
      checks++;
      if (diff > LEG_TOL_DEG) {
        failures.push({
          clip: label,
          detail: `${seg.label} diverges ${diff.toFixed(1)}° (>${LEG_TOL_DEG}°) @t=${nt} — leg retarget regressed`,
        });
      }
    }

    // Torso: retargeted body must stay upright (per-clip floor for hard leans).
    const torsoFloor = ref.torsoUpMin ?? TORSO_UP_MIN;
    const up = torsoUpWorld(heavy, "mixamorigHips", "mixamorigHead");
    checks++;
    if (!up) {
      failures.push({ clip: label, detail: `hips/head missing @t=${nt}` });
    } else if (up.y < torsoFloor) {
      failures.push({
        clip: label,
        detail: `torso up-Y ${up.y.toFixed(2)} (<${torsoFloor}) @t=${nt} — body face-planted`,
      });
    }
  }

  srcMixer.stopAllAction();
  tgtMixer.stopAllAction();
  return checks;
}

// Validate ONE retargeted ADDITIVE fire overlay for the properties that matter to
// it — NOT full-body upright (it layers on top of locomotion as a delta). Drives
// the REAL retargetRacClip → makeAdditiveOverlay path and asserts:
//   1. No hips/root translation track survives (no hop while firing).
//   2. Every remaining track is frame-0-relative: quaternion tracks start at
//      identity, position tracks at zero (the additive defining property).
// Pushes any failures and returns the number of assertions performed.
function checkAdditiveOverlay(
  ref: ClipRef,
  heavyDir: string,
  failures: Failure[],
  skipped: string[],
): number {
  const label = `${ref.pack}/${ref.file}#additive`;
  const path = resolveClipFbx(ref.pack, ref.file);
  if (!path) {
    skipped.push(label);
    console.warn(`[validate-leg-retarget] skip (clip FBX missing): ${label}`);
    return 0;
  }

  const srcFbx = parseFbx(path);
  const srcClip = srcFbx.animations[0];
  if (!srcClip) {
    failures.push({ clip: label, detail: "no AnimationClip in source FBX" });
    return 0;
  }
  // REAL path: RAC overlays retarget onto the mixamorig rig first; mixamorig-native
  // overlays (pistol/shotgun/bow recoil) bind directly and skip retarget. Then build
  // the additive overlay. Both steps mutate, so feed a fresh clone.
  const bound = ref.retarget
    ? retargetRacClip(srcClip.clone(), captureSourceRest(srcFbx))
    : srcClip.clone();
  const overlay = makeAdditiveOverlay(bound);

  let checks = 0;

  // 1. No hips/root translation track may remain (additive overlay must not
  //    contribute root motion → no hop while firing / run-and-gunning).
  checks++;
  const hipsPos = overlay.tracks.find(
    (t) => t.name.endsWith(".position") && /hips/i.test(t.name),
  );
  if (hipsPos) {
    failures.push({
      clip: label,
      detail: `hips position track survived (${hipsPos.name}) — overlay would move the root`,
    });
  }

  // Sanity: the overlay must actually carry content (a regression that filtered
  // everything out would silently pass the per-track checks below).
  checks++;
  if (overlay.tracks.length === 0) {
    failures.push({ clip: label, detail: "overlay has no tracks after additive conversion" });
  }

  // 2. Frame-0-relative: every quaternion track starts at identity, every
  //    position track at zero (the defining property of an additive clip).
  for (const track of overlay.tracks) {
    const v = track.values;
    if (track.name.endsWith(".quaternion")) {
      checks++;
      if (v.length < 4) {
        failures.push({ clip: label, detail: `${track.name}: quaternion track too short` });
        continue;
      }
      const dx = Math.abs(v[0]);
      const dy = Math.abs(v[1]);
      const dz = Math.abs(v[2]);
      const dw = Math.abs(v[3] - 1);
      if (dx > ADDITIVE_EPS || dy > ADDITIVE_EPS || dz > ADDITIVE_EPS || dw > ADDITIVE_EPS) {
        failures.push({
          clip: label,
          detail: `${track.name}: frame-0 quat (${v[0].toFixed(4)},${v[1].toFixed(4)},${v[2].toFixed(4)},${v[3].toFixed(4)}) not identity — not frame-0-relative`,
        });
      }
    } else if (track.name.endsWith(".position")) {
      checks++;
      if (v.length < 3) {
        failures.push({ clip: label, detail: `${track.name}: position track too short` });
        continue;
      }
      if (
        Math.abs(v[0]) > ADDITIVE_EPS ||
        Math.abs(v[1]) > ADDITIVE_EPS ||
        Math.abs(v[2]) > ADDITIVE_EPS
      ) {
        failures.push({
          clip: label,
          detail: `${track.name}: frame-0 pos (${v[0].toFixed(4)},${v[1].toFixed(4)},${v[2].toFixed(4)}) not zero — not frame-0-relative`,
        });
      }
    }
  }

  return checks;
}

function main(): void {
  const heavyDir = resolveHeavyDir();
  if (!heavyDir) {
    console.error("[validate-leg-retarget] heavy.fbx not found in any candidate root:");
    for (const dir of HEAVY_DIR_CANDIDATES) console.error(`  • ${dir}`);
    console.error(
      "[validate-leg-retarget] restore Heavy assets under character-viewer/public " +
        "(sync from R2) or arpg-game/public (bundled subset).",
    );
    process.exit(2);
  }

  const heavyFbx = join(heavyDir, "heavy.fbx");
  installHeadlessStubs();

  // Target rig: parse once, capture the mixamorig rest BEFORE any posing.
  const heavy = parseFbx(heavyFbx);
  captureMixamorigRest(heavy);

  const failures: Failure[] = [];
  const skipped: string[] = [];
  let checks = 0;

  // Locomotion + firing/one-shot clips share the same retarget pose check.
  const poseClips = [...LOCO_CLIPS, ...FIRE_CLIPS];
  for (const ref of poseClips) {
    checks += checkPoseClip(ref, heavy, heavyDir, failures, skipped);
  }

  // Additive fire overlays use a different invariant (no root, frame-0-relative).
  for (const ref of ADDITIVE_OVERLAYS) {
    checks += checkAdditiveOverlay(ref, heavyDir, failures, skipped);
  }

  if (failures.length > 0) {
    console.error(
      `[validate-leg-retarget] FAILED — ${failures.length} assertion(s):`,
    );
    for (const f of failures) console.error(`  • ${f.clip}: ${f.detail}`);
    process.exit(1);
  }

  if (checks === 0) {
    console.warn(
      `[validate-leg-retarget] SKIP — heavy.fbx present (${heavyDir}) but no RAC/mixamorig ` +
        `clip FBXs staged (${skipped.length} missing). Stage rifle/pistol RAC pack under ` +
        `heavy/anim/ to run the full guard.`,
    );
    process.exit(0);
  }

  const skipNote =
    skipped.length > 0 ? ` (${skipped.length} clip(s) skipped — FBX not staged)` : "";
  console.log(
    `[validate-leg-retarget] OK — ${checks} checks${skipNote} across available ` +
      `locomotion/firing RAC clips (legs within ${LEG_TOL_DEG}°, torso up-Y ≥ ${TORSO_UP_MIN}) ` +
      `and mixamorig-native additive overlays (no root translation, frame-0-relative).`,
  );
}

main();
