# ARPG weapon spin fix + canonical grip/mixer rules

**Date:** 2026-07-09  
**Branch:** `feat/gameplay-modes-weapon-pose`  
**Commits:** `cb961b4` (fix) · `88589f8` (docs)  
**Live:** https://arpg-game-grudgenexus.vercel.app/

## What was wrong

Equipping a gun in the ARPG lab made weapons **spin with wild wrist motion**.

Three stacked bugs:

| # | Cause | Effect |
|---|--------|--------|
| 1 | `ArpgAnimDirector.update` advanced loco weights but **never** `mixer.update(dt)` | Skeleton froze on last pose; post-mixer rolls still ran |
| 2 | `weaponGripProfile.handRollRightDeg` twisted the **right** hand every frame | Gun is parented to that hand → mesh spun |
| 3 | Edit-mode path posed the weapon **before** the mixer advanced | Seating ran on a stale skeleton |

## What it is now

### Runtime (fix)

- **`ArpgAnimDirector`** owns the full tick: overlay influence → `loco.setLocoScale(1 − inf)` → **`mixer.update(dt)`**.
- **`DirLocoBlend.setLocoScale`** keeps loco underlays from fighting one-shots.
- **`handRollRightDeg` is 0 for every weapon kind** (`lib/character-kit/src/weaponGrip.ts`). Support-hand roll + blended foregrip IK only.
- **Frame order:** director (mixer) → foot IK → `applyWeaponPose` / barrel aim.
- **Attach is absolute** each frame (catalog/tuner XYZ deg + live hand world-scale compensation).
- Tuner storage **`arpg-weapon-tuner:v7`** reseeds attach pose from the catalog on load.

### Docs (canonical)

| Doc | Purpose |
|-----|---------|
| `artifacts/arpg-game/README.md` | Lab architecture + anti-spin invariants |
| `README.md` | Monorepo surface table + ARPG rules |
| `DEPLOY.md` | ARPG Vercel section + spin troubleshooting |
| `replit.md` | Third surface (`arpg-game`) |
| `.agents/memory/arpg-weapon-mixer-grip.md` | Agent-facing frame-order law |
| `.agents/memory/arpg-weapon-pack-catalog.md` | Catalog FBX+GLB + tuner v7 |
| `.agents/memory/arpg-weapon-stances-editmode.md` | Edit mode must pose *after* mixer |
| `.agents/memory/arpg-shooter-sandbox.md` | Stance/grip corrections |
| `.agents/memory/two-bone-ik-weapon-attach.md` | IK runs post-director mixer |
| `.agents/memory/MEMORY.md` | Index |

## Invariants (do not regress)

1. Guns parent to the **right hand** — never per-frame right wrist roll.  
2. `ArpgAnimDirector.update(dt)` **must** call `mixer.update(dt)`.  
3. Pose / grip IK only **after** the mixer.  
4. Attach transform is absolute; bump `arpg-weapon-tuner:vN` when catalog attach or meshes change.

## How to verify

```bash
pnpm --filter @workspace/arpg-game run typecheck
pnpm --filter @workspace/arpg-game run test:course
```

GPU (manual on live or local dev):

1. Equip pistol / rifle / shotgun / bow.  
2. Guns sit still in stance idle — **no spin**.  
3. Two-handed: left hand glues to foregrip; right hand does not twist the mesh.  
4. Aim / fire / reload still work; additive fire overlay only.

## Files touched (fix)

- `artifacts/arpg-game/src/scene/arpgAnimDirector.ts`
- `artifacts/arpg-game/src/scene/dirLocoBlend.ts`
- `artifacts/arpg-game/src/scene/HeavyRig.tsx`
- `artifacts/arpg-game/src/scene/weaponState.ts`
- `lib/character-kit/src/weaponGrip.ts`
- `lib/character-kit/src/weapons.ts`
