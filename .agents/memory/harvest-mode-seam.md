---
name: Harvest mode tool/gather seam
description: How harvest tools + gather anims are wired across both apps, and where the inert asset seam lives.
---

Harvest mode (tools + gather nodes) is data-driven from `@workspace/game-content` `tools.ts`
(`HARVEST_TOOLS`, `BARE_HAND_TOOL`, `HARVEST_TOOLS_WITH_HAND`, `HARVEST_NODE_KINDS`,
`nodesForTool`/`toolForNode`, `TOOL_CYCLE_ORDER`). Both grudge-game and character-viewer read
this one source — never duplicate the tool/node lists in an app.

**Inert asset seam:** real pickaxe/sickle/hoe/fishing meshes + gather animation clips are NOT in
any current pack. Every tool def carries `awaitingAsset: true` (bare hands = false) and a `glyph`
placeholder. UI surfaces an "awaiting asset" badge; nothing tries to load a tool mesh.

**Why:** the asset pack only has village props, no tool meshes; the user ships them later.

**How to apply when assets arrive:**
- character-viewer seam is `src/types/harvestTools.ts` → `GATHER_CLIP_FOR_KEY` (gather `animKey` →
  existing viewer clip name) and `gatherClipForTool()`. Swap the placeholder clip names for the
  real ones; set tool `model` + flip `awaitingAsset` in game-content. No other viewer code changes.
- Viewer store: `activeHarvestTool` + `setHarvestTool`/`cycleHarvestTool` mirror the standalone-weapon
  pattern; entering the `harvest` stance (or selecting a tool while in it) sets `currentAnim` to the
  placeholder gather clip. Tool MESH equip stays inert.
- The existing Scene stow effect already force-stows the weapon when `stanceMode !== "combat"`.
