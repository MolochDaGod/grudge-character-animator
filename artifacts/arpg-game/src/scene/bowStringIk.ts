/**
 * Bow string visual + draw-hand IK for the combat lab.
 * Ported from character-viewer BowRig (Bip001 → mixamorig via solveTwoBoneIk).
 */
import * as THREE from "three";
import { clampReach, solveTwoBoneIk } from "@workspace/character-kit";

export interface BowLimbTips {
  topLocal: THREE.Vector3;
  botLocal: THREE.Vector3;
  axis: "x" | "y" | "z";
}

const _top = new THREE.Vector3();
const _bot = new THREE.Vector3();
const _mid = new THREE.Vector3();
const _hand = new THREE.Vector3();
const _strMid = new THREE.Vector3();
const _shoulder = new THREE.Vector3();
const _elbow = new THREE.Vector3();
const _nock = new THREE.Vector3();
const _ikTarget = new THREE.Vector3();
const _pull = new THREE.Vector3();
const _pole = new THREE.Vector3();

/** Scan bow GLB geometry for limb-tip nock points (longest axis). */
export function computeBowLimbTips(mesh: THREE.Object3D): BowLimbTips | null {
  let found: THREE.Mesh | undefined;
  mesh.traverse((n) => {
    if (!found && n instanceof THREE.Mesh && n.geometry instanceof THREE.BufferGeometry) {
      found = n;
    }
  });
  if (!found) return null;
  const geo = found.geometry;
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  if (!bb) return null;
  const size = new THREE.Vector3();
  bb.getSize(size);
  const axis: "x" | "y" | "z" =
    size.x >= size.y && size.x >= size.z ? "x" : size.y >= size.z ? "y" : "z";
  const posAttr = geo.attributes.position as THREE.BufferAttribute;
  const tmp = new THREE.Vector3();
  const topLocal = new THREE.Vector3();
  const botLocal = new THREE.Vector3();
  let maxA = -Infinity;
  let minA = Infinity;
  for (let i = 0; i < posAttr.count; i++) {
    tmp.fromBufferAttribute(posAttr, i);
    const a = tmp[axis];
    if (a > maxA) {
      maxA = a;
      topLocal.copy(tmp);
    }
    if (a < minA) {
      minA = a;
      botLocal.copy(tmp);
    }
  }
  return { topLocal, botLocal, axis };
}

export function createBowStringLine(): THREE.Line {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(9), 3));
  const line = new THREE.Line(
    g,
    new THREE.LineBasicMaterial({
      color: 0xefe8d2,
      transparent: true,
      opacity: 0.92,
      depthTest: true,
    }),
  );
  line.frustumCulled = false;
  line.visible = false;
  return line;
}

export function updateBowStringLine(
  line: THREE.Line,
  bow: THREE.Object3D,
  tips: BowLimbTips,
  nockWorld: THREE.Vector3,
): void {
  bow.updateWorldMatrix(true, false);
  _top.copy(tips.topLocal).applyMatrix4(bow.matrixWorld);
  _bot.copy(tips.botLocal).applyMatrix4(bow.matrixWorld);
  const pos = line.geometry.attributes.position as THREE.BufferAttribute;
  pos.setXYZ(0, _top.x, _top.y, _top.z);
  pos.setXYZ(1, nockWorld.x, nockWorld.y, nockWorld.z);
  pos.setXYZ(2, _bot.x, _bot.y, _bot.z);
  pos.needsUpdate = true;
  line.visible = true;
}

/**
 * Drive draw-hand onto string nock while aiming. Returns world nock for string line.
 * `drawFrac` 0..1 — 0 at rest, 1 at full overdraw.
 */
export function applyBowDrawIk(opts: {
  bow: THREE.Object3D;
  tips: BowLimbTips;
  drawUpper: THREE.Object3D;
  drawFore: THREE.Object3D;
  drawHand: THREE.Object3D;
  drawFrac: number;
  ikWeight?: number;
  drawStrength?: number;
  anchorRaise?: number;
  pole?: THREE.Vector3;
}): THREE.Vector3 {
  const {
    bow,
    tips,
    drawUpper,
    drawFore,
    drawHand,
    drawFrac,
    ikWeight = 0.92,
    drawStrength = 0.42,
    anchorRaise = 0.06,
  } = opts;

  bow.updateWorldMatrix(true, false);
  _top.copy(tips.topLocal).applyMatrix4(bow.matrixWorld);
  _bot.copy(tips.botLocal).applyMatrix4(bow.matrixWorld);
  _mid.addVectors(_top, _bot).multiplyScalar(0.5);
  drawHand.getWorldPosition(_hand);

  if (drawFrac < 1e-3) {
    _strMid.copy(_mid);
    return _strMid;
  }

  drawUpper.getWorldPosition(_shoulder);
  drawFore.getWorldPosition(_elbow);
  const l1 = _shoulder.distanceTo(_elbow);
  const l2 = _elbow.distanceTo(_hand);

  _pull.copy(_shoulder).sub(_mid);
  if (l1 > 1e-5 && l2 > 1e-5 && _pull.lengthSq() > 1e-8) {
    const armLen = l1 + l2;
    _pull.normalize();
    _nock
      .copy(_mid)
      .addScaledVector(_pull, drawStrength * armLen * drawFrac);
    _nock.y += anchorRaise * drawFrac;

    const weight = Math.min(1, Math.max(0, ikWeight)) * drawFrac;
    _ikTarget.copy(_hand).lerp(_nock, weight);

    if (opts.pole) {
      _pole.copy(opts.pole);
    } else {
      bow.getWorldDirection(_pole);
      _pole.negate();
    }

    const wantDist = clampReach(_shoulder.distanceTo(_ikTarget), l1, l2, 0.02);
    solveTwoBoneIk(drawUpper, drawFore, drawHand, _ikTarget, _pole);

    drawHand.getWorldPosition(_hand);
    if (_shoulder.distanceTo(_hand) > wantDist * 1.15) {
      solveTwoBoneIk(drawUpper, drawFore, drawHand, _ikTarget, _pole);
      drawHand.getWorldPosition(_hand);
    }

    _strMid.copy(_hand);
    return _strMid;
  }

  _strMid.copy(_mid).lerp(_hand, drawFrac);
  return _strMid;
}