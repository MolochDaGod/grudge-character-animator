# Warlords Era 4-Character Scene — Production SSOT

**Live:** `https://character.grudge-studio.com/?era=warlords`  
**Scene:** `https://character.grudge-studio.com/scene/warlords`  
**Deploy:** CF Pages `toon-rts-character-viewer`

## Source of truth

| Input | Path |
|-------|------|
| Three.js editor project | `D:\Games\Models\project (4).json` |
| Mesh binary (islands + ship) | `D:\Games\Models\scene (4).glb` |
| **Camera SSOT** | `project (4).json` → `camera` / `PerspectiveCamera.json` |
| Runtime lock | `warlordsEra/ssot_project4Camera.ts` |
| Bake script | `scripts/bake-warlords-era-scene.mjs` |

## Baked assets (Pages, under 25 MiB)

| Asset | URL |
|-------|-----|
| Environment GLB | `/assets/world/airship/warlords_era_scene.glb` (~20 MB) |
| Alias | `/assets/world/airship/warlords_crew_scene.glb` |
| Manifest | `/assets/world/airship/warlords_era_manifest.json` |

## Runtime (clean stack)

```
warlordsEra/WarlordsEraCinema.tsx
  ├─ loadWarlordsEraEnv.ts     env GLB + deck anchors + SI fit
  ├─ layers.ts                 env / colliders / characters / vfx
  ├─ deck/DeckCollision.ts     three-mesh-bvh + merged FootIK collider
  ├─ airshipMeshMotion.ts      fans ONLY
  ├─ foundryCrewLoader.ts      4-slot grudge6 heroes
  ├─ pirateLords + mixamoMotionPack + FootIK
  ├─ DeckCrewAI                pathfinding graph
  ├─ droneCamera               NEAR↔FAR cinema
  └─ FoundryCombatHud          Danger Room frames + skills
```

## Layers

| Bit | Name | Purpose |
|-----|------|---------|
| 0 | environment | Ship + islands + sky |
| 1 | colliders | Invisible BVH / helpers (camera off) |
| 2 | characters | Heroes + pirate lords |
| 3 | vfx | Future skill VFX |
| 4 | uiHelpers | Debug only |

## Deck anchors (mesh names)

| Id | Mesh |
|----|------|
| wheel | Cube063_65 |
| stairsA | Cube012_8 |
| stairsB | Cube001_9 |
| deckToWheel | Cube029_30 |
| stairsMid | Cube011_7 |
| captainEntry | Cube005_2 |

## Re-bake + deploy

```bash
cd artifacts/character-viewer
node scripts/bake-warlords-era-scene.mjs
npm run build
npx wrangler pages deploy dist/public --project-name toon-rts-character-viewer --commit-dirty=true
```
