---
name: Worge animal-forms catalog
description: How the shapeshift "forms" system is structured, lockstep-duplicated, and how clip names resolve across GLB export styles.
---

# Worge animal-forms (shapeshift) catalog

The worge "grimoire" shapeshift forms are defined in a `FORM_CATALOG` that is
**lockstep-duplicated** in two leaf artifacts (leaves can't import each other):

- Lab: `character-viewer/src/types/forms.ts` — entries carry `modelUrl` + `emblem`.
- Game: `grudge-game/src/pages/world/forms.ts` — entries carry `modelPath`.

Every other field (FormId union, `FORM_IDS` array, abilities, passives, clip
names, `legendary?`, `accent`, `role`) MUST match between the two. There is **no
drift validator** for this pair — edit BOTH or they silently diverge.

GLBs live at `character-viewer/public/assets/forms/<id>/<id>.glb`. For deploy /
standalone game they must be uploaded to R2 (`upload-r2`, DIRS includes `assets`),
same as the rest of the asset tree.

## resolveClip is segment-aware (don't downgrade it)
**Why:** different supplied GLBs name their clips in incompatible styles:
- bare: `deer_run_fwd_01`
- prefixed: `bp_053_mallard_01|mallard_run_fwd_01`, `Armature|labrador_run_fwd_01`
- deeply nested (Fatalis): `Armature|Armature|mo_0077_btl_2001|Base Layer` — the
  meaningful token is a MIDDLE `|`-segment, not the suffix.

`resolveClip` tries, in order: exact suffix → exact match on ANY `|`-segment →
loose contains on any segment. The middle-segment match is what makes Fatalis
work; a suffix-only matcher (the old version) silently returns null for it.
**How to apply:** when adding a form, dump the GLB's animation names first (parse
the JSON chunk of the .glb) and pick real idle/walk/run + ability clip names —
WebGL is GPU-less in the sandbox so you can't verify playback, only name matching.
Watch loose-contains ordering: `mallard_fly` would grab `mallard_fly_evade…`
before `mallard_fly_fwd…`; prefer a more specific clipKey.

## Static (un-rigged) forms are allowed
`racalvin` ships as a static mesh (0 anims/0 skins). Clips resolve to null, both
renderers guard null and skip the action (no crash); abilities still fire VFX.
Documented inline as "rigging pending".

## Persistence unions with the live catalog
Both stores union persisted unlocked forms with `FORM_IDS` so a user who saved an
older, smaller unlock set still sees newly shipped forms (game `formStore.ts`
versioned `migrate`; lab `useCharacterStore.ts#readUnlockedForms`). Invalid IDs
are filtered; valid ones are never dropped.

## Known pre-existing divergence (intentional)
`goat.idleClip` differs on purpose: lab loops `beceite_ibex_walk_fwd_01` IN PLACE
(commented — the goat GLB has no standing idle and `beceite_ibex_rest_01` is a
LYING pose), game uses `beceite_ibex_rest_01`. Do not "fix" this to match without
re-checking the lab comment — it's a deliberate visual choice, not drift.

## Per-form facing (forwardDeg) — nose toward travel/enemy
Forms mount under GameCharacter `facingRef`, which carries the humanoid
MODEL_FORWARD_OFFSET (-PI/2). Animal GLBs have NO baked rotation, so without
correction every form's nose sits ~90° off travel. Fix = a per-form `forwardDeg`
(native nose yaw, +Z=0,+X=90) on `FormConfig`, lockstep-duplicated in BOTH
catalogs (no validator — edit both). `fitFormRoot(scene, forwardDeg)`: game uses
`rotation.y = PI/2 - degToRad(forwardDeg)` (cancels offset + native axis → nose
along facing); lab uses `PI*0.75 - degToRad(forwardDeg)` (showcase 3/4, same
normalization). Default 0.
**Detected values (bind-pose hips→head world-XZ — locomotion clips are authored
IN-PLACE so root-motion detection fails):** ALL forms = 0 (+Z) EXCEPT goat = -180
(faces -Z). fatalis has only generic `_jXXX` joints (no head bone) → undetectable,
defaulted to 0, NEEDS GPU-browser visual confirm (one-line flip if wrong).
