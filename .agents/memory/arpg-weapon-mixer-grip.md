---
name: arpg weapon mixer + grip (no spin)
description: Canonical frame order for arpg-game guns — mixer must advance before grip IK; never roll the right hand; attach is absolute; tuner v7 reseeds catalog attach.
---

# arpg-game: mixer, weapon attach, grip IK (anti-spin)

Equipped firearms parent to the **right hand**. Seating + support-hand glue run
**after** the AnimationMixer poses the skeleton. Violating that order (or rolling
the weapon parent bone) makes guns look like they are spinning on equip.

## Frame order (HeavyRig)

1. Input / locomotion intent (`DirLocoBlend.setBlend` / `setSingle` / `setGaitTarget` / `setAiming`)
2. **`ArpgAnimDirector.update(dt)`**
   - ramp overlay influence
   - `loco.setLocoScale(1 − overlayInf)` + loco weight write
   - **`mixer.update(dt)`** ← mandatory every frame
3. Foot IK (reads posed skeleton)
4. Recenter / sink
5. **`applyWeaponPose` / `syncWeaponAimPose`** (absolute attach + support IK + left wrist roll + torso aim)
6. Bow draw IK last when applicable

Edit mode freezes sim but **still** runs director → pose (same order). Never call
`applyWeaponPose` before the mixer advances.

## Right hand is sacred

- Catalog + runtime: `weaponGripProfile(kind).handRollRightDeg` is **always 0**.
- Support-hand only: `handRollLeftDeg` + `solveTwoBoneIkBlended` toward foregrip.
- Attach orientation is `WeaponDef.attachRotDeg` / tuner override (XYZ deg), not a live wrist twist on the parent.

**Why:** `hand.quaternion.multiply(roll)` on the parent compounds with any missed
mixer frame and spins the entire gun mesh.

## Attach is absolute + scale-compensated

Each frame:

```
weapon.position = attachPos
weapon.rotation (XYZ) = attachRotDeg
weapon.scale = attachScale / handUniformWorldScale(rightHand)
```

Hand bones on Heavy/soldier rigs are not unit-scaled (~0.13 world). Compensation
is **per-frame** from live world scale — do not reintroduce a stale
`weaponScaleCompRef` only set at load.

## Tuner storage

- Key: `arpg-weapon-tuner:v7` in `weaponState.ts`
- On load: **always** reseed `attachPos` / `attachRotDeg` / `attachScale` / `foregrip` from `WEAPONS` catalog
- Persist: enabled, weaponId, gripIk, camera
- **Never** persist `editMode`
- Bump `vN` when catalog attach defaults or mesh pivots change

## Related files

| Path | Owns |
|------|------|
| `artifacts/arpg-game/src/scene/arpgAnimDirector.ts` | mixer + overlay |
| `artifacts/arpg-game/src/scene/dirLocoBlend.ts` | 8-way loco + `setLocoScale` |
| `artifacts/arpg-game/src/scene/HeavyRig.tsx` | frame loop / equip / pose |
| `artifacts/arpg-game/src/scene/weaponState.ts` | tuner store |
| `lib/character-kit/src/weapons.ts` | catalog |
| `lib/character-kit/src/weaponGrip.ts` | IK weights + rolls |
| `lib/character-kit/src/twoBoneIk.ts` | IK solvers |

Human-facing summary: `artifacts/arpg-game/README.md`.
