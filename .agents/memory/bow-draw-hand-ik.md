---
name: Bow draw-hand IK (lab)
description: Two-bone arm IK pulling the draw hand onto the bowstring nock during a bow draw/attack, in the character-viewer lab BowRig.
---

The lab's bow draw + dynamic bowstring live ONLY in `character-viewer` (`Scene.tsx` `BowRig`),
NOT in grudge-game. Draw-hand IK pulls the draw hand onto the middle of the string
(the nock) during a bow draw/attack instead of stretching the string to wherever the
baked clip leaves the hand.

**Why duplicate the math:** the lab can't import grudge-game, so the two-bone solve
(lawOfCosinesAngle/clampReach) is duplicated from `/world` foot-IK into a pure lab file
(`character-viewer/src/utils/armIk.ts`, no THREE/React). Same reason the foot-IK applier
pattern (`rotateBoneWorldAxis`: world-axis rotation → local quat, scratch quats passed in)
is re-implemented module-level in Scene.tsx.

**How to apply / gotchas:**
- IK runs inside `bowUpdateRef` update() which is registered with the parent (not its own
  useFrame) so it executes LAST, after the mixer + all pose offsets — required or the
  mixer overwrites the IK that same frame (same lesson as foot-IK).
- Draw side = opposite of the bow holder hand (resolve `Bip001_<L|R>_{UpperArm,Forearm,Hand}`).
- Nock target = bow string-mid pulled toward the draw shoulder by `drawStrength*armLen*drawFrac`,
  then `+anchorRaise*drawFrac` in world-Y; armLen from LIVE bone distances (auto-scales).
  `drawFrac` comes from the bow attack clip time (<RELEASE_FRAC).
- Elbow bend sign is self-corrected at runtime (apply bend, re-measure shoulder→hand dist,
  reverse 2×bend if it got worse) — the hinge axis is unverifiable in the GPU-less sandbox.
  Upper-arm aim uses cross-product (unambiguous sign).
- After IK, attach string to the hand's REAL posed position (`_strMid = hand`); when
  disabled/drawFrac0/bones missing it falls back to the old `mid.lerp(hand, drawFrac)`.
- All dials persisted: store slice `bowIk` in useCharacterStore (`cv:bowIk`), tuner
  `BowIkTuner` in WeaponPanel mounted only for `equippedDef.type === "bow"`; cyan nock
  debug marker gated on `showDebug && drawFrac>0`.
