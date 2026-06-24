/**
 * Headless guard for the RAC rifle-pack leg-retarget fix.
 *
 * The "bowed / splayed legs" bug was the rest-anchor correction in
 * `retargetRacClip` (lib/character-kit) being applied to the LEG bones. The fix
 * skips that correction for `*UpLeg` / `*Leg` / `*Foot` so the authored legs bind
 * raw, while the torso is still re-anchored so the body stays upright. It was
 * diagnosed with throwaway scripts; this is the permanent CI-style guard.
 *
 * GPU-free (no WebGL / R3F / Rapier): we parse the FBX straight from disk with
 * `FBXLoader().parse`, drive the REAL `retargetRacClip` / `captureSourceRest` /
 * `captureMixamorigRest` from `@workspace/character-kit` (NOT a copy), pose the
 * skeletons with a plain `AnimationMixer`, and measure bone geometry:
 *
 *   1. Each retargeted rifle LOCOMOTION clip reproduces the SOURCE leg directions
 *      (thigh + shin, both legs) within a small tolerance, in the hips-local frame
 *      — re-introducing the leg correction scrambles them 90-150° and fails here.
 *   2. The retargeted body stays UPRIGHT (hips->head points near +Y) — dropping
 *      the torso correction face-plants the body and fails here.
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
} from "@workspace/character-kit";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "../../..");
const HEAVY_DIR = join(
  REPO_ROOT,
  "artifacts/character-viewer/public/assets/grudges/heavy",
);
const HEAVY_FBX = join(HEAVY_DIR, "heavy.fbx");

// The retargeted rifle LOCOMOTION clips — the ones the bug visibly broke while
// moving in the aim stance. One-shots (fire/reload/turn) are not locomotion and
// aren't checked here.
const LOCO_CLIPS = [
  "rifle-run",
  "walking",
  "walking-backwards",
  "run-backwards",
  "strafe",
  "strafe-2",
  "strafe-left",
  "strafe-right",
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

function main(): void {
  if (!existsSync(HEAVY_FBX)) {
    console.error(`[validate-leg-retarget] heavy.fbx not found: ${HEAVY_FBX}`);
    console.error(
      "[validate-leg-retarget] this guard needs the Heavy assets under " +
        "artifacts/character-viewer/public/assets/grudges/heavy (gitignored, " +
        "fetched from R2). Skipping is NOT an option in CI — restore the assets.",
    );
    process.exit(2);
  }

  installHeadlessStubs();

  // Target rig: parse once, capture the mixamorig rest BEFORE any posing.
  const heavy = parseFbx(HEAVY_FBX);
  captureMixamorigRest(heavy);

  const failures: Failure[] = [];
  let checks = 0;

  for (const file of LOCO_CLIPS) {
    const path = join(HEAVY_DIR, "anim", "rifle", `${file}.fbx`);
    if (!existsSync(path)) {
      failures.push({ clip: file, detail: `clip FBX missing: ${path}` });
      continue;
    }

    // SOURCE: parse the clip's own (bare-bone) rig. Capture its rest pose BEFORE
    // posing it (the mixer overwrites bone transforms).
    const srcFbx = parseFbx(path);
    const srcClip = srcFbx.animations[0];
    if (!srcClip) {
      failures.push({ clip: file, detail: "no AnimationClip in source FBX" });
      continue;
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
      failures.push({ clip: file, detail: "hips bone not found" });
      srcMixer.stopAllAction();
      tgtMixer.stopAllAction();
      continue;
    }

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
            clip: file,
            detail: `missing bone for ${seg.label} @t=${nt}`,
          });
          continue;
        }
        const diff = angleDeg(srcDir, tgtDir);
        checks++;
        if (diff > LEG_TOL_DEG) {
          failures.push({
            clip: file,
            detail: `${seg.label} diverges ${diff.toFixed(1)}° (>${LEG_TOL_DEG}°) @t=${nt} — leg retarget regressed`,
          });
        }
      }

      // Torso: retargeted body must stay upright.
      const up = torsoUpWorld(heavy, "mixamorigHips", "mixamorigHead");
      checks++;
      if (!up) {
        failures.push({ clip: file, detail: `hips/head missing @t=${nt}` });
      } else if (up.y < TORSO_UP_MIN) {
        failures.push({
          clip: file,
          detail: `torso up-Y ${up.y.toFixed(2)} (<${TORSO_UP_MIN}) @t=${nt} — body face-planted`,
        });
      }
    }

    srcMixer.stopAllAction();
    tgtMixer.stopAllAction();
  }

  if (failures.length > 0) {
    console.error(
      `[validate-leg-retarget] FAILED — ${failures.length} assertion(s) across ${LOCO_CLIPS.length} clips:`,
    );
    for (const f of failures) console.error(`  • ${f.clip}: ${f.detail}`);
    process.exit(1);
  }

  console.log(
    `[validate-leg-retarget] OK — ${checks} checks across ${LOCO_CLIPS.length} ` +
      `rifle locomotion clips: legs match source within ${LEG_TOL_DEG}°, torso upright (up-Y ≥ ${TORSO_UP_MIN}).`,
  );
}

main();
