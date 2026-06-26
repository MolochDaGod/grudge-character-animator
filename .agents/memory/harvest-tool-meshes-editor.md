---
name: Harvest tool meshes + /game/harvest editor
description: Where harvest tool meshes come from, how the tool editor authors grips, and what reads the saved transforms
---

# Harvest tool meshes & the /game/harvest tool editor

## Mesh source
- Real per-tool hand meshes are extracted from the attached `lowpoly_village_tools_set`
  GLB pack — it is the only attached pack with cleanly named nodes, each tool node
  owning exactly ONE mesh child. Other attached packs are merged/unnamed and useless
  per-tool.
- `scripts/src/split-tool-pack.mts` (gltf-transform) keeps one named node, bakes its
  world matrix, centers, prunes/dedups, and writes
  `artifacts/character-viewer/public/assets/tools/<id>/<id>.glb`. Re-run via
  `pnpm --filter @workspace/scripts run split-tool-pack`. Note the source pack node
  name "scythce" (sic) → maps to `scythe`, and "claw hammer" → `hammer`.
- `public/assets` is TRACKED (only `models-glb` is gitignored), so committed tool GLBs
  serve same-origin in dev (grudge-game dev asset base = "" → character-viewer serves
  `/assets/...` through the proxy). For DEPLOY they must be pushed to R2 (`upload-r2`,
  DIRS includes `assets`) or they 404 against the R2 asset host.

## Default grips
- `DEFAULT_TOOL_GRIPS` / `defaultGripFor(toolId)` in grudge-game `harvestLoadout.ts` are
  the editor's no-record fallback. They are NOT verifiable in this sandbox — WebGL needs
  a real GPU. They are deliberately sane *starting points*; the user fine-tunes with the
  in-editor gizmo and saves per tool+pose.
- **Why:** `fitToolForHand` only centers + scales-to-longest-axis; it does not reorient,
  and hand-bone local axes differ per skeleton, so exact grips can't be computed blind.

## What consumes the saved transforms
- `harvest_transforms` (DB, via `useListHarvestTransforms`/upsert/delete) is currently
  read ONLY by the `/game/harvest` Tool Editor itself — the in-world harvest rig does
  not yet apply authored grips. If/when the world rig equips tools, point it at the same
  table + `defaultGripFor` fallback so authored and in-game grips match.

## Editor capabilities (HarvestEditor.tsx)
- drei `<TransformControls>` gizmo (select/translate/rotate/scale) targets the attached
  tool clone; reads back into editor state as position + degrees + scale factor. The
  apply-state→clone effect is skipped while `draggingRef` is set so the gizmo is
  authoritative during a drag. OrbitControls uses `makeDefault` so the gizmo auto-disables
  orbit while dragging.
- Import GLB: file → object URL → `loadToolSource`/`fitToolForHand` attaches it as the
  live tool for grip authoring (revoke the old object URL on change). Grip still saves to
  the currently-selected tool+pose.
- Play/Pause: the baked harvest clip is loaded once and toggled via `action.paused`
  (default paused = held frame); `mixer.update` runs every frame so the frozen pose still
  applies.
