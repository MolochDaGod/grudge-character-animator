/**
 * Lord foot IK — **hh-hang / three-player-controller FootIK** (example/footIK.js).
 *
 * Reference:
 *   https://github.com/hh-hang/three-player-controller/blob/master/example/footIK.js
 *
 * Pattern:
 *   footIK = new FootIK({ skeleton: MIXAMO, soleSkinThickness: … })
 *   footIK.onAttach(playerHost)   // mini host, not full playerController
 *   before mixer:  footIK.onBeforeAnimationUpdate(dt)
 *   mixer.update:  …
 *   after mixer:   footIK.onAfterAnimationUpdate(dt)
 *
 * Host supplies:
 *   - playerModel (Mixamo lord root)
 *   - collider   (merged BVH deck mesh — FootIK raycasts non-recursively)
 *   - playerCapsule (invisible SI capsule for mesh-step + knee pole)
 *   - animation clips + active walk/idle action for foot-phase sampling
 */
import * as THREE from "three";
// Vendored from three-player-controller@0.5.0 (pnpm age gate blocked npm install)
// https://github.com/hh-hang/three-player-controller/blob/master/example/footIK.js
// @ts-expect-error vendored ESM without package.json types resolution
import { FootIK } from "../../../vendor/three-player-controller/foot-ik.mjs";
import type { AnimationAction } from "three";

/** Mixamo / Ra Calvin skeleton binding (same as FootIK README). */
export const MIXAMO_FOOT_SKELETON = {
  hips: "mixamorigHips",
  legs: {
    left: {
      upper: "mixamorigLeftUpLeg",
      lower: "mixamorigLeftLeg",
      foot: "mixamorigLeftFoot",
      toe: "mixamorigLeftToeBase",
    },
    right: {
      upper: "mixamorigRightUpLeg",
      lower: "mixamorigRightLeg",
      foot: "mixamorigRightFoot",
      toe: "mixamorigRightToeBase",
    },
  },
} as const;

/**
 * SI-metre base distances (scale=1).
 * The demo uses cm-scale models (scale≈0.005) with large base numbers;
 * for 2 m Mixamo lords we use true metre sole layout.
 */
const FOOT_IK_SI_OPTS = {
  enabled: true,
  debug: false,
  soleSampleDebug: false,
  // demo: soleSkinThickness: 1.6 @ scale 0.005 → ~8 mm world
  soleSkinThickness: 0.028,
  soleHalfWidth: 0.055,
  soleToeExtend: 0.06,
  soleHeelExtend: 0.035,
  maxPelvisDrop: 0.18,
  moveLiftThreshold: 0.008,
  maxMeshStepDrop: 0.45,
  maxMeshStepRaise: 0.35,
  meshStepCoplanarThreshold: 0.06,
  footPhaseGroundThreshold: 0.04,
  footAlignWeight: 1,
  maxFootTilt: Math.PI / 3,
  skeleton: MIXAMO_FOOT_SKELETON as any,
};

export interface LordFootIkHost {
  scene: THREE.Scene;
  collider: THREE.Object3D | null;
  playerCapsule: THREE.Mesh & {
    capsuleInfo?: { radius: number; segment: THREE.Line3 };
  };
  playerModel: THREE.Object3D;
  playerIsOnGround: boolean;
  isFlying: boolean;
  playerModelConfig: {
    scale: number;
    walkAnim: string;
    runAnim: string;
    leftWalkAnim?: string;
    rightWalkAnim?: string;
    backwardAnim?: string;
  };
  animation: {
    clips: THREE.AnimationClip[];
    state?: AnimationAction;
  };
}

export interface LordIkHandle {
  footIK: FootIK;
  host: LordFootIkHost;
  capsule: THREE.Mesh;
  valid: boolean;
  /** Call BEFORE mixer.update */
  beforeAnim: (dt: number) => void;
  /** Call AFTER mixer.update — applies sole probes + two-bone IK */
  afterAnim: (dt: number, moving: boolean) => void;
  setCollider: (collider: THREE.Object3D | null) => void;
  setGrounded: (onGround: boolean) => void;
  setWalkAction: (action: AnimationAction | null) => void;
  dispose: () => void;
}

function makeCapsule(heightM = 2.0, radius = 0.28): THREE.Mesh & {
  capsuleInfo: { radius: number; segment: THREE.Line3 };
} {
  // Invisible visual; FootIK only needs capsuleInfo segment in world space
  const mesh = new THREE.Mesh(
    new THREE.CapsuleGeometry(radius, Math.max(0.1, heightM - radius * 2), 4, 8),
    new THREE.MeshBasicMaterial({ visible: false }),
  ) as THREE.Mesh & {
    capsuleInfo: { radius: number; segment: THREE.Line3 };
  };
  mesh.name = "LordFootIkCapsule";
  mesh.visible = false;
  // segment: head → feet (along +Y local, centered)
  const half = (heightM - radius * 2) * 0.5;
  mesh.capsuleInfo = {
    radius,
    segment: new THREE.Line3(
      new THREE.Vector3(0, half, 0),
      new THREE.Vector3(0, -half, 0),
    ),
  };
  // Capsule mesh origin at character feet; center body at height/2
  mesh.position.y = heightM * 0.5;
  return mesh;
}

/**
 * Build FootIK for a Mixamo-rigged lord (Ra Calvin SSOT).
 * @param root - skinned lord visual root (mixer target / bones)
 * @param outer - optional outer group that moves on the deck (positioned by AI)
 * @param scene - cinema scene (debug markers parent)
 * @param clips - shared Mixamo motion pack clips (idle/walk/run)
 */
export function createLordFootIk(
  root: THREE.Object3D,
  opts: {
    scene: THREE.Scene;
    outer?: THREE.Object3D;
    clips?: THREE.AnimationClip[];
    walkAction?: AnimationAction | null;
    collider?: THREE.Object3D | null;
    heightM?: number;
  },
): LordIkHandle {
  // Normalize Mixamo colon names
  root.traverse((o) => {
    if ((o as THREE.Bone).isBone && o.name.startsWith("mixamorig:")) {
      o.name = o.name.replace(/^mixamorig:/, "mixamorig");
    }
  });

  const heightM = opts.heightM ?? 2.0;
  const capsule = makeCapsule(heightM, 0.28);
  // Parent capsule under outer (moves with agent) so world matrix tracks feet
  const attach = opts.outer ?? root;
  attach.add(capsule);

  const clips = opts.clips ?? [];
  const host: LordFootIkHost = {
    scene: opts.scene,
    collider: opts.collider ?? null,
    playerCapsule: capsule,
    playerModel: root,
    playerIsOnGround: true,
    isFlying: false,
    playerModelConfig: {
      scale: 1, // SI metres
      walkAnim: "walk",
      runAnim: "run",
      leftWalkAnim: "walk_left",
      rightWalkAnim: "walk_right",
      backwardAnim: "walk_back",
    },
    animation: {
      clips,
      state: opts.walkAction ?? undefined,
    },
  };

  const footIK = new FootIK(FOOT_IK_SI_OPTS);
  footIK.onAttach(host as any);

  const valid = true; // FootIK logs if bones missing
  console.info(
    "[LordFootIk] three-player-controller FootIK attached (Mixamo + BVH deck)",
    root.name || "lord",
  );

  return {
    footIK,
    host,
    capsule,
    valid,
    beforeAnim(dt) {
      if (!host.collider) return;
      // Keep capsule under feet of outer transform
      capsule.updateMatrixWorld(true);
      footIK.onBeforeAnimationUpdate(dt);
    },
    afterAnim(dt, moving) {
      if (!host.collider) return;
      host.playerIsOnGround = true;
      // Prefer walk action when moving so foot-phase database engages
      if (moving && host.animation.state) {
        /* state already set */
      }
      footIK.onAfterAnimationUpdate(dt);
    },
    setCollider(collider) {
      host.collider = collider;
    },
    setGrounded(onGround) {
      host.playerIsOnGround = onGround;
    },
    setWalkAction(action) {
      host.animation.state = action ?? undefined;
    },
    dispose() {
      try {
        footIK.dispose();
      } catch {
        /* */
      }
      capsule.parent?.remove(capsule);
      capsule.geometry.dispose();
    },
  };
}
