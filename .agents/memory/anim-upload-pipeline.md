---
name: Uploaded-animation import pipeline
description: How user-uploaded Mixamo FBX in attached_assets become baked, categorized, previewable clips in the character-viewer "Uploads" tab.
---

# Uploaded-animation import pipeline (character-viewer)

Three offline steps, all run from `artifacts/character-viewer/`:

1. `node tools/uploads.mjs copy` — dedupes `../../attached_assets/*.fbx`
   (strips the `_<unix-ms>` suffix Replit appends; keeps newest per name,
   **case-insensitively** so Mixamo re-downloads `idle`/`Idle` collapse to one),
   categorizes by filename keyword into `public/anims/uploads/<category>/`.
   It first **wipes** `public/anims/uploads` and `public/anims/baked/uploads`
   so removed/renamed/recategorized clips never linger as stale registry rows.
2. `node tools/bake-anims.mjs uploads` — the shared offline Mixamo→Bip001 bake.
   Filters by path substring, so bake one category at a time
   (`bake-anims.mjs uploads/combat`) to stay under the 120s bash timeout, or run
   the four categories as parallel bash calls.
3. `node tools/uploads.mjs gen` — scans `public/anims/baked/uploads/**` and emits
   `src/types/uploadedAnims.ts` (`UPLOADED_ANIMS: AnimationClip[]`). Generating
   from the *baked* output means only clips that actually baked are listed.

`AnimationPanel.tsx` shows them in an "Uploads" tab grouped by category with a
search box. Uploads intentionally leave `weapon` undefined (grouping is by
category only) to avoid touching the `WeaponType` union / `weapons.ts` socket
mappings.

**Why categorize() uses word stems, not full words:** match `dodg` not `dodge`,
`stumbl` not `stumble` — filenames are often the `-ing` form (`Dodging`,
`Stumbling`) which would miss a regex anchored on the base verb. A miss silently
drops the clip into the `action` default bucket.

**How to apply:** rerun all three steps whenever new FBX are added to
`attached_assets`. WebGL cannot create a context in the Replit sandbox, so the 3D
result is never visually verifiable here — the WebGL context error in console is
harmless; the user must verify motion/retargeting visually.
