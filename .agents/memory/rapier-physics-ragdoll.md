---
name: Rapier physics + ragdoll in character-viewer
description: Non-obvious setup + design constraints for the @react-three/rapier ragdoll death system.
---

# @react-three/rapier in this pnpm monorepo

- Installing `@react-three/rapier` alone is NOT enough. Vite/esbuild dep
  optimization fails with `Could not resolve "@dimforge/rapier3d-compat"`
  because that WASM module is a transitive dep nested under rapier's own
  `node_modules` and pnpm isolation hides it from the artifact.
  **Fix:** add `@dimforge/rapier3d-compat` as a DIRECT dependency of the
  artifact, pinned to the SAME version rapier resolves (check the pnpm store).
  **Why:** the artifact's bundler resolves bare specifiers only against its own
  visible deps; a hoisted-but-nested transitive isn't reliably visible.

# Ragdoll design (src/utils/ragdoll.ts + Scene.tsx)

- Build the ragdoll from LIVE world-space bone transforms at death time, never
  hard-coded per-race rig data — one code path works for all 6 races at their
  individual auto-fit scale. Segment lengths = distance(boneWorld, childWorld).
- 11 capsule bodies (Pelvis/Spine/Neck + L/R UpperArm/Forearm/Thigh/Calf) joined
  by spherical joints (child anchor = origin; parent anchor = jointWorld in
  parent-body-local). Capsule local +Y aligned to bone->child dir.
- No-self-collision: ragdoll = interactionGroups(0,[1]); ground =
  interactionGroups(1,[0]). Without this, overlapping limb capsules explode on
  spawn. **Why:** Rapier needs BOTH colliders to accept each other; putting the
  ragdoll in one group that filters only the ground group disables limb-vs-limb.
- Writeback each physics step (useAfterPhysicsStep): world->local per bone,
  parents-before-children, using the SAME math as Scene.tsx applyLookToBone
  (localQuat = inv(parentWorldQuat)*bodyWorldQuat; localPos via inv parent
  matrixWorld). SEGMENTS array is ordered parents-first so it doubles as the
  writeback order.
- Mixer handoff: top-of-useFrame `if (isRagdoll) return;` so the clip +
  mirror/arm-space/head-look never fight physics. On revive, the build effect's
  cleanup disposes bodies, restores the snapshotted rest pose, and replays the
  clip. Store resets isRagdoll on race change + on picking a new animation.
- `<Physics paused={!isRagdoll}>` so the sim only runs while dead.
- Spherical joints have no cone/angular limits in rapier3d-compat 0.19.2 → the
  ragdoll is floppy (no joint stiffness). Acceptable; a stiffer ragdoll would
  need generic joints with axis limits.
