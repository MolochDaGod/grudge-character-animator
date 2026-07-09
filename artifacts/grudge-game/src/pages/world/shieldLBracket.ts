// ── Shield L-bracket connector ────────────────────────────────────────────────
//
// Invisible L-shaped grip between Bip001_L_Hand (off-hand) and shield meshes.
// After the animation mixer poses the skeleton each frame, the bracket rotates
// so the shield face is held toward the combat target (soft-lock / facing)
// while still following the animated hand bone.
//
// Hierarchy (all invisible except the shield meshes themselves):
//
//   Bip001_L_Hand
//     └─ ShieldLBracket          (yaw/pitch aim toward target)
//          └─ ShieldGrip         (small palm offset — first arm of the L)
//               └─ ShieldFace    (out from grip — second arm of the L)
//                    └─ shield meshes (reparented with world transform preserved)
//
// Cosmetic only — never touches Rapier or combat hit volumes.

import * as THREE from "three";

/** Tunable L-bracket offsets (meters, hand-local-ish after attach). */
export const SHIELD_BRACKET = {
  /** Palm / grip offset from hand bone origin. */
  grip: { x: 0.03, y: 0.05, z: 0.04 },
  /** L-arm: push shield face out from the grip so the boss sits in front of the forearm. */
  face: { x: 0.1, y: 0.02, z: 0.02 },
  /**
   * Extra local rotation on the face plate so a typical race-pack shield
   * (+Z or +Y face) aims along the bracket aim axis. Tuned for Bip001 packs.
   */
  faceEuler: { x: 0, y: Math.PI / 2, z: 0 },
  /** Max aim pitch (rad) so shields don't tip skyward/down when target is far. */
  maxPitch: 0.55,
  /** How strongly aim follows the target vs pure hand-forward (0..1). */
  aimStrength: 0.92,
  /** Smooth aim (1/s). */
  aimRate: 14,
} as const;

export type ShieldAim = {
  /** World-space point the shield face should cover (enemy chest, aim point). */
  target: THREE.Vector3 | null;
  /** Fallback facing yaw when no target (camera / body forward). */
  faceYaw: number;
};

function isShieldMesh(n: THREE.Object3D): boolean {
  if (!(n instanceof THREE.Mesh || n instanceof THREE.SkinnedMesh)) return false;
  if (!n.visible || !n.name) return false;
  return /shield/i.test(n.name);
}

function findLeftHand(root: THREE.Object3D): THREE.Object3D | null {
  let hit: THREE.Object3D | null = null;
  root.traverse((n) => {
    if (hit) return;
    if (!(n as THREE.Bone).isBone && n.type !== "Bone") {
      // still allow Object3D named like a hand
    }
    if (
      n.name === "Bip001_L_Hand" ||
      n.name === "mixamorigLeftHand" ||
      n.name === "LeftHand" ||
      /Bip001.*L.*Hand/i.test(n.name)
    ) {
      hit = n;
    }
  });
  if (hit) return hit;
  // Case-insensitive fallback
  root.traverse((n) => {
    if (hit) return;
    const k = n.name.toLowerCase().replace(/[\s_]/g, "");
    if (k === "bip001lhand" || k === "lefthand" || k === "mixamoriglefthand") hit = n;
  });
  return hit;
}

export class ShieldLBracket {
  private root: THREE.Object3D | null = null;
  private hand: THREE.Object3D | null = null;
  private bracket: THREE.Group | null = null;
  private grip: THREE.Group | null = null;
  private face: THREE.Group | null = null;
  private shields: THREE.Object3D[] = [];
  private bound = false;
  private aimQ = new THREE.Quaternion();
  private _handW = new THREE.Vector3();
  private _aim = new THREE.Vector3();
  private _fwd = new THREE.Vector3();
  private _up = new THREE.Vector3(0, 1, 0);
  private _z = new THREE.Vector3(0, 0, 1);
  private _q = new THREE.Quaternion();
  private _parentQ = new THREE.Quaternion();
  private _desired = new THREE.Quaternion();

  /** True when a left hand + at least one shield mesh were bound. */
  get valid(): boolean {
    return this.bound && this.shields.length > 0 && this.hand !== null;
  }

  get shieldCount(): number {
    return this.shields.length;
  }

  /**
   * Find shield meshes, build the invisible L-bracket under the off-hand bone,
   * and reparent shields onto the face plate (world transform preserved).
   */
  bind(root: THREE.Object3D): boolean {
    this.dispose();
    this.root = root;
    const hand = findLeftHand(root);
    if (!hand) return false;
    this.hand = hand;

    const found: THREE.Object3D[] = [];
    root.traverse((n) => {
      if (isShieldMesh(n)) found.push(n);
    });
    if (found.length === 0) return false;

    const bracket = new THREE.Group();
    bracket.name = "ShieldLBracket";
    bracket.visible = true; // children meshes stay visible; bracket itself has no geometry

    const grip = new THREE.Group();
    grip.name = "ShieldGrip";
    grip.position.set(SHIELD_BRACKET.grip.x, SHIELD_BRACKET.grip.y, SHIELD_BRACKET.grip.z);

    const face = new THREE.Group();
    face.name = "ShieldFace";
    face.position.set(SHIELD_BRACKET.face.x, SHIELD_BRACKET.face.y, SHIELD_BRACKET.face.z);
    face.rotation.set(
      SHIELD_BRACKET.faceEuler.x,
      SHIELD_BRACKET.faceEuler.y,
      SHIELD_BRACKET.faceEuler.z,
    );

    hand.add(bracket);
    bracket.add(grip);
    grip.add(face);

    // Preserve world pose when reparenting onto the face plate.
    for (const s of found) {
      face.attach(s);
      this.shields.push(s);
    }

    this.bracket = bracket;
    this.grip = grip;
    this.face = face;
    this.bound = true;
    this.aimQ.identity();
    return true;
  }

  /**
   * After the mixer poses the skeleton: aim the bracket so the shield face
   * covers the target (or body forward). Hand bone motion still drives position.
   */
  apply(aim: ShieldAim, dt: number): void {
    if (!this.valid || !this.bracket || !this.hand) return;

    this.hand.updateWorldMatrix(true, false);
    this.hand.getWorldPosition(this._handW);

    // Aim direction: target chest, else body/camera forward on XZ.
    if (aim.target) {
      this._aim.copy(aim.target).sub(this._handW);
    } else {
      this._aim.set(Math.sin(aim.faceYaw), 0, Math.cos(aim.faceYaw));
    }
    // Soften extreme pitch so the shield stays "held" not aimed at feet/sky.
    const flat = Math.hypot(this._aim.x, this._aim.z) || 1e-6;
    const pitch = Math.atan2(this._aim.y, flat);
    const clampedPitch = THREE.MathUtils.clamp(pitch, -SHIELD_BRACKET.maxPitch, SHIELD_BRACKET.maxPitch);
    this._fwd.set(this._aim.x, 0, this._aim.z).normalize();
    if (this._fwd.lengthSq() < 1e-6) this._fwd.set(0, 0, 1);
    this._aim
      .copy(this._fwd)
      .multiplyScalar(Math.cos(clampedPitch))
      .addScaledVector(this._up, Math.sin(clampedPitch))
      .normalize();

    // World rotation: +Z of the bracket looks along aim (face plate then aims that way).
    if (this._aim.distanceToSquared(this._z) > 1e-8) {
      this._desired.setFromUnitVectors(this._z, this._aim);
    } else {
      this._desired.identity();
    }

    // Blend toward pure hand orientation so animation still reads on the grip.
    this.hand.getWorldQuaternion(this._parentQ);
    this._desired.slerp(this._parentQ, 1 - SHIELD_BRACKET.aimStrength);

    // Smooth
    const k = 1 - Math.exp(-SHIELD_BRACKET.aimRate * Math.max(0, dt));
    this.aimQ.slerp(this._desired, k);

    // World aim → hand-local for the bracket
    this.hand.getWorldQuaternion(this._q);
    this._q.invert();
    this.bracket.quaternion.copy(this._q.multiply(this.aimQ));
  }

  /** Detach shields back under the character root and remove the bracket. */
  dispose(): void {
    if (this.root && this.shields.length > 0) {
      for (const s of this.shields) {
        try {
          // Return to character root, keep world pose.
          this.root.attach(s);
        } catch {
          /* already detached */
        }
      }
    }
    if (this.bracket?.parent) this.bracket.parent.remove(this.bracket);
    this.bracket = null;
    this.grip = null;
    this.face = null;
    this.hand = null;
    this.root = null;
    this.shields = [];
    this.bound = false;
  }
}
