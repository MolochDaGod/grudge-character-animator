---
name: Grudge weaponSkills API
description: Quirks of the external Grudge ObjectStore weaponSkills.json feed used by grudge-game's live skill grid.
---

# Grudge ObjectStore weaponSkills API

Feed: `https://molochdagod.github.io/ObjectStore/api/v1/weaponSkills.json` (GitHub Pages, static).
Skill icons resolve at `https://molochdagod.github.io/ObjectStore/<skill.icon>`.

Quirks (not derivable from our code — they live in the external feed):
- `weaponType.id` values are UPPERCASE (`SWORD`, `BOW`, `GREATSWORD`, `OFFHAND_RELIC`, …).
- The feed also defines `classRestrictions` (Warrior→SWORD/AXE/…) and per-class `weaponTypes`/`armorTypes`.
  **DO NOT use these to gate which weapons a class may wield.**
- Class ids are capitalized: `Warrior | Mage | Ranger | Worge`. Class *abilities* live on
  classes.json `classes[id].abilities` (Slash/Power Strike/War Cry/…) — that's the source of truth the
  SpellBook "Class Abilities" tab renders; do not invent local class ability data.

**DECISION — weapons are class-agnostic (free-for-all arsenal):** any class can wield any weapon.
Weapon pickers (SpellBook, GameHud, Panel) list `allWeaponTypes(doc)` = the full `weaponTypes` set,
NOT `weaponTypesForClass`. Class only governs class abilities; a weapon's own slots drive its skills
(shared on the low slots, unique on higher ones). `classRestrictions` remains on the API type but is
intentionally unused. **Why:** the studio owner explicitly rejected class-gated weapons; re-introducing
a class filter on weapons is a regression.

**v3 drift (studio owner actively edits this feed — re-verify shapes, don't trust old types):**
- Top-level `generatedAt` was RENAMED `generated` (keep both optional so old/new feeds parse).
- NEW `artifactWeapons[]` (separate from `weaponTypes`) — level-scaled, not tiered
  (`tierSystem:false` + `levelSystem{min,max,scaleFactor}`); weaponType/skill gained
  `classification` ("standard"|"artifact"), and skills gained `uuid`, `originalIcon`, and a
  `prefab{modelRef,vfxRef,impactRef,animationClip,soundRef,cameraShake}` VFX-wiring object.
- **TRAP: the SAME id can appear in BOTH arrays** (Scythe is in `weaponTypes` as "standard" AND
  `artifactWeapons` as "artifact"). `allWeaponTypes`/`findWeaponType` must DEDUPE by id, replacing
  the standard entry in place with the richer artifact entry (carries classification+levelSystem) and
  appending artifact-only ids — a naive concat double-lists Scythe and dupes React keys.
  **Why:** the feed is authored, not generated from a unique set, so overlap is expected, not a bug.
