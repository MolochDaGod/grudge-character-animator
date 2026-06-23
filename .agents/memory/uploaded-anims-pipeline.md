---
name: Uploaded-anims pipeline (character-viewer)
description: How the lab's uploaded Mixamo clips get retargeted/registered, and why gen must merge.
---

# Uploaded-anims pipeline (`character-viewer/tools/uploads.mjs` + `bake-anims.mjs`)

Flow (run from `artifacts/character-viewer/`):
`node tools/uploads.mjs copy` → `node tools/bake-anims.mjs uploads` → `node tools/uploads.mjs gen`.
- `copy` scans **top-level `attached_assets/*.fbx` only** (NOT zips), dedupes by cleaned name, categorizes (locomotion/action/combat/special), stages into `public/anims/uploads/<cat>/`.
- `bake` retargets Mixamo→Bip001 (rotation-only JSON). Its `BONE_MAP` covers only the **core finger-less bones**, so standard 25-bone (`mixamorig:`, ~26 bones) Mixamo packs retarget cleanly with no extra mapping. Output `public/anims/baked/uploads/**`. Diagnostics print `motion=Y` per clip.
- `gen` writes `src/types/uploadedAnims.ts` (`UPLOADED_ANIMS`, consumed via `animLibrary.ts` "Uploaded" group).

## gen MUST be non-destructive (merge, not rebuild)
**Why:** baked clips live in **R2** (`assets.grudge-studio.com`); their **source FBX get cleaned out of `attached_assets` over time**. A from-scratch disk scan therefore only sees the most-recent uploads and would DROP every clip whose source is gone.
**How:** `doGen()` parses the existing committed `uploadedAnims.ts` (stable regex on the fixed entry line) and merges freshly-baked entries over it, keyed by `category|name.toLowerCase()` (**fresh wins** → a re-uploaded 25-bone "Walking" supersedes the old one; genuinely new clips added; untouched R2-only clips preserved). Idempotent across re-runs.

## Gotchas
- Zips aren't ingested — extract pack clip FBX into `attached_assets/` flat as `<entry>_<zipTs>.fbx` first.
- `Heavy_mixamo.fbx` ships inside the packs but is a **bind-pose mesh, not a clip** → in `SKIP`.
- Lab loads `/anims/*` from R2 (CV `.env.local VITE_ASSET_BASE=...` because the local `attached_assets/extracted` store is wiped). New baked clips **404 until uploaded to R2** — no R2 creds in the sandbox, so the user runs it: `R2_DIRS=anims ASSET_ROOT=artifacts/character-viewer/public R2_ACCOUNT_ID=.. R2_ACCESS_KEY_ID=.. R2_SECRET_ACCESS_KEY=.. pnpm --filter @workspace/scripts run upload-r2` (the `R2_DIRS` override avoids re-walking the 450MB `assets` tree).
- Some legacy non-Mixamo flat FBX (e.g. `rac*`, certain roll/sprint clips) fail bake with `window is not defined` — pre-existing, unrelated to 25-bone packs; merge preserves their R2-backed registry entries.
- The `validate` workflow stays red locally (validate-anim-catalog checks baked clips that live in R2, not on disk) — NOT the gate. Gate = root `pnpm run typecheck` + grudge-game `test:world`.
