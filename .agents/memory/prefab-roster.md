---
name: prefab roster (GRUDGE Warlords)
description: How the 24 prefab heroes are modeled, why skills/anims are derived, and the cross-module id-union drift trap.
---

# Prefab roster (24 GRUDGE Warlords)

The 24 heroes (6 races × 4 classes) live as a single source of truth in
`lib/game-content/src/prefabs.ts` and are consumed by both the viewer's `/roster`
front door and the game. Each prefab pins only race/class/faction/stars/weapon/stats/lore;
**usable skills and animation keys are DERIVED** from the class tree + equipped-weapon
tree (`prefabClassSkills` / `prefabWeaponSkills` / `prefabAnimationKeys`).

**Why:** authoring skills/anims by hand on each prefab guarantees drift from the
catalogs. Deriving them means a prefab can never reference a skill/anim the catalog
doesn't have. A module-load integrity check (`assertRosterIntegrity`) enforces the
24-size, unique ids, full race×class matrix, and faction↔race consistency — fail loud,
same philosophy as the mesh-catalog validator.

## Cross-module id-union trap
`ClassId` (mage/warrior/ranger/worge) and the race union are defined **twice**: in
`@workspace/game-content` (`ClassId`, `PrefabRaceId`) and in the viewer's
`src/types/grudgeClasses.ts` (`ClassId`, `GrudgeRaceId`). They are structurally
identical today, so `RosterPage` uses `as` casts to bridge them. Those casts are
guarded by a compile-time `Exact<A,B>` assertion in `RosterPage.tsx` — if either
union drifts, the guard collapses to `never` and the build fails. Don't remove the
guard when touching either union; fix the divergence instead (ideally collapse to one
shared `ClassId`).

## Known limitation (intentional, not a bug)
`/roster` "Test in Scene" hands off **class preset only** (`cls.presetId`), not the
prefab's specific `weapon`. So a hammer-warrior and a sword-warrior render the same
class-default weapon in the 3D viewer, and `worge` falls back to the warrior preset
(no bear/raptor/flight FBX assets exist). The persisted build (`activePrefabId` →
`PREFAB_BY_ID`) still carries full weapon/skill/anim identity in data. Per-weapon 3D
mesh swap is a separate, larger viewer feature — deferred.
