---
name: grudge-animation
description: GRUDGE project-specific animation runtime — baked Bip001 clip loading, anim packs, Mixamo→Bip001 retargeting, sprint crossfade, and the in-world async preview seam. Use when wiring animations into the lab viewer or the 3D world (/game/world), adding a new clip to the character, or changing locomotion/preview behavior. For generic Three.js animation, use the threejs-animation skill instead.
---

# GRUDGE Animation Runtime

How baked clips actually drive the character in the lab and the game. This sits ON TOP of
generic Three.js animation (see `threejs-animation`) — read this for the project's wiring,
file paths, and gotchas.

## The clip flow

1. Art → baked rotation-only JSON via the **grudge-asset-pipeline** skill
   (`public/anims/baked/**`).
2. Code references those clips by stable key, never raw paths:
   - `lib/game-content/src/animations.ts` — `ANIM_LIBRARY` (clip↔key by `AnimCategory`,
     optional `baked?` path), `ANIM_BY_KEY`, `WEAPON_ATTACK_ANIM`.
   - `lib/character-kit/src/anims.ts` — `ANIM_PACK_CLIPS` (idle/walk/run/attack sets),
     `SPRINT_CLIP`, `bakedClipUrl(rel)`, `loadBakedClip(rel)`, `toRotationOnlyClip(clip)`.
3. Runtime loads the JSON (`fetch` → `THREE.AnimationClip.parse` / `loadBakedClip`) and
   plays it on an `AnimationMixer`.

**Why rotation-only:** one clip retargets onto every race/scale. `toRotationOnlyClip`
strips position/scale tracks so differing bone lengths never stretch the mesh.

## Retargeting (Mixamo → Bip001)

- Bake-time retargeting (bind-relative transfer) lives in
  `artifacts/character-viewer/tools/bake-anims.mjs`.
- Load-time, `artifacts/character-viewer/src/components/viewer/AnimationLoader.tsx`
  fetches baked JSON and applies `toRotationOnlyClip`.
- **Reserved keys:** Digit/Numpad 1-9 are owned by emotes — never bind new global anim
  hotkeys in that range.

## Game character: locomotion + sprint crossfade

File: `artifacts/grudge-game/src/pages/world/GameCharacter.tsx`

- Builds the equipment-driven character via `@workspace/character-kit` (race FBX → gear
  preset meshes + weapon), then loads an anim pack (idle/run + one-shot attack).
- **Sprint** crossfades between the `run` and `sprint` actions in `useFrame`, gated on
  `moveInput.sprint` (Shift). Use a real `SPRINT_CLIP` action + `crossFadeTo` — do NOT
  fake sprint by scaling `run` timeScale (that was the old hack we removed).

## In-world anim preview seam (the "Anim Test" panel)

- Store: `artifacts/grudge-game/src/pages/world/worldStore.ts` exports
  `requestPreview(rel, loop)` and `clearPreview()`, which bump a monotonic `preview.token`.
- `GameCharacter.tsx` watches `preview.token` in `useFrame`; on change it async-loads the
  clip and plays it (loop holds until movement; one-shot returns to locomotion).
- **Async race gotcha (important):** a preview load is async, so an in-flight load must be
  cancellable. Bump a request ref (`previewReqRef`) on every new request/clear; when the
  await resolves, drop the result if the ref moved. Without this, a stale clip can revive
  after death/clear. This is the single most fragile part of the anim runtime — preserve
  the token + request-ref invalidation when editing.

## Codex Animations page

`artifacts/grudge-game/src/pages/Animations.tsx` fetches
`/anims/baked/anim-manifest.json` at runtime and flags each clip wired / baked /
catalog-only / missing. **lucide icons only — NEVER emoji in rendered UI.**

## Checklist for adding a new playable clip

1. Bake + manifest + validate (grudge-asset-pipeline skill).
2. Add the key to `ANIM_LIBRARY` (game-content) and/or `ANIM_PACK_CLIPS` (character-kit).
3. If it's a weapon attack, map it in `WEAPON_ATTACK_ANIM`.
4. `pnpm run validate` (the anim validator will catch a dangling key).
5. Optionally surface it in the Anim Test panel via `requestPreview`.
