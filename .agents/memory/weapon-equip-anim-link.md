---
name: Weapon equip ↔ combat anim link
description: How character-viewer weapon mesh equip maps to combat anim packs, and the two-same-named-union trap.
---

# Weapon equip ↔ combat anim pack

There are TWO different `WeaponType` unions with the **same name** in different files — do NOT conflate them:
- `types/weapons.ts` `WeaponType` = mesh categories (axe/sword/hammer/mace/staff/bow/spear/dagger/shield/pick/other).
- `types/animations.ts` `WeaponType` = combat anim pack ids (unarmed/axe/sword_shield/magic/rifle/pistol/longbow/sword/club/dual).

The link from a mesh weapon to its combat pack is `animPackForWeapon(def)` in weapons.ts (explicit `def.animPack` else `WEAPON_TYPE_TO_ANIM_PACK[type]`). Equipping a weapon (`setStandaloneWeapon` in the store) sets `activeWeapon` (the anim pack) accordingly; clearing resets to `"unarmed"`.

**Why:** mesh equip (`activeStandaloneWeapon`) and combat-anim gating (`activeWeapon`) were originally two disconnected systems. They are now linked through one mapping helper — keep `animPackForWeapon()` the single source of truth for any new weapon.

**How to apply:** when adding weapons, set `animPack` only to override the type default. weapons.ts may only `import type` from animations.ts (one-way; animations.ts must never import weapons.ts) to avoid a cycle.

**Asset gap:** weapon FBX exist only for axe/sword/hammer/staff/spear/shield. mace/bow/dagger/pick/rifle/pistol have anim packs but no mesh yet (pending the new `add` pack in the Foundation workstream).
