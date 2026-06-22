import * as THREE from "three";
import type { CollisionWorld } from "./course/collision";

// Shared per-frame scene singletons (read by the camera, written by the rig).
// One source of truth so the follow-camera tracks the exact player transform
// without prop drilling through the R3F tree.
export const playerPos = new THREE.Vector3(0, 0, 0);
export const playerRef = {
  yaw: 0,
  /** Approx eye/aim height in world units for the camera look-at target. */
  headHeight: 1.55,
  grounded: true,
};

// Live collision world for the loaded obstacle course, or null when the course is
// disabled / not yet loaded (the controller then falls back to the flat base
// plane). Set by Course.tsx, read per-frame by HeavyRig.
export const courseRefs: { collision: CollisionWorld | null } = {
  collision: null,
};
