import * as THREE from "three";
import { pickSoftLockTarget } from "./worldStore";

const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();

/** Near/far for pointer picks — avoid skybox / floor ghosts. */
const PICK_NEAR = 0.15;
const PICK_FAR = 120;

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
 *
 * Best practices:
 *  - NDC from canvas rect (not full window) for accurate sub-viewport picks
 *  - near/far clamped so floor/sky don't steal first hit
 *  - first hostile along the ray (sorted by Three) wins
 */
export function pickTargetFromPointer(
  e: PointerEvent,
  camera: THREE.Camera,
  scene: THREE.Scene,
  canvas: HTMLCanvasElement,
): number | null {
  const rect = canvas.getBoundingClientRect();
  if (rect.width < 1 || rect.height < 1) return null;
  mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(mouse, camera);
  raycaster.near = PICK_NEAR;
  raycaster.far = PICK_FAR;

  const pickables: THREE.Object3D[] = [];
  scene.traverse((o) => {
    if (o.userData?.selectable === "hostile" || typeof o.userData?.targetId === "number") {
      pickables.push(o);
    }
  });
  if (pickables.length === 0) {
    pickSoftLockTarget(null);
    return null;
  }

  const hits = raycaster.intersectObjects(pickables, true);
  const hostile = hits.find((h) => targetIdFromObject(h.object) != null);
  const id = hostile ? targetIdFromObject(hostile.object) : null;
  pickSoftLockTarget(id);
  return id;
}