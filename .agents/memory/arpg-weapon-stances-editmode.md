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
  `editMode:false`). Camera tuner and weapon overrides ARE persisted (attach is reseeded
  from catalog under `arpg-weapon-tuner:v7`).
- `HeavyRig` early branch when `editMode`: freeze sim (no input/gravity/actions/firing),
  cancel one-shots/previews, hold `STANCE_AIM_IDLE[stance]` (or baked idle), pin rig at
  last transform, then **in this order**:
  1. `animDirector.update(dt)` — advances loco weights **and** `mixer.update(dt)`
  2. `sampleBarrelAim` + `applyWeaponPose(aimDir, …)` — absolute attach + support IK
  Never pose before the mixer. Double `mixer.update` in this branch is a regression
  (double-speed anim).
- `applyWeaponPose` is shared by normal play and edit so seating is identical.

**Why:** seating is GPU-only-verifiable; freeze the real hold and nudge sliders live.

**How to apply:** reuse early-return + runtime-only flag; never persist editMode.
Anti-spin rules: `arpg-weapon-mixer-grip.md`.
