/**
 * World-space muzzle tip + barrel axis from a posed weapon mesh.
 * Barrel = weapon local +Z (see weapons.ts / verify-weapon-seating).
 */
import * as THREE from "three";

const _origin = new THREE.Vector3();
const _barrelLocal = new THREE.Vector3(0, 0, 1);
const _box = new THREE.Box3();

/**
 * Tip of the weapon along local +Z (farthest AABB point on the barrel axis)
 * and unit barrel direction in world space.
 */
export function sampleWeaponBarrel(
  weapon: THREE.Object3D,
  outMuzzle: THREE.Vector3,
  outBarrelDir: THREE.Vector3,
): boolean {
  weapon.updateWorldMatrix(true, true);
  outBarrelDir.copy(_barrelLocal).transformDirection(weapon.matrixWorld);
  if (outBarrelDir.lengthSq() < 1e-10) return false;
  outBarrelDir.normalize();

  weapon.getWorldPosition(_origin);
  _box.setFromObject(weapon);
  if (_box.isEmpty()) return false;

  const { min, max } = _box;
  let best = -Infinity;
  for (let xi = 0; xi < 2; xi++) {
    for (let yi = 0; yi < 2; yi++) {
      for (let zi = 0; zi < 2; zi++) {
        const px = xi ? max.x : min.x;
        const py = yi ? max.y : min.y;
        const pz = zi ? max.z : min.z;
        const proj =
          (px - _origin.x) * outBarrelDir.x +
          (py - _origin.y) * outBarrelDir.y +
          (pz - _origin.z) * outBarrelDir.z;
        if (proj > best) {
          best = proj;
          outMuzzle.set(px, py, pz);
        }
      }
    }
  }
  return best > -Infinity;
}