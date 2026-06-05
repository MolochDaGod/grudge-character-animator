import * as THREE from "three";
import type { WeaponDamageRole } from "../types/weapons";

// ── Combat marker auto-detection ──────────────────────────────────────────────
// Derives a weapon's damage point ("tip") and aim axis ("edge") straight from
// its geometry, so a freshly dropped-in FBX aims correctly with zero authoring.
// Mirrors the bow's limb-tip vertex scan (Scene.tsx BowRig): the real extreme
// vertex is used, not the bbox centre ± half-axis, because curved/forward-swept
// blades sit off their bbox axis.
//
// Everything is computed in the clone's LOCAL space (the space its children live
// in, before the clone's own grip pos/rot/scale), so at runtime
// `clone.localToWorld(tip)` yields the tip's world position under any grip pose,
// race, or scale.

export interface CombatMarkers {
  /** Damage point in the weapon clone's local space (face centre for shields). */
  tip: THREE.Vector3;
  /** Unit aim axis in clone-local space (long axis → tip; face normal for shields). */
  edge: THREE.Vector3;
}

/**
 * Scan every mesh under `root`, collect vertices in root-local space, and pick:
 *  - weapon: longest bbox axis = blade/shaft; tip = furthest vertex from the
 *    grip along it; edge = that axis pointing toward the tip.
 *  - shield: shortest bbox axis = the thin plate normal (block face); tip = face
 *    centre; edge = that normal (sign disambiguated at runtime vs. the target).
 */
export function detectCombatMarkers(
  root: THREE.Object3D,
  role: WeaponDamageRole,
): CombatMarkers {
  root.updateWorldMatrix(true, true);
  const rootInv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const m = new THREE.Matrix4();
  const v = new THREE.Vector3();
  const min = new THREE.Vector3(Infinity, Infinity, Infinity);
  const max = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
  const verts: number[] = [];

  root.traverse((n) => {
    const mesh = n as THREE.Mesh;
    if (!(mesh as THREE.Mesh).isMesh || !mesh.geometry) return;
    const pos = mesh.geometry.getAttribute("position") as THREE.BufferAttribute | undefined;
    if (!pos) return;
    m.multiplyMatrices(rootInv, mesh.matrixWorld);
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(m);
      min.min(v);
      max.max(v);
      verts.push(v.x, v.y, v.z);
    }
  });

  const tip = new THREE.Vector3();
  const edge = new THREE.Vector3(0, 0, 1);
  if (verts.length === 0) return { tip, edge };

  const size = new THREE.Vector3().subVectors(max, min);
  const center = new THREE.Vector3().addVectors(min, max).multiplyScalar(0.5);

  if (role === "shield") {
    const axis =
      size.x <= size.y && size.x <= size.z ? 0 : size.y <= size.z ? 1 : 2;
    edge.set(0, 0, 0).setComponent(axis, 1);
    tip.copy(center);
    return { tip, edge };
  }

  // Weapon: longest axis is the blade/shaft. The grip sits near the clone origin
  // (the hand bone), so the tip end is the extreme with the larger magnitude.
  const axis =
    size.x >= size.y && size.x >= size.z ? 0 : size.y >= size.z ? 1 : 2;
  const towardPos =
    Math.abs(max.getComponent(axis)) >= Math.abs(min.getComponent(axis));
  let best = -Infinity;
  for (let i = 0; i < verts.length; i += 3) {
    const c = verts[i + axis];
    const score = towardPos ? c : -c;
    if (score > best) {
      best = score;
      tip.set(verts[i], verts[i + 1], verts[i + 2]);
    }
  }
  edge.set(0, 0, 0).setComponent(axis, towardPos ? 1 : -1);
  return { tip, edge };
}
