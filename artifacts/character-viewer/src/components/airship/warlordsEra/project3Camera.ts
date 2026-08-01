/**
 * HARD SSOT — Captain's quarters / Foundry create camera from project (3).json.
 *
 * Source:
 *   D:\Games\Models\project (3).json → Camera / FoundryCreateCamera
 *   D:\Games\Models\scene (3).glb
 *
 * Already SI metres relative to cabin floor (eye at z=4.75 looking at hero line).
 * Use ONLY on cabin / create scenes — never on airship deck.
 */
import * as THREE from "three";

export const PROJECT3_CAMERA = {
  name: "FoundryCreateCamera",
  position: new THREE.Vector3(0.15, 1.55, 4.75),
  lookAt: new THREE.Vector3(0, 0.95, 0.55),
  fov: 42,
  near: 0.35,
  /** project (3) FoundryCreateCamera.far */
  far: 200,
  /** Hero pad feet from project (3) slot*_hero */
  slotFeet: [
    new THREE.Vector3(-1.05, 0, 0.55),
    new THREE.Vector3(-0.35, 0, 0.55),
    new THREE.Vector3(0.35, 0, 0.55),
    new THREE.Vector3(1.05, 0, 0.55),
  ] as const,
} as const;

export function applyProject3Camera(camera: THREE.PerspectiveCamera): void {
  camera.fov = PROJECT3_CAMERA.fov;
  camera.near = PROJECT3_CAMERA.near;
  camera.far = PROJECT3_CAMERA.far;
  camera.position.copy(PROJECT3_CAMERA.position);
  camera.lookAt(PROJECT3_CAMERA.lookAt);
  camera.updateProjectionMatrix();
}
