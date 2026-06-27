// ── Headless weapon-seating verifier (GPU-free) ──────────────────────────────
//
// Weapon seating (does the barrel point DOWN RANGE? does the support hand sit on
// the grip instead of in the chest?) is normally only checkable on a real GPU,
// which the sandbox lacks. This script verifies it WITHOUT pixels: it loads the
// real Heavy skeleton, applies the real aim-idle clip for each stance, rebuilds
// each weapon mesh with the SAME normalize/recenter math the game uses, attaches
// it to the right hand exactly like applyWeaponPose, then MEASURES the result in
// 3D space:
//
//   • barrel·forward      — the gun's long axis vs the direction the character
//                           aims (derived from the shoulder line). +1 = perfectly
//                           down range, 0 = sideways, -1 = backwards.
//   • muzzle height        — vertical component of the barrel (0 = level).
//   • support-hand → chest — after solving the support-hand grip IK, how far the
//                           left hand sits from the chest bone. Small = "hand in
//                           the chest"; a real two-handed grip reaches forward.
//
// For every weapon it also SEARCHES the 64 cardinal attach orientations
// ({0,90,180,270}³) and prints the one that best points the barrel down range +
// keeps the gun level — i.e. the attachRotDeg the catalog SHOULD use.

import * as THREE from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { WEAPONS, type WeaponDef } from "@workspace/character-kit";
import { solveTwoBoneIk } from "@workspace/character-kit";

const HERE = fileURLToPath(new URL(".", import.meta.url));
const PUBLIC = join(HERE, "../../artifacts/character-viewer/public");
const HEAVY_FBX = join(PUBLIC, "assets/grudges/heavy/heavy.fbx");
const ANIM_DIR = join(PUBLIC, "assets/grudges/heavy/anim");
const WEAPON_DIR = join(PUBLIC, "assets/grudges/weapons");

// Which aim-idle clip poses the body for each weapon stance. All are native
// mixamorig clips (bind directly to the Heavy) — the RAC rifle pack is skipped
// here on purpose; long guns share the shotgun shoulder pose, which is plenty to
// resolve the CARDINAL attach orientation.
function aimClipFor(def: WeaponDef): string {
  switch (def.kind) {
    case "pistol":
      return join(ANIM_DIR, "pistol/pistol-idle.fbx");
    case "bow":
      return join(ANIM_DIR, "bow/aim-idle.fbx");
    case "rifle":
    case "sniper":
      return join(ANIM_DIR, "rifle/downrange-aiming-idle.fbx");
    default:
      return join(ANIM_DIR, "shotgun/aiming-idle.fbx");
  }
}

function installHeadlessStubs(): void {
  (THREE.TextureLoader.prototype as unknown as { load: () => THREE.Texture }).load =
    () => new THREE.Texture();
  (THREE.ImageLoader.prototype as unknown as { load: () => object }).load = () => ({});
  if (!(globalThis as { window?: unknown }).window) {
    (globalThis as { window?: unknown }).window = {
      URL: { createObjectURL: () => "", revokeObjectURL: () => {} },
    };
  }
}

function readAb(path: string): ArrayBuffer {
  const buf = readFileSync(path);
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
}

function parseFbx(path: string): THREE.Group {
  return new FBXLoader().parse(readAb(path), "") as unknown as THREE.Group;
}

function parseGlb(path: string): Promise<THREE.Group> {
  return new Promise((resolve, reject) => {
    new GLTFLoader().parse(
      readAb(path),
      "",
      (g) => resolve(g.scene as unknown as THREE.Group),
      (e) => reject(e),
    );
  });
}

function findBoneBySuffix(root: THREE.Object3D, suffix: string): THREE.Bone | undefined {
  let found: THREE.Bone | undefined;
  root.traverse((o) => {
    if (!found && (o as THREE.Bone).isBone && o.name.endsWith(suffix)) {
      found = o as THREE.Bone;
    }
  });
  return found;
}

// Rebuild a weapon mesh in the SAME local frame loadWeaponMesh produces:
// normalize the longest axis → normalizeLength, recenter on the bbox center.
// Returns the built group plus its local-space bbox size so we can pick the
// barrel (longest) axis.
async function buildWeapon(def: WeaponDef): Promise<{ group: THREE.Group; size: THREE.Vector3 }> {
  const isGlb = /\.(glb|gltf)$/i.test(def.sourceUrl ?? "");
  const path = join(WEAPON_DIR, (def.sourceUrl ?? "").split("/").pop()!);
  const box = new THREE.Box3();
  const center = new THREE.Vector3();
  const size = new THREE.Vector3();
  const out = new THREE.Group();

  if (isGlb) {
    const scene = await parseGlb(path);
    scene.updateWorldMatrix(true, true);
    const geoms: THREE.BufferGeometry[] = [];
    box.makeEmpty();
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || !m.geometry) return;
      m.updateWorldMatrix(true, false);
      const g = m.geometry.clone();
      g.applyMatrix4(m.matrixWorld);
      g.computeBoundingBox();
      if (g.boundingBox) box.union(g.boundingBox);
      geoms.push(g);
    });
    box.getSize(size);
    box.getCenter(center);
    const longest = Math.max(size.x, size.y, size.z) || 1;
    const norm = def.normalizeLength / longest;
    for (const g of geoms) {
      g.translate(-center.x, -center.y, -center.z);
      g.scale(norm, norm, norm);
      out.add(new THREE.Mesh(g));
    }
  } else {
    const fbx = parseFbx(path);
    fbx.updateWorldMatrix(true, true);
    const want = (def.meshName ?? "").toLowerCase();
    let src: THREE.Mesh | undefined;
    fbx.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && !src && o.name.toLowerCase().includes(want)) src = m;
    });
    if (!src) throw new Error(`mesh "${def.meshName}" not found in ${path}`);
    src.updateWorldMatrix(true, false);
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const scl = new THREE.Vector3();
    src.matrixWorld.decompose(pos, quat, scl);
    const g = src.geometry.clone();
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(0, 0, 0), quat, scl));
    g.computeBoundingBox();
    g.boundingBox!.getSize(size);
    const longest = Math.max(size.x, size.y, size.z) || 1;
    const norm = def.normalizeLength / longest;
    g.scale(norm, norm, norm);
    g.computeBoundingBox();
    g.boundingBox!.getCenter(center);
    g.translate(-center.x, -center.y, -center.z);
    out.add(new THREE.Mesh(g));
    size.multiplyScalar(norm);
  }
  return { group: out, size };
}

const _v = new THREE.Vector3();
function horiz(v: THREE.Vector3): THREE.Vector3 {
  return _v.set(v.x, 0, v.z).normalize().clone();
}

// "Down range" = the character ROOT/group forward. The clip never rotates the
// group (only the bones inside it), and the Mixamo aim clips are authored so the
// weapon points along that group forward — which is also the axis the game yaws
// to the camera. So derive forward ONCE from the bind pose (no clip): arms are
// out to the sides, so shoulder-cross gives the facing axis, and the toes resolve
// its sign. This fixed world vector is the correct, stance-independent reference;
// rotating it by the aim-pose hips would wrongly re-add the body's blading.
function computeBindForward(heavyBind: THREE.Group): THREE.Vector3 {
  heavyBind.updateMatrixWorld(true);
  const lArm = findBoneBySuffix(heavyBind, "LeftArm")!;
  const rArm = findBoneBySuffix(heavyBind, "RightArm")!;
  const foot = findBoneBySuffix(heavyBind, "LeftFoot")!;
  const toe = findBoneBySuffix(heavyBind, "LeftToeBase") ?? findBoneBySuffix(heavyBind, "LeftToe");
  const rArmPos = new THREE.Vector3().setFromMatrixPosition(rArm.matrixWorld);
  const lArmPos = new THREE.Vector3().setFromMatrixPosition(lArm.matrixWorld);
  const shoulderAxis = new THREE.Vector3().subVectors(rArmPos, lArmPos);
  let fwd = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), shoulderAxis).normalize();
  // Toes point forward → use them to fix the sign.
  if (toe) {
    const footPos = new THREE.Vector3().setFromMatrixPosition(foot.matrixWorld);
    const toePos = new THREE.Vector3().setFromMatrixPosition(toe.matrixWorld);
    if (fwd.dot(horiz(new THREE.Vector3().subVectors(toePos, footPos))) < 0) fwd.negate();
  }
  return horiz(fwd);
}

interface Report {
  id: string;
  kind: string;
  twoHanded: boolean;
  defaultDot: number; // barrel·forward at the CURRENT catalog attachRotDeg
  defaultLevel: number; // |barrel.y| at current attachRotDeg
  best: { rot: [number, number, number]; dot: number; level: number };
  handToChest: number; // support hand → chest distance after grip IK (two-handed, current default)
  handToChestBest: number; // same, measured at the best orientation we'd apply
  dominance: number; // longest / next-longest mesh axis (barrel-axis confidence)
  forward: THREE.Vector3;
}

async function verify(def: WeaponDef, bindForward: THREE.Vector3): Promise<Report> {
  // Fresh skeleton per weapon (the mixer mutates it).
  const heavy = parseFbx(HEAVY_FBX);
  const clipFbx = parseFbx(aimClipFor(def));
  const clip = (clipFbx as unknown as { animations: THREE.AnimationClip[] }).animations[0];
  const mixer = new THREE.AnimationMixer(heavy);
  if (clip) {
    const action = mixer.clipAction(clip);
    action.play();
    mixer.setTime(0);
  }
  heavy.updateMatrixWorld(true);

  const rHand = findBoneBySuffix(heavy, "RightHand");
  const lArm = findBoneBySuffix(heavy, "LeftArm");
  const lFore = findBoneBySuffix(heavy, "LeftForeArm");
  const lHand = findBoneBySuffix(heavy, "LeftHand");
  const rArm = findBoneBySuffix(heavy, "RightArm");
  const chest = findBoneBySuffix(heavy, "Spine2") ?? findBoneBySuffix(heavy, "Spine1");
  if (!rHand || !lArm || !rArm || !chest) {
    throw new Error(`[${def.id}] missing bones (rHand/lArm/rArm/chest)`);
  }

  const handPos = new THREE.Vector3();
  const handQuat = new THREE.Quaternion();
  const handScl = new THREE.Vector3();
  rHand.matrixWorld.decompose(handPos, handQuat, handScl);
  // The Heavy rig is NOT unit-scaled — the hand bone's world scale is tiny, so the
  // game multiplies the weapon's local scale by 1/handWorldScale (weaponScaleComp)
  // to render at intended size. Replicate it so localToWorld(grip) matches the game.
  const comp = 1 / (handScl.x || 1);

  // Forward = the fixed bind-pose group forward (see computeBindForward). The clip
  // doesn't rotate the group, so this is the true, stance-independent down-range
  // axis the Mixamo aim clips are authored against.
  const chestPos = new THREE.Vector3().setFromMatrixPosition(chest.matrixWorld);
  const forward = bindForward.clone();

  if (process.env.DEBUG_SEAT) {
    // Cross-check against the right-forearm direction (a sensible aim proxy for
    // gun stances; the bow draws the right hand back so it legitimately diverges).
    const rForePos = new THREE.Vector3().setFromMatrixPosition(
      (findBoneBySuffix(heavy, "RightForeArm") ?? rArm).matrixWorld,
    );
    const fwdFore = horiz(new THREE.Vector3().subVectors(handPos, rForePos));
    console.error(
      `  [dbg ${def.id}] clipTracks=${clip ? clip.tracks.length : 0} ` +
        `forward·forearm=${forward.dot(fwdFore).toFixed(2)} ` +
        `forward=(${forward.x.toFixed(2)},${forward.y.toFixed(2)},${forward.z.toFixed(2)})`,
    );
  }

  // Build the weapon and attach it under the real hand bone exactly like the game.
  const { group: weapon, size } = await buildWeapon(def);
  rHand.add(weapon);
  // Rank the three local axes by length: longest = barrel (gun length), the
  // second = the gun's vertical (receiver height / magazine drop). We orient the
  // barrel down range AND keep the vertical axis upright — barrel direction alone
  // is only 2 DOF and leaves the roll free, which would let a perfectly-aimed gun
  // sit rolled 90° on its side. Constraining the vertical removes that freedom.
  const ax = [
    { i: 0, len: size.x },
    { i: 1, len: size.y },
    { i: 2, len: size.z },
  ].sort((a, b) => b.len - a.len);
  const unit = (i: number) => new THREE.Vector3(i === 0 ? 1 : 0, i === 1 ? 1 : 0, i === 2 ? 1 : 0);
  const barrelLocal = unit(ax[0].i);
  const vertLocal = unit(ax[1].i);
  if (process.env.DEBUG_SEAT) {
    const axName = ["X", "Y", "Z"];
    console.error(
      `  [dbg ${def.id}] meshSize=(${size.x.toFixed(2)},${size.y.toFixed(2)},${size.z.toFixed(2)}) ` +
        `barrelAxis=${axName[ax[0].i]} vertAxis=${axName[ax[1].i]}`,
    );
  }

  const bw = new THREE.Vector3();
  const vw = new THREE.Vector3();
  // Set an attach orientation on the real weapon child, recompute world matrices,
  // and read the barrel + vertical directions through the FULL parent chain (hand
  // bone + weapon local) — identical to what the rendered scene produces. `vert`
  // is the world-up component of the gun's vertical axis (sign-agnostic): 1 = the
  // gun stands upright/inverted in the vertical plane, 0 = rolled flat on its side.
  function scoreRot(rx: number, ry: number, rz: number): {
    dot: number;
    level: number;
    vert: number;
  } {
    weapon.position.set(def.attachPos[0], def.attachPos[1], def.attachPos[2]);
    weapon.rotation.set(
      THREE.MathUtils.degToRad(rx),
      THREE.MathUtils.degToRad(ry),
      THREE.MathUtils.degToRad(rz),
    );
    weapon.scale.setScalar(def.attachScale * comp);
    weapon.updateWorldMatrix(true, false);
    bw.copy(barrelLocal).transformDirection(weapon.matrixWorld).normalize();
    vw.copy(vertLocal).transformDirection(weapon.matrixWorld).normalize();
    return { dot: bw.dot(forward), level: Math.abs(bw.y), vert: Math.abs(vw.y) };
  }

  const cur = def.attachRotDeg;
  const curScore = scoreRot(cur[0], cur[1], cur[2]);

  // Two-stage search: a coarse 30° grid to find the basin, then a ±30° refine at
  // 5° steps around it. Cardinal-only steps leave a real gun visibly tilted (the
  // hand bone's aim-pose pitch isn't a multiple of 90°), so we need sub-90°
  // defaults. Score rewards pointing down range (dot→+1) and staying level (|y|→0).
  const norm = (d: number) => ((d % 360) + 360) % 360;
  function searchGrid(
    cx: number,
    cy: number,
    cz: number,
    span: number,
    step: number,
  ): { rot: [number, number, number]; dot: number; level: number; vert: number } {
    let b = {
      rot: [0, 0, 0] as [number, number, number],
      dot: -Infinity,
      level: 1,
      vert: 0,
    };
    let bScore = -Infinity;
    for (let dx = -span; dx <= span; dx += step) {
      for (let dy = -span; dy <= span; dy += step) {
        for (let dz = -span; dz <= span; dz += step) {
          const rx = norm(cx + dx);
          const ry = norm(cy + dy);
          const rz = norm(cz + dz);
          const s = scoreRot(rx, ry, rz);
          // Barrel down range (dot→+1) dominates; subtract the barrel tilt (level→0)
          // and reward the gun's vertical axis staying upright (vert→1, kills roll).
          const score = s.dot - 0.5 * s.level + 0.4 * s.vert;
          if (score > bScore) {
            bScore = score;
            b = { rot: [rx, ry, rz], dot: s.dot, level: s.level, vert: s.vert };
          }
        }
      }
    }
    return b;
  }
  const coarse = searchGrid(180, 180, 180, 180, 30); // full sphere, 30° steps
  const best = searchGrid(coarse.rot[0], coarse.rot[1], coarse.rot[2], 30, 5);

  // Confidence: how dominant the barrel axis is (longest / next-longest). A clean
  // long gun is >2; a near-cubic mesh (e.g. the shotgun GLB) is ~1.3 → the "barrel"
  // is ambiguous and the suggested default is low-confidence (flag for hand-tuning).
  const axes = [size.x, size.y, size.z].sort((a, b2) => b2 - a);
  const dominance = axes[1] > 1e-6 ? axes[0] / axes[1] : 999;

  // Support-hand grip IK at the CURRENT catalog orientation: drive the left hand
  // to the foregrip (weapon-local → world via the real child transform, exactly
  // like applyWeaponPose), then measure how far the hand lands from the chest. A
  // real two-handed grip reaches forward; "hand in chest" collapses toward Spine2.
  // Measure the support-hand reach both at the CURRENT catalog default (to expose
  // the "hand in chest" breakage) and at the BEST orientation we'd apply, since the
  // foregrip is authored in weapon-local space — re-pointing the barrel re-points
  // the grip target, so the orientation fix is expected to recover the reach too.
  const measureGrip = (r: readonly [number, number, number]): number => {
    if (!(def.twoHanded && lFore && lHand)) return NaN;
    scoreRot(r[0], r[1], r[2]); // re-seat weapon at this orientation
    const grip = new THREE.Vector3(def.foregrip[0], def.foregrip[1], def.foregrip[2]);
    weapon.localToWorld(grip);
    solveTwoBoneIk(lArm, lFore, lHand, grip);
    heavy.updateMatrixWorld(true);
    const lHandPos = new THREE.Vector3().setFromMatrixPosition(lHand.matrixWorld);
    return lHandPos.distanceTo(chestPos);
  };
  const handToChest = measureGrip(cur);
  const handToChestBest = measureGrip(best.rot);

  return {
    id: def.id,
    kind: def.kind,
    twoHanded: def.twoHanded,
    defaultDot: curScore.dot,
    defaultLevel: curScore.level,
    best,
    handToChest,
    handToChestBest,
    dominance,
    forward: forward.clone(),
  };
}

async function main(): Promise<void> {
  installHeadlessStubs();
  if (!existsSync(HEAVY_FBX)) {
    console.error(`[verify-weapon-seating] heavy.fbx not found at ${HEAVY_FBX}`);
    process.exit(1);
  }

  console.log("\n=== WEAPON SEATING (headless, GPU-free) ===");
  console.log(
    "barrel·forward: +1 = points down range, 0 = sideways, -1 = backwards. " +
      "level: |barrel.y|, 0 = horizontal.\n",
  );

  // Calibrate the rig forward ONCE from a fresh bind-pose skeleton (no clip).
  const bindForward = computeBindForward(parseFbx(HEAVY_FBX) as unknown as THREE.Group);
  if (process.env.DEBUG_SEAT) {
    console.error(
      `  [dbg calibration] bindForward(world)=` +
        `(${bindForward.x.toFixed(2)},${bindForward.y.toFixed(2)},${bindForward.z.toFixed(2)})`,
    );
  }

  const reports: Report[] = [];
  for (const def of WEAPONS) {
    if (!def.sourceUrl) continue;
    try {
      reports.push(await verify(def, bindForward));
    } catch (e) {
      console.error(`  ${def.id}: ERROR ${(e as Error).message}`);
    }
  }

  for (const r of reports) {
    const flagDir =
      r.defaultDot > 0.7 ? "OK " : Math.abs(r.defaultDot) > 0.7 ? "FLIP" : "BAD ";
    // The suggested default is trustworthy only when it points cleanly down range
    // AND the barrel axis is unambiguous. A near-cubic mesh (dominance < 1.6) can't
    // confidently pick a barrel — flag it for hand-tuning instead of auto-applying.
    const conf =
      r.best.dot > 0.85 && r.best.level < 0.2 && r.dominance >= 1.6
        ? "HIGH"
        : r.dominance < 1.6
          ? "LOW(axis?)"
          : "MED";
    console.log(
      `${flagDir} ${r.id.padEnd(10)} [${r.kind}]  ` +
        `barrel·fwd=${r.defaultDot.toFixed(2)} level=${r.defaultLevel.toFixed(2)}  ` +
        `=> best=[${r.best.rot.join(",")}] ` +
        `(dot=${r.best.dot.toFixed(2)}, level=${r.best.level.toFixed(2)}, dom=${r.dominance.toFixed(2)}, ${conf})` +
        (r.twoHanded
          ? `  handToChest=${r.handToChest.toFixed(2)}→${r.handToChestBest.toFixed(2)}`
          : ""),
    );
  }
  console.log(
    "\nLegend: OK=points forward, FLIP=aligned but muzzle reversed (negate/180), " +
      "BAD=points sideways. handToChest < ~0.20 ≈ support hand collapsing into the chest. " +
      "conf HIGH=apply default, MED=apply+spot-check, LOW=barrel axis ambiguous, hand-tune.\n",
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
