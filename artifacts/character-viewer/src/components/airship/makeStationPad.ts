/**
 * Tiny green station pad for Foundry deck slots.
 * Extracted so FloatingIslandsCinema does not pull UV/LOA station graph.
 */
import * as THREE from "three";

export function makeStationPad(
  feet: THREE.Vector3,
  radius = 0.55,
  color = 0x86efac,
): THREE.Mesh {
  const geo = new THREE.CircleGeometry(radius, 28);
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.28,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.copy(feet);
  mesh.position.y += 0.03;
  mesh.name = "DeckStationPad";
  mesh.userData.stationPad = true;
  return mesh;
}
