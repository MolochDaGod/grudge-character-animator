// ─────────────────────────────────────────────────────────────────────────────
// Ragdoll death system
//
// Builds a physics-driven ragdoll that mirrors the character's REAL Bip001 bone
// hierarchy and proportions, so every race collapses believably at its own scale.
//
// How it works:
//   • On death we create one dynamic Rapier rigid body per major bone segment
//     (pelvis, spine, neck/head, both upper/lower arms, both thighs/calves). Each
//     body is spawned at the bone's live WORLD transform, with a capsule collider
//     spanning bone→child sized from the MEASURED world-space segment length (not
//     a hard-coded per-race rig — works for all 6 races at their auto-fit scale).
//   • Bodies are linked by spherical joints anchored at the shared joint (elbow,
//     knee, shoulder, hip, neck), so the chain stays connected as it falls.
//   • A no-self-collision group keeps overlapping limb capsules from exploding on
//     spawn while still colliding with the ground.
//   • Each physics step we write every body's world transform back onto its bone
//     (world→local, parents-before-children), so the skinned mesh follows physics.
//
// Bone roles/parents come from the foundation skeleton dictionary (src/types/
// skeleton.ts); bone instances + lengths are read live from the loaded model.
// ─────────────────────────────────────────────────────────────────────────────

import * as THREE from "three";
import type { RapierContext } from "@react-three/rapier";
import { interactionGroups } from "@react-three/rapier";

// Derive Rapier types from the context so we never import the WASM module at
// runtime from this file (avoids any chance of a second Rapier instance).
type RapierModule = RapierContext["rapier"];
type RapierWorld = RapierContext["world"];
type RBody = ReturnType<RapierWorld["createRigidBody"]>;
type RJoint = ReturnType<RapierWorld["createImpulseJoint"]>;

// Collision groups: ragdoll members live in group 0 and only collide with the
// ground (group 1) — never each other. The ground is in group 1 and collides
// with the ragdoll (group 0).
const RAGDOLL_GROUPS = interactionGroups(0, [1]);
const GROUND_GROUPS = interactionGroups(1, [0]);

interface RagdollSegment {
  /** Simulated bone — the body is anchored at this bone's world origin. */
  bone: string;
  /** Child bone whose world position defines the capsule's far end + length. */
  child: string;
  /** Body to spherical-joint to (joint placed at `bone`'s world origin); null = root. */
  parentBody: string | null;
  /** Capsule radius = segmentLength * radiusScale (clamped). */
  radiusScale: number;
  /** Capsule length multiplier (head/neck gets a stubbier, rounder blob). */
  lengthScale?: number;
  /** Relative density (head/neck lighter so the neck doesn't whip). */
  density?: number;
  /** Elbow/knee: use a 1-DOF revolute (hinge) joint with fold limits instead of spherical. */
  hinge?: boolean;
}

// Bip001 names as emitted by FBXLoader (spaces → underscores). Ordered
// parents-before-children so the same array drives the per-frame writeback.
const SEGMENTS: RagdollSegment[] = [
  { bone: "Bip001_Pelvis",     child: "Bip001_Spine",     parentBody: null,                radiusScale: 0.55, density: 1.2 },
  { bone: "Bip001_Spine",      child: "Bip001_Neck",      parentBody: "Bip001_Pelvis",     radiusScale: 0.45, density: 1.1 },
  { bone: "Bip001_Neck",       child: "Bip001_Head",      parentBody: "Bip001_Spine",      radiusScale: 0.6, lengthScale: 1.5, density: 0.6 },
  { bone: "Bip001_L_UpperArm", child: "Bip001_L_Forearm", parentBody: "Bip001_Spine",      radiusScale: 0.3, density: 0.9 },
  { bone: "Bip001_L_Forearm",  child: "Bip001_L_Hand",    parentBody: "Bip001_L_UpperArm", radiusScale: 0.26, density: 0.8, hinge: true },
  { bone: "Bip001_R_UpperArm", child: "Bip001_R_Forearm", parentBody: "Bip001_Spine",      radiusScale: 0.3, density: 0.9 },
  { bone: "Bip001_R_Forearm",  child: "Bip001_R_Hand",    parentBody: "Bip001_R_UpperArm", radiusScale: 0.26, density: 0.8, hinge: true },
  { bone: "Bip001_L_Thigh",    child: "Bip001_L_Calf",    parentBody: "Bip001_Pelvis",     radiusScale: 0.32, density: 1.0 },
  { bone: "Bip001_L_Calf",     child: "Bip001_L_Foot",    parentBody: "Bip001_L_Thigh",    radiusScale: 0.28, density: 0.9, hinge: true },
  { bone: "Bip001_R_Thigh",    child: "Bip001_R_Calf",    parentBody: "Bip001_Pelvis",     radiusScale: 0.32, density: 1.0 },
  { bone: "Bip001_R_Calf",     child: "Bip001_R_Foot",    parentBody: "Bip001_R_Thigh",    radiusScale: 0.28, density: 0.9, hinge: true },
];

interface BoneSnapshot {
  pos: THREE.Vector3;
  quat: THREE.Quaternion;
}

export interface RagdollState {
  bodies: Map<string, RBody>;
  joints: RJoint[];
  groundBody: RBody | null;
  /** As-loaded local pos+quat for EVERY bone, captured at death, for restore. */
  snapshot: Map<string, BoneSnapshot>;
  /** Sim bones in parents-before-children order (writeback order). */
  order: string[];
  /** All bones by name in the live model. */
  bones: Map<string, THREE.Bone>;
}

// ── module-level scratch (single-threaded, reused each call) ──────────────────
const _wpBone = new THREE.Vector3();
const _wqBone = new THREE.Quaternion();
const _wsBone = new THREE.Vector3();
const _wpChild = new THREE.Vector3();
const _segDir = new THREE.Vector3();
const _localDir = new THREE.Vector3();
const _capQuat = new THREE.Quaternion();
const _yAxis = new THREE.Vector3(0, 1, 0);
const _pPos = new THREE.Vector3();
const _pQuatInv = new THREE.Quaternion();
const _anchorParent = new THREE.Vector3();
// hinge (elbow/knee) scratch
const _hingeParentWorld = new THREE.Vector3();
const _segDirH = new THREE.Vector3();
const _parentDirH = new THREE.Vector3();
const _hingeAxis = new THREE.Vector3();
const _hingeLocal = new THREE.Vector3();

// Fold range for hinge joints (radians). A small negative allows a touch of
// hyperextension; the positive bound caps the fold at ~150°. Tunable — flip the
// signs if a joint visibly bends the wrong way once verified in-browser.
const HINGE_LIMIT_MIN = -0.35;
const HINGE_LIMIT_MAX = 2.6;

// writeback scratch
const _bodyPos = new THREE.Vector3();
const _bodyQuat = new THREE.Quaternion();
const _parentWorldQuatInv = new THREE.Quaternion();
const _parentWorldInv = new THREE.Matrix4();

function collectBones(modelObj: THREE.Object3D): Map<string, THREE.Bone> {
  const bones = new Map<string, THREE.Bone>();
  modelObj.traverse((n) => {
    if (n instanceof THREE.Bone) bones.set(n.name, n);
  });
  return bones;
}

/**
 * Build the physics ragdoll from the model's current pose. Returns null if the
 * skeleton has no recognisable Bip001 bones.
 */
export function buildRagdoll(
  rapier: RapierModule,
  world: RapierWorld,
  modelObj: THREE.Object3D,
): RagdollState | null {
  modelObj.updateMatrixWorld(true);
  const bones = collectBones(modelObj);
  if (bones.size === 0) return null;

  const bodies = new Map<string, RBody>();
  const joints: RJoint[] = [];

  // ── Ground plane at y=0 (top surface) ──────────────────────────────────────
  const groundDesc = rapier.RigidBodyDesc.fixed();
  groundDesc.setTranslation(0, -0.5, 0);
  const groundBody = world.createRigidBody(groundDesc);
  const groundCol = rapier.ColliderDesc.cuboid(50, 0.5, 50);
  groundCol.setFriction(1.0);
  groundCol.setRestitution(0.0);
  groundCol.setCollisionGroups(GROUND_GROUPS);
  world.createCollider(groundCol, groundBody);

  // ── Pass 1: a dynamic body + capsule per segment ───────────────────────────
  for (const seg of SEGMENTS) {
    const bone = bones.get(seg.bone);
    const child = bones.get(seg.child);
    if (!bone || !child) continue;

    bone.matrixWorld.decompose(_wpBone, _wqBone, _wsBone);
    child.getWorldPosition(_wpChild);

    _segDir.copy(_wpChild).sub(_wpBone);
    let length = _segDir.length();
    if (!(length > 1e-5)) length = 0.05; // degenerate fallback
    length *= seg.lengthScale ?? 1;

    const radius = THREE.MathUtils.clamp(length * seg.radiusScale, 0.01, length * 0.5);
    const halfHeight = Math.max(length / 2 - radius, 0.001);

    const bodyDesc = rapier.RigidBodyDesc.dynamic();
    bodyDesc.setTranslation(_wpBone.x, _wpBone.y, _wpBone.z);
    bodyDesc.setRotation({ x: _wqBone.x, y: _wqBone.y, z: _wqBone.z, w: _wqBone.w });
    bodyDesc.setLinearDamping(0.15);
    bodyDesc.setAngularDamping(0.6);
    const body = world.createRigidBody(bodyDesc);

    // Capsule (default axis = Y) aligned to the segment direction in body-local
    // space, centred at half-length along that direction from the bone origin.
    _localDir.copy(_segDir).normalize();
    _capQuat.copy(_wqBone).invert();
    _localDir.applyQuaternion(_capQuat); // segment dir in body-local frame
    _capQuat.setFromUnitVectors(_yAxis, _localDir);

    const colDesc = rapier.ColliderDesc.capsule(halfHeight, radius);
    colDesc.setTranslation(
      _localDir.x * (length / 2),
      _localDir.y * (length / 2),
      _localDir.z * (length / 2),
    );
    colDesc.setRotation({ x: _capQuat.x, y: _capQuat.y, z: _capQuat.z, w: _capQuat.w });
    colDesc.setDensity(seg.density ?? 1.0);
    colDesc.setFriction(0.7);
    colDesc.setRestitution(0.0);
    colDesc.setCollisionGroups(RAGDOLL_GROUPS);
    world.createCollider(colDesc, body);

    bodies.set(seg.bone, body);
  }

  // ── Pass 2: joints (child→parent) at each shared anatomical joint ───────────
  // Elbows/knees get a 1-DOF revolute (hinge) so they can't flop sideways;
  // everything else stays a free spherical joint.
  for (const seg of SEGMENTS) {
    if (!seg.parentBody) continue;
    const body = bodies.get(seg.bone);
    const parent = bodies.get(seg.parentBody);
    const bone = bones.get(seg.bone);
    if (!body || !parent || !bone) continue;

    // Joint sits at the child bone's world origin (= shared anatomical joint).
    bone.getWorldPosition(_wpBone);

    const pt = parent.translation();
    const pr = parent.rotation();
    _pPos.set(pt.x, pt.y, pt.z);
    _pQuatInv.set(pr.x, pr.y, pr.z, pr.w).invert();
    // Anchor on the parent body = joint position in the parent body's local frame.
    _anchorParent.copy(_wpBone).sub(_pPos).applyQuaternion(_pQuatInv);
    const a1 = { x: _anchorParent.x, y: _anchorParent.y, z: _anchorParent.z };
    const a2 = { x: 0, y: 0, z: 0 }; // child body origin already sits at the joint

    if (seg.hinge) {
      // Hinge axis = perpendicular to the limb plane: parent-segment dir × this
      // segment dir. At a near-straight rest pose that cross is degenerate, so
      // fall back to a perpendicular of the limb direction.
      const childBone = bones.get(seg.child);
      const parentBone = bones.get(seg.parentBody);
      childBone?.getWorldPosition(_wpChild);
      parentBone?.getWorldPosition(_hingeParentWorld);
      _segDirH.copy(_wpChild).sub(_wpBone);
      _parentDirH.copy(_wpBone).sub(_hingeParentWorld);
      _hingeAxis.copy(_parentDirH).cross(_segDirH);
      if (_hingeAxis.lengthSq() < 1e-8) {
        _hingeAxis.copy(_segDirH).cross(_yAxis);
        if (_hingeAxis.lengthSq() < 1e-8) _hingeAxis.set(1, 0, 0);
      }
      _hingeAxis.normalize();
      // Express the world hinge axis in the parent body's local frame. Rapier's
      // revolute uses one axis for both bodies — fine here since parent/child are
      // ~collinear at rest.
      _hingeLocal.copy(_hingeAxis).applyQuaternion(_pQuatInv).normalize();

      const jd = rapier.JointData.revolute(a1, a2, {
        x: _hingeLocal.x,
        y: _hingeLocal.y,
        z: _hingeLocal.z,
      });
      const joint = world.createImpulseJoint(jd, parent, body, true);
      (joint as unknown as { setLimits?: (min: number, max: number) => void })
        .setLimits?.(HINGE_LIMIT_MIN, HINGE_LIMIT_MAX);
      joints.push(joint);
    } else {
      const jd = rapier.JointData.spherical(a1, a2);
      joints.push(world.createImpulseJoint(jd, parent, body, true));
    }
  }

  // ── Snapshot every bone's local transform for a clean restore on reset ──────
  const snapshot = new Map<string, BoneSnapshot>();
  bones.forEach((b, name) => {
    snapshot.set(name, { pos: b.position.clone(), quat: b.quaternion.clone() });
  });

  const order = SEGMENTS.map((s) => s.bone).filter((n) => bodies.has(n));

  return { bodies, joints, groundBody, snapshot, order, bones };
}

/**
 * Write each rigid body's world transform back onto its bone (world→local),
 * processing parents-before-children. Call once per physics step while dead.
 */
export function applyRagdollToBones(state: RagdollState): void {
  for (const name of state.order) {
    const body = state.bodies.get(name);
    const bone = state.bones.get(name);
    if (!body || !bone) continue;
    const parent = bone.parent;
    if (!parent) continue;

    const t = body.translation();
    const r = body.rotation();
    // Defensive: skip a body whose transform went non-finite (corrupt physics
    // state) rather than poisoning the bone with NaN.
    if (
      !Number.isFinite(t.x) || !Number.isFinite(t.y) || !Number.isFinite(t.z) ||
      !Number.isFinite(r.x) || !Number.isFinite(r.y) || !Number.isFinite(r.z) || !Number.isFinite(r.w)
    ) {
      continue;
    }
    _bodyPos.set(t.x, t.y, t.z);
    _bodyQuat.set(r.x, r.y, r.z, r.w);

    // Ensure the parent's world matrix reflects any ancestor bones we already
    // updated this pass (parents-before-children guarantees they're current).
    parent.updateWorldMatrix(true, false);
    parent.getWorldQuaternion(_parentWorldQuatInv);
    _parentWorldQuatInv.invert();
    _parentWorldInv.copy(parent.matrixWorld).invert();

    // local = parentWorld⁻¹ · bodyWorld (rotation via quats, position via matrix)
    bone.quaternion.copy(_parentWorldQuatInv).multiply(_bodyQuat);
    bone.position.copy(_bodyPos).applyMatrix4(_parentWorldInv);
    bone.updateMatrix();
  }
}

/** Remove all bodies, joints and the ground from the physics world. */
export function disposeRagdoll(world: RapierWorld, state: RagdollState): void {
  for (const j of state.joints) {
    try {
      world.removeImpulseJoint(j, true);
    } catch {
      /* already gone */
    }
  }
  for (const b of state.bodies.values()) {
    try {
      world.removeRigidBody(b); // also removes the body's colliders
    } catch {
      /* already gone */
    }
  }
  if (state.groundBody) {
    try {
      world.removeRigidBody(state.groundBody);
    } catch {
      /* already gone */
    }
  }
  state.bodies.clear();
  state.joints.length = 0;
}

/** Restore every bone's pre-death local transform (rest pose handoff back). */
export function restorePose(state: RagdollState): void {
  state.bones.forEach((bone, name) => {
    const snap = state.snapshot.get(name);
    if (snap) {
      bone.position.copy(snap.pos);
      bone.quaternion.copy(snap.quat);
      bone.updateMatrix();
    }
  });
}
