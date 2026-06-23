---
name: Ranger beast companion (/world pets)
description: How the ranger's pet/companion class-signature is built and gated in grudge-game.
---

The ranger's class signature (analogue of the worge grimoire/forms) is a cosmetic
beast COMPANION that follows the hero in `/game/world` — it does NOT replace the
humanoid (that's what worge forms do).

**Reuses the worge-forms infra, never reinvents it:** PetLayer loads/fits/cel-shades
via the same `formFit.ts` (loadForm cache + skinnedBounds), `formToon.ts`
(applyToonMaterials/DEFAULT_TOON), and `forms.ts` `resolveClip` (strips the
"armature|" action prefix so theHunter-style GLB clip names resolve). Catalog +
store mirror the worge `forms.ts`/`formStore.ts` pattern (zustand persist + union
migrate). Add a pet by dropping an entry in `pets.ts` and staging its GLB.

**It is a follower, NOT a physics body.** Mounted OUTSIDE `<Physics>` in WorldScene
(like GrassField) — no collider. Each frame it trails the `playerPos` singleton,
stops at a rest distance, crossfades idle/walk/run by closing speed, and yaws the
WRAPPER group to the travel heading (model nose is +Z; pet is NOT parented to the
humanoid facing group, so do NOT bake MODEL_FORWARD_OFFSET into the fit).

**Gate the class signature in TWO places, not one:** both the picker HUD
(`CompanionHud`) AND the world spawner (`PetLayer`) self-gate on
`panelStore.selectedLoadout` being `{kind:"class", classId:"ranger"}`. The selection
PERSISTS, so leaving ranger hides the pet (HUD + follower) but switching back
restores it without re-picking. (Worge's FormHud only gates the HUD because forms
are loadout-agnostic — pets are ranger-owned, so gate both.)

**Why persisted-selection must be sanitized in migrate:** unlike formStore (which
does not persist `currentFormId`), petStore persists `selectedPetId`. A stale/unknown
id would make PetLayer dereference a missing `PET_CATALOG[id]` → crash. The migrate
validates `selectedPetId` against `PET_IDS` and falls back to null.
