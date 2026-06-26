---
name: Animation ingest pipeline (character-viewer)
description: How to ingest newly-uploaded Mixamo FBX clips into the character-viewer animation registry, and the non-obvious gotchas.
---

# Animation ingest pipeline

When the user drops loose Mixamo FBX (often with NO instruction text — the task is
inferred from this established pattern), the workflow is:

1. **Copy** each `attached_assets/<Name>_<timestamp>.fbx` → `public/anims/<pack>/<clean name>.fbx`
   with a clean, lowercase, human name (spaces allowed; the registry quotes paths).
2. **Bake** (Mixamo → Bip001 retarget): from the artifact dir run
   `node tools/bake-anims.mjs <pack> [<pack>...]`. Idempotent. Produces
   `public/anims/baked/<pack>/<name>.json`.
3. **Wire** into `src/types/animations.ts`: weapon packs (`WEAPON_PACKS`, e.g. rifle/pistol/
   sword/unarmed) use `category:"combat"` + `weapon:"<id>"`; universal clips go in
   `LOCOMOTION_ANIMS` or `ACTION_ANIMS` (not weapon-gated). Each entry: `{name, file, pack, category, [weapon], loop}`.
4. **Reconcile**: every wired `/anims/<pack>/<f>.fbx` ref must have a matching baked
   `/anims/baked/<pack>/<f>.json`. Per-pack: unique wired-ref count == baked json count.

**Why these steps:** silent drift (wiring an unbaked ref, or a ref whose json never
got generated) renders nothing at runtime, and WebGL can't run in the sandbox so it
won't surface as an error — only the reconcile check + typecheck catch it.

## Gotchas (the durable part)
- **`public/anims` is a git-tracked SYMLINK.** Write THROUGH it; NEVER `rm` it.
- **Some Mixamo FBX fail to bake** ("window is not defined", "Unknown property type").
  Never wire an unbaked ref. A pre-existing failing file unrelated to your batch
  (e.g. `Castle Guard 02.fbx`) is fine to leave unwired — non-blocking.
- **Headless sandbox can't create a WebGL context** — the console "Error creating WebGL
  context" + Three.js shadow-map/Clock deprecation lines are EXPECTED noise, not bugs.
  Verify via `pnpm --filter @workspace/character-viewer run typecheck` + the reconcile
  grep; the USER verifies visually.
- **AnimationPanel keys list items by `anim.file`** → no duplicate `file` within one
  rendered pack list (duplicate `name` across different packs is fine).
- **Re-uploaded packs may be duplicates.** Compare the incoming zip's file list to the
  existing pack dir; identical filename sets ⇒ already ingested, skip it.
- **Curate, don't dump.** User wants smart categorization (controller/locomotion vs
  weapon skills vs universal action), sensible names, and loop flags: hold/idle states
  `loop:true`, one-shot attacks/transitions `loop:false`.
