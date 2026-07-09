---
name: arpg weapon-pack catalog
description: arpg-game weapon catalog from pack FBX + GLBs; semiAuto/scopeFov catalog-only; tuner v7 reseeds attach; grip profile never rolls the right hand.
---

# arpg-game weapon catalog

Source of truth: `lib/character-kit/src/weapons.ts` (`WEAPONS` / `WEAPONS_BY_ID`).

## Meshes

| Source | Weapons |
|--------|---------|
| `assets/grudges/weapons/weapon-pack.fbx` | Named nodes only: Grenade, Glock_48, M_4, AK_74, Mauser_98, AWP (bodies dropped) |
| `shotgun-12gauge.glb` | Whole-scene GLB (no meshName) |
| `bow.glb` | Whole-scene GLB |

`loadWeaponMesh` owns per-instance geom/materials → always `disposeWeaponMesh` on swap.

## Gameplay vs seating fields

**Catalog-only (not in `WeaponOverride`):** `semiAuto`, `scopeFov`, mag, fireRate,
ballistics, pellets, spread, recoilScale, projectileSpeed, reloadSeconds.

- `semiAuto: true` = one shot per trigger PRESS (`prevFireDownRef`). Only AK is full-auto.
- `scopeFov` = tight ADS FOV in CameraRig; unset = iron-sight ADS.

**Seating (catalog defaults + tuner):** `attachPos`, `attachRotDeg` (XYZ deg),
`attachScale`, `foregrip`. Grip IK weights / left wrist roll live in
`lib/character-kit/src/weaponGrip.ts` — **`handRollRightDeg` must stay 0**.

## Tuner storage

Key: **`arpg-weapon-tuner:v7`** (`weaponState.ts`).

- On load: always reseed attach/foregrip from catalog (stale eulers broke live seating).
- Persist: enabled, weaponId, gripIk, camera — never `editMode`.
- **Bump `vN`** when weapon ids, mesh pivots, or catalog attach defaults change.

Default equipped weapon = first `isFirearmKind` entry (not `WEAPONS[0]` / grenade).

See also: `arpg-weapon-mixer-grip.md` (frame order / anti-spin).
