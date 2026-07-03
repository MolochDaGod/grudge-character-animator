import * as THREE from "three";
import { pickSoftLockTarget } from "./worldStore";

const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();

/** Walk up from a hit mesh to find a registered soft-lock target id. */
function targetIdFromObject(obj: THREE.Object3D | null): number | null {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    const id = cur.userData?.targetId;
    if (typeof id === "number") return id;
    cur = cur.parent;
  }
  return null;
}

/**
 * LMB select in default mode — raycast hostile targets under the cursor.
 * Returns the picked target id, or null if cleared / missed.
 */
export function pickTargetFromPointer(
  e: PointerEvent,
  camera: THREE.Camera,
  scene: THREE.Scene,
  canvas: HTMLCanvasElement,
): number | null {
  const rect = canvas.getBoundingClientRect();
  mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(mouse, camera);

  const pickables: THREE.Object3D[] = [];
  scene.traverse((o) => {
    if (o.userData?.selectable === "hostile" || typeof o.userData?.targetId === "number") {
      pickables.push(o);
    }
  });

  const hits = raycaster.intersectObjects(pickables, true);
  const hostile = hits.find((h) => targetIdFromObject(h.object) != null);
  const id = hostile ? targetIdFromObject(hostile.object) : null;
  pickSoftLockTarget(id);
  return id;
}