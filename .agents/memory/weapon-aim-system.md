---
name: Weapon hit-point / blade-orientation aim system
description: How the per-frame weapon-aim solver works in character-viewer (Scene.tsx), and the two correctness traps it must avoid.
---

# Weapon aim solver (character-viewer Scene.tsx)

During attacks, the equipped PRIMARY weapon rotates so its damage part aims at an
invisible model-local target in front of the player. Config is fully user-tunable +
persisted (`cv:weaponAim`) with debug gizmos (WeaponAimDebug) — WebGL is unverifiable
in the sandbox, so angles are NEVER hardcoded (same rule as weapon-attach-stow.md).

## Two correctness traps (both fixed; do not regress)

1. **Aim the actual tip, not the abstract edge axis.** For weapons (blade/pierce/blunt)
   the solver must rotate about the clone's OWN origin and align the vector
   `(tipWorld − cloneOrigin)` to `(target − cloneOrigin)`. Using the edge axis as the
   "current direction" only works when the tip lies on that axis — curved/off-axis
   blades then mis-aim. Tip world pos = `entry.tip` applied to
   `parent.matrixWorld · compose(clone.position, gripQuat, clone.scale)`.
   **Shields are the exception**: they present a FACE, so they DO use the edge axis
   (plate normal), pivot about the hand, and flip the normal sign by `dot(normal,
   desiredDir) < 0` to show the nearer face (minimal turn).

2. **gripQuat (the rest pose slerped FROM) must be the clone's real initial
   quaternion**, captured as `clone.quaternion.copy()` AFTER the attach rotation is
   set — not rebuilt from the authored `rotOff` alone. Otherwise a weapon FBX with an
   inherent root rotation and no rotOff blends from the wrong rest pose on frame 1
   until the live-offset effect re-syncs. The live-offset effect also re-copies
   `clone.quaternion → entry.gripQuat` after applying slider offsets, so runtime tuning
   stays stable.

## Ordering & matrix freshness
- Aim pass runs AFTER mixer + procedural bone posing, BEFORE the bow update (bow reads
  same-frame posed bones). `parent.getWorldQuaternion()` forces an ancestor matrix
  update, so `parent.matrixWorld` is current for the tip transform — call it first.
- All scratch math uses reused `useRef` Vector3/Quaternion/Matrix4 — no per-frame allocs.

## Projectiles / arrow-from-back
- Nocked arrow spawns ONLY on the main (draw) hand and originates at the back/quiver
  anchor (`backBoneRef`: Quiver_container → spine fallback chain), lerping to the bow
  string by draw fraction. Flight dir = bow-centre → the SAME shared aim target the
  melee/shield solver uses, so melee and ranged converge on one point.

## Combat layer (hit detection + shield blocking) — CombatRig in Scene.tsx
- The hit VOLUME is the SAME shared aim target (model-local side/height/forward → world);
  it is reused, not a new authored point — so any race/weapon that already aims lands
  hits with ZERO per-weapon tuning. Config persisted under `cv:combat`, neutral default
  (`enabled:false`); live tally (`combatStats`) is in-memory only, not persisted.
- **Weapon hit** is detected INSIDE the existing aim pass (which already has the tip
  world pos `_aimTipWorld`): swept-segment `prevTip→curTip` vs sphere(center,hitRadius),
  edge-triggered by an `entry.tipInside` flag (one hit per entry into the volume).
  `entry.tipTracked/tipInside/prevTipWorld` MUST be reset on the non-attack skip branch
  (`w<=1e-4`) or a stale prevTip causes a phantom intersection across the gap.
- **Shield block**: dummy fires incoming bolts (auto interval + manual nonce
  `combatStrikeNonce`) toward a torso bone (Bip001_Spine2→Spine1→Spine→Pelvis); each
  bolt swept-tests the equipped shield's bounding sphere FIRST (Box3.setFromObject ×1.15,
  cached by clone.uuid — never re-traverse geometry per frame) → recordBlock, else torso
  sphere → recordTaken. Shield block-face is already presented by the aim pass.
- Module-level `segmentHitsSphere(a,b,c,r)` is the shared closest-point test (used by
  both weapon-tip and bolt). All CombatRig scratch is reused useRef; spark/bolt are fixed
  pools (no per-frame alloc except lazy pool-slot creation).
