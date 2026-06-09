---
name: /world skill-VFX editor + parkour
description: How the in-world weapon-skill VFX editor and the parkour training pass are wired in grudge-game world/.
---

# Skill-VFX editor

- Data model + magical auto-derivation + per-skill localStorage live in `world/skillVfx.ts`.
  `defaultVfxForSkill(node)` reads `node.effects` → element (EFFECT_ELEMENT map, label
  fallback) → magical-vs-mundane defaults, rank-scaled. Magical skills get charge/cast/
  travel/AoE; mundane melee gets a slash trail + weak impact.
- **New `slashTrail` fields (reach/arcDeg/wave/knockback) added LATER than first ship**, so
  any persisted override saved before then lacks them. The overlay's `slashParams()` and the
  editor controls MUST read every slash field with a `?? default` fallback — `vfxConfigFor`
  returns the stored override verbatim (no defaults merge), so a missing field is `undefined`
  at runtime even though the TS type says required. Same trap will bite any future field add.
- The slash is a real expanding **crescent MESH** (`buildCrescent` ring-sector centred on +Z,
  lying flat), not particles: scaled 0→reach, rotated to `atan2(dir.x,dir.z)`, additive, fades
  as it grows. When `wave` is on it doubles as a force wave — `applyWaveImpulse` shoves each
  dummy ONCE as the front radius sweeps past it (per-cast `waveHit` Set, angular gate via the
  crescent half-angle). Geometry rebuilt only when arcDeg changes (cached in `slashArc` ref).
  **Why:** WebGL is unverifiable headless, so reach/arc/knockback are user-tunable in the editor.
- Cast seam is in `world/worldStore.ts`: `requestSkillVfx(config, origin, dir)` (monotonic
  `vfxEventSeq`), consumed by `world/SkillVfxOverlay.tsx` which sequences raw BufferAttribute
  particle pools and applies radial knockback to the dummy registry bodies.
- Editor (`world/SkillVfxEditor.tsx`) Test/Fire plays the matching anim AND the VFX so
  ability→effect→animation line up: it resolves the clip via `ANIM_BY_KEY[node.animKey].baked`
  → `requestSkill(clip)`, then `requestSkillVfx(draft, playerPos, facingDir())`.
  facingDir = camera-forward `(-sin yaw, 0, -cos yaw)` (matches GameCharacter rest facing).
- Edits persist instantly per skill (setVfxConfig on every control change).
- **Resolve VFX by skill IDENTITY, not by baked clip.** Different skills share one baked clip,
  so the overlay/HUD cast bridge must carry the skill's id and resolve via `vfxConfigForSkillId`
  (fallback `vfxConfigForBaked`). `worldStore.skillCast` carries `skillId`; `requestSkill(rel,
  vfx, skillId)`; reset clears it. **Why:** keying purely off the clip path made multiple skills
  collapse to one VFX config. WorldSkill.id == weapon-skill node id; unarmed keys aren't in
  WEAPON_SKILL_TREES so they fall back to the baked bridge (safe).
- **Editor Test must be WYSIWYG:** fire the *exact draft* (`requestSkillVfx(draft,...)`) and play
  the anim with the bridge DISABLED (`requestSkill(clip, false, node.id)`), so the preview shows
  the unsaved draft, not whatever is persisted.
- **Start/end anchors** (`travel.startAnchor`: feet/hand/chest/weaponTip; `travel.endAnchor`:
  forward/ground/atPlayer) are LATER-added serialized fields → same `?? default` trap as slash
  fields: overlay reads `startAnchor ?? "hand"` / `endAnchor ?? "forward"`, editor controls
  default-display the same. earth/frost novas are `aroundPlayer` (travel none) so their endAnchor
  is forced atPlayer — don't branch endAnchor on `el === "earth"` after narrowing excludes it
  (TS2367 unreachable comparison).

# Parkour training pass

- Toggle-gated: nothing acts unless `parkour.enabled` (worldStore singleton). `parkour.climb`
  is a held intent (KeyZ in useWorldInput); `resetWorldInput` clears both.
- Wall detection reuses the existing ground-ray pattern but horizontal: a short
  `world.castRayAndGetNormal` along the **facing heading** `(sin h, cos h)` — the model faces
  its travel direction, so "forward into a wall" reads as a hit. Flattened normal (y=0).
- Three behaviours in GameCharacter frame loop: wall-jump (Space while !grounded + onWall →
  kick along normal + lift, face launch dir), climb (hold Z + onWall → vertical CLIMB_SPEED,
  press into wall), wall-run (moving + onWall + !climbing + budget → glide on wall plane with
  held lift). `wallRunBudgetRef` refills to WALL_RUN_TIME whenever grounded.
- `grounded` was lifted to frame-function scope (was const inside the vertical block) so the
  movement block can read it for the climb/wall-run branches.

**Why:** WebGL/physics are unverifiable headless (no GPU), so the magnitudes (WALL_*, CLIMB_*)
are tunable seed constants, not measured values. The training course (`world/TrainingCourse.tsx`)
is plain fixed colliders near x≈-22 — no registry needed since wall detection raycasts the world.
