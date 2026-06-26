---
name: arpg per-weapon stances + pause/edit mode
description: How arpg-game drives per-weapon-kind animation stances and the pause/edit pose tuning mode
---

# arpg-game per-weapon stances + pause/edit mode

## Per-weapon-kind stance system
The Heavy TPS shooter resolves animation by **weapon kind → FireStance** (pistol /
rifle / shotgun / bow), and each stance drives ITS OWN clip set. The single source of
truth is `lib/character-kit/src/heavyClips.ts`:
- Stance maps/resolvers: `STANCE_AIM_IDLE[stance]`, `fireOverlayFor(stance)`,
  `reloadKeyFor(stance)`, plus per-kind clip refs (`RIFLE_DOWNRANGE_AIM`, `SHOTGUN`,
  `BOW`, `PISTOL`). `weaponStance(kind)` maps a `WeaponDef.kind` → `FireStance`.
- `HeavyRig.tsx` calls these per frame; never hardcode a single fire/reload overlay
  (the old `RIFLE_FIRE_OVERLAY`/`PISTOL_FIRE_OVERLAY` constants were removed in favor
  of `fireOverlayFor`).
- **Crossbow is a STUB**: no mesh/clips shipped → it reuses the rifle aim group.

**Why:** each weapon must read its own clips so pistol ≠ rifle ≠ shotgun ≠ bow hold/
fire/reload. A shared overlay made every gun animate identically.

**How to apply:** adding a new weapon kind = add its stance to `FireStance`, its clip
refs + entries in the STANCE_* maps/resolvers in heavyClips.ts, then HeavyRig picks it
up automatically. Clips 404 until the user runs `upload-r2` (baked clips live in R2).

## Pause / edit pose mode (`weaponState.editMode`)
Tab (LabPage window keydown, `preventDefault` to swallow focus-move) → `toggleEditMode`.
- `editMode` is **runtime-only — NEVER persisted or restored** (the load merge forces
  `editMode:false`). Camera tuner (`CameraTuner`/`DEFAULT_CAMERA`/`patchCamera`) and
  weapon overrides ARE persisted.
- `HeavyRig` useFrame has an **early branch** when `editMode`: freezes sim (no input/
  gravity/actions/firing), cancels any in-flight one-shot, `crossfadeTo(STANCE_AIM_IDLE
  [stance])`, pins the rig at last transform, **still runs `mixer.update` +
  `applyWeaponPose()`** so weapon transform + grip-IK slider edits read live against the
  held aim pose, then `return`.
- `applyWeaponPose()` was extracted from the inline attach block so BOTH normal play and
  the frozen edit branch re-seat the weapon identically (attach pos/rot/scale + recoil
  kick + foregrip two-bone IK).

**Why:** seating a weapon is GPU-only-verifiable (no GPU in sandbox), so the artist
needs to freeze the real hold pose and nudge transform/camera sliders live.

**How to apply:** any new "tune against a frozen pose" feature should reuse this early-
return useFrame branch + a runtime-only store flag; never persist the edit flag.
