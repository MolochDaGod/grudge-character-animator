---
name: arpg weapon-pack catalog
description: arpg-game weapon catalog is sourced from one shared FBX of named weapon nodes; semiAuto/scopeFov are catalog-only; changing ids/meshes needs a tuner storage-key bump.
---

# arpg-game weapon catalog from a shared weapon-pack FBX

The arpg-game weapon catalog (`lib/character-kit/src/weapons.ts` `WEAPONS`) is sourced
from ONE shared pack FBX (`assets/grudges/weapons/weapon-pack.fbx`). Each `WeaponDef`
binds a unique `meshName` (e.g. `Grenade`, `Glock_48`, `Spas_12`, `M_4`, `AK_74`,
`Mauser_98`, `AWP`). The pack ALSO contains rigged character bodies (skinned `Body_*`),
but `loadWeaponMesh` extracts only the single named node, so the bodies are dropped — this
only holds while the weapon node names stay unique within the pack.

**`semiAuto` and `scopeFov` are catalog (def) fields, intentionally NOT in
`WeaponOverride`.** They are gameplay mechanics, not GPU-seating params, so the live
WeaponTuner does not (and should not) expose them. To change cadence/scope, edit the
catalog, not the tuner.
- `semiAuto: true` = one shot per trigger PRESS (rising edge in HeavyRig via
  `prevFireDownRef`). Full-auto = `semiAuto` falsy (hold-to-fire). Only the AK is full-auto.
- `scopeFov` = tight ADS FOV read per-frame by CameraRig; unset = normal ADS (the
  "no scope" marksman vs "scope" sniper distinction).

**Rule: any change to weapon ids OR the mesh a given id points at must bump the tuner
storage key** (`arpg-weapon-tuner:vN` in `weaponState.ts`).
**Why:** persisted per-id attach/grip overrides were tuned for the OLD mesh; reusing the
id with a new mesh seats the new model with stale offsets. Bumping the key drops stale
overrides so everyone starts from the new catalog defaults.

Default equipped weapon = first `isFirearmKind` entry (not `WEAPONS[0]`), so the lab opens
ready to shoot even though the selector lists the grenade first per the requested order.
