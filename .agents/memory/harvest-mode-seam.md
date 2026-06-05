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
nothing (`node.hide`/`node.carcass` don't exist in the catalog yet → empty list, UI shows "no
catalogued nodes").

**No emoji rule:** NEVER render `.glyph` fields. Tools/nodes resolve to lucide / react-icons via
`harvestToolIcon` + `harvestNodeIcon` in each app's icon module (CV `selectorIcons.tsx`, GG
`itemIcons.tsx`). GOTCHA: CV `harvestToolIcon(id: string)` takes the ID; GG
`harvestToolIcon(tool: HarvestToolDef)` takes the OBJECT.

**Inert asset seam:** real tool meshes + gather animation clips are NOT in any current pack. The
viewer swap point is `src/types/harvestTools.ts` → `GATHER_CLIP_FOR_KEY` (gather `animKey` →
existing viewer clip) and `gatherClipForTool()`. Swap placeholder clip names for real ones when
assets ship; nothing tries to load a tool mesh today. Scene stow effect already force-stows the
weapon when `stanceMode !== "combat"`.
