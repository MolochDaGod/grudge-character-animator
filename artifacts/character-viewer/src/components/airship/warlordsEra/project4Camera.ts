/**
 * HARD SSOT — Three.js editor camera from the user's scene 4 / project (4).
 *
 * Source files (authoring space, pre-SI):
 *   D:\Games\Models\project (4).json  → camera "Camera"
 *   D:\Games\Models\PerspectiveCamera.json  → alternate export
 *   D:\Games\Models\scene (4).glb
 *
 * Do NOT invent orbit / skybox math. Map authoring → SI with the same
 * scale + Y ground offset applied to the env GLB, then LOCK the camera.
 */
import * as THREE from "three";

/** project (4).json → camera.object (column-major matrix translation + basis) */
export const PROJECT4_CAMERA = {
  name: "Camera",
  /** Authoring world position (Three Object3D.matrix translation) */
  position: new THREE.Vector3(
    42.17847687506128,
    74.92866333176634,
    -37.004850379729305,
  ),
  /**
   * Camera looks down local −Z. Authoring matrix third column is +Z axis.
   * lookDir = −Z = (−0.899, −0.320, −0.300) → look point near midship.
   */
  /**
   * Establish look from warlords_airship_project4_manifest.json camera.establish.look
   * (slightly above midship deck so heroes + pirates read).
   */
  lookAt: new THREE.Vector3(
    24.17847687506128,
    68.52866333176634,
    -43.004850379729305,
  ),
  /** Full matrix for exact quaternion if needed */
  matrix: [
    0.31622776601683794, 0, -0.9486832980505138, 0, -0.30321501541089724,
    0.947546923159053, -0.10107167180363241, 0, 0.8989219401201473,
    0.31961668982049707, 0.29964064670671575, 0, 42.17847687506128,
    74.92866333176634, -37.004850379729305, 1,
  ] as const,
  fov: 42,
  near: 0.35,
  far: 800,
  /** Midship path node — same look target family */
  midshipAuthoring: new THREE.Vector3(
    24.17847687506128,
    67.42866333176634,
    -42.01612759540012,
  ),
} as const;

/**
 * Alternate export (PerspectiveCamera.json) — only if project4 fails validation.
 * Prefer PROJECT4_CAMERA.
 */
export const PERSPECTIVE_CAMERA_JSON = {
  position: new THREE.Vector3(
    18.400379711113057,
    77.43167386438184,
    -15.961525794095802,
  ),
  fov: 50,
  near: 0.1,
  far: 2000,
  matrix: [
    1, 0, 0, 0, 0, 0.9621376118392094, -0.2725641500350749, 0, 0,
    0.2725641500350749, 0.9621376118392094, 0, 18.400379711113057,
    77.43167386438184, -15.961525794095802, 1,
  ] as const,
} as const;

/**
 * Map an authoring-space point through the same SI transform as the env root:
 *   world = (p * scale) + (0, yOffset, 0)
 * where yOffset = −deckMinY after scale (root.position.y).
 */
export function mapAuthoringPointToSi(
  p: THREE.Vector3,
  scale: number,
  yOffset: number,
): THREE.Vector3 {
  return new THREE.Vector3(p.x * scale, p.y * scale + yOffset, p.z * scale);
}

export interface SiLockedCamera {
  position: THREE.Vector3;
  lookAt: THREE.Vector3;
  fov: number;
  near: number;
  far: number;
  /** Exact world quaternion from authoring matrix (scaled rotation unchanged) */
  quaternion: THREE.Quaternion;
  scale: number;
  yOffset: number;
}

/**
 * Build the locked cinema camera from project (4) after SI fit of the ship.
 *
 * @param deckMidshipWorld — measured midship after SI (XZ on deck, Y ≈ deck top).
 *   When provided, re-anchors the authoring camera so hull-only GLBs still frame
 *   the ship even if export origin drifted from full scene (4).
 */
export function buildProject4SiCamera(
  scale: number,
  yOffset: number,
  deckMidshipWorld?: THREE.Vector3 | null,
): SiLockedCamera {
  const s = Number.isFinite(scale) && scale > 1e-8 ? scale : 1;
  const yo = Number.isFinite(yOffset) ? yOffset : 0;

  let position = mapAuthoringPointToSi(PROJECT4_CAMERA.position, s, yo);
  let lookAt = mapAuthoringPointToSi(PROJECT4_CAMERA.lookAt, s, yo);

  // Re-anchor: authoring midship → measured deck midship (XZ + vertical deck)
  if (deckMidshipWorld && Number.isFinite(deckMidshipWorld.x)) {
    const midMapped = mapAuthoringPointToSi(PROJECT4_CAMERA.midshipAuthoring, s, yo);
    // Keep relative camera offset; snap midship XZ to real deck, blend Y to deck top
    const delta = new THREE.Vector3(
      deckMidshipWorld.x - midMapped.x,
      deckMidshipWorld.y - midMapped.y,
      deckMidshipWorld.z - midMapped.z,
    );
    // If SI map already lands near deck (same export), delta is tiny — no-op
    if (delta.length() > 0.35) {
      position = position.add(delta);
      lookAt = lookAt.add(delta);
      console.info(
        `[project4Camera] re-anchored Δ=(${delta.x.toFixed(2)},${delta.y.toFixed(2)},${delta.z.toFixed(2)})`,
      );
    }
  }

  // Rotation is scale-invariant — rebuild from authoring matrix
  const mat = new THREE.Matrix4().fromArray(PROJECT4_CAMERA.matrix as unknown as number[]);
  const quat = new THREE.Quaternion();
  const posTmp = new THREE.Vector3();
  const sclTmp = new THREE.Vector3();
  mat.decompose(posTmp, quat, sclTmp);

  // Far plane: cover sky shell after SI
  const far = Math.max(PROJECT4_CAMERA.far * Math.max(s, 1), 400);

  return {
    position,
    lookAt,
    fov: PROJECT4_CAMERA.fov,
    near: Math.max(0.2, PROJECT4_CAMERA.near * Math.min(s, 1)),
    far,
    quaternion: quat,
    scale: s,
    yOffset: yo,
  };
}

/** Apply locked camera to a THREE.PerspectiveCamera (no orbit invent). */
export function applyLockedCamera(
  camera: THREE.PerspectiveCamera,
  locked: SiLockedCamera,
): void {
  camera.fov = locked.fov;
  camera.near = locked.near;
  camera.far = locked.far;
  camera.position.copy(locked.position);
  camera.quaternion.copy(locked.quaternion);
  camera.updateProjectionMatrix();
  // Prefer lookAt for stability if quat drift
  camera.lookAt(locked.lookAt);
}

/**
 * Fly-in start: further back / higher along the look→camera axis so the
 * airship + deck + pirates fill the frame as we ease into project-(4) pose.
 */
export function buildFlyInStart(locked: SiLockedCamera, pullBack = 1.85): {
  pos: THREE.Vector3;
  look: THREE.Vector3;
} {
  const dir = locked.position.clone().sub(locked.lookAt).normalize();
  const dist = locked.position.distanceTo(locked.lookAt);
  const pos = locked.lookAt
    .clone()
    .addScaledVector(dir, dist * pullBack)
    .add(new THREE.Vector3(0, dist * 0.22, 0));
  return { pos, look: locked.lookAt.clone() };
}
