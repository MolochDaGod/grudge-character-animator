---
name: Harvest mode tool/gather seam
description: How the curated harvest loadout + gather anims are wired across both apps, and where the inert asset seam lives.
---

The player-facing HARVEST LOADOUT is a CURATED list defined LOCALLY in each app, NOT read wholesale
from `@workspace/game-content`. The game design loadout = **Bare Hands, Skinning Knife, Hoe,
Watering Can** (Pickaxe / Felling Axe / Sickle are intentionally DROPPED from the loadout even
though they still exist in game-content `HARVEST_TOOLS`).

- character-viewer: `src/types/harvestTools.ts` → `HARVEST_LOADOUT`, `HARVEST_LOADOUT_BY_ID`,
  `harvestToolById()`, `HARVEST_CYCLE_ORDER` (knife/hoe/watering — excludes bare hands),
  `loadoutNodesForTool()`.
- grudge-game: `src/lib/harvestLoadout.ts` (same export surface). `BARE_HAND_TOOL` is NOT
  re-exported here — import it from `@workspace/game-content` directly.

**Why local, not game-content:** `lib/game-content/*` is READ-ONLY and still carries the full
tool set; the curated subset + node overrides are an app-level product decision. game-content stays
the superset truth.

**Node overrides:** bare hands gather `node.fiber`/`node.herb`/`node.crop`; skinning knife gathers
flora + leathers (`node.fiber`/`node.herb`/`node.hide`). `node.hide` ("Beast Carcass" → "Hide &
Meat") now lives in the game-content node catalog with `tool: "tool.knife"`. Because `tool.knife`
is app-local (not in shared `HARVEST_TOOLS`), shared `toolForNode("node.hide")` falls back to bare
hands by design — apps resolve the knife via the curated loadout, so this is harmless. New node
needs a lucide icon mapping in BOTH icon modules (`node.hide` → `Beef`) or it shows the fallback leaf.

**No emoji rule:** NEVER render `.glyph` fields. Tools/nodes resolve to lucide / react-icons via
`harvestToolIcon` + `harvestNodeIcon` in each app's icon module (CV `selectorIcons.tsx`, GG
`itemIcons.tsx`). GOTCHA: CV `harvestToolIcon(id: string)` takes the ID; GG
`harvestToolIcon(tool: HarvestToolDef)` takes the OBJECT.

**Gather-clip seam (still inert):** real gather ANIMATION clips are NOT in any current pack. The
viewer swap point is `src/types/harvestTools.ts` → `GATHER_CLIP_FOR_KEY` (gather `animKey` →
existing viewer clip) and `gatherClipForTool()`. Swap placeholder clip names for real ones when
clips ship. Scene stow effect already force-stows the weapon when `stanceMode !== "combat"`.

**Tool MESHES are now LIVE (fishing rod = first real one):** a tool with a `model` + `awaitingAsset:false`
in game-content `tools.ts` (e.g. `tool.fishingrod` → `tools/fishing-rod/FishingRod_A.glb`) renders.
Pipeline: `src/utils/toolMesh.ts` (GLB load/cache + `fitToolForHand` cancels bone world-scale,
fits ~1.3u + MeshPhong toon profile + `disposeToolClone`); Scene has a dedicated useEffect
(deps `[modelObj, activeHarvestTool, stanceMode]`, ref `toolClonesRef`) that sockets the mesh to a
hand bone ONLY in `harvest` stance (no weapon clash since weapons stow out of combat). To add the
next tool mesh: drop a GLB + set `model`/`awaitingAsset:false` — no Scene change needed.
