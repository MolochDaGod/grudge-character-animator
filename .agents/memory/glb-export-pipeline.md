---
name: GLB character export pipeline
description: Headless Node three→GLB pipeline gotchas, the HYBRID layout, and the input-only validator/gitignore contract.
---

# GLB character asset pipeline (scripts/src/lib/glb + export-*/validate-glb-catalog)

HYBRID strategy: shared anim-bank GLB (clips only, no geometry) + per-race base GLB +
gear-part GLBs + on-demand "flatten a GRUDGE spec → one standalone GLB". Pure-Node
export (three GLTFExporter → gltf-transform), reusing character-kit's runtime compose
path (`normalizeCharacterGroup` + `applyGearPreset`) so baked output matches the lab/game.

## Non-obvious gotchas (cost real time to discover)

- **GLTFExporter binary path needs a `FileReader` polyfill in Node.** Its GLB writer packs
  bytes through a browser `FileReader`/`Blob`; `Blob` exists in Node 24 but `FileReader`
  does not. A ~15-line bridge over `Blob.arrayBuffer()` (readAsArrayBuffer/readAsDataURL)
  is enough. Without it the binary export throws.
- **Texture must be flipped vertically (`sharp().flip()`) on export.** glTF samples with
  `flipY=false` but the asset pack's atlases/UVs were authored for `flipY=true`. Flip the
  image bytes to preserve appearance. **Why:** visual correctness is UNVERIFIABLE in the
  headless sandbox (no GPU) — this is a documented assumption, re-check on a real GPU client.
- **Export with a plain map-less `MeshStandardMaterial`, attach the texture later via
  gltf-transform.** Keeps GLTFExporter from touching canvas/DOM. The material is named
  (`body_atlas`) so the gltf-transform step can find + texture it.
- **Strip lights/cameras before export.** FBX root carries an AmbientLight; GLTFExporter
  warns + skips them — remove for a clean export.

## Validator + gitignore contract

- Generated GLBs live under `artifacts/character-viewer/public/models-glb/` and are
  **gitignored** (reproducible from committed FBX/clips via the export-* scripts; ~18MB+).
- `validate-glb-catalog` therefore checks **INPUTS, not outputs**: spec→kit map coverage,
  race FBX/texture on disk, every baked clip the pipeline bakes. Plus an *optional*
  staleness check that only runs when a local `glb-manifest.json` exists. **Why:** a fresh
  CI checkout has no GLBs, so an output-existence gate would always fail; input coverage is
  the meaningful, CI-safe contract. Wired into root `pnpm run validate`.
- `extract-glb-manifest` walks the output tree → `glb-manifest.json` (R2 key = url path,
  same convention as assets/anims; `_worker.js` + `upload-r2` DIRS extended for /models-glb/).

## Spec→kit vocabulary seam

`SPEC_RACE_TO_KIT` (EntityRaceId→RaceId: human→western-kingdoms, barbarian→barbarians,
dwarf→dwarves, elf→high-elves, orc→orcs, undead→undead) and `SPEC_CLASS_TO_PRESET`
(ClassId→PresetId: worge→unarmed, rest 1:1). Typed `Record<…>` gives compile coverage;
`ENTITY_RACE_IDS`/`ENTITY_CLASS_IDS` exported from game-content drive the runtime coverage
check so a new race/class added there fails the validator until mapped.

## Cross-tsconfig type gotcha

`res.json()` is `Promise<any>` under a DOM `lib` (character-kit's own composite config) but
`Promise<unknown>` under scripts' config → `THREE.AnimationClip.parse(json)` failed only
once scripts became the first cross-package consumer to typecheck the lib source. **Lesson:**
the first package to import a lib under a *different* tsconfig can surface latent lib type
errors that `typecheck:libs` never caught. Fix at the source with a narrow cast
(`as THREE.AnimationClipJSON`), not in the consumer.
