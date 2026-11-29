# Warlords hub playground — Production SSOT

**Live hub:** `https://character.grudge-studio.com/?era=warlords`  
**Product cinema:** `FloatingIslandsCinema` (EntryPage)  
**Camera/dev tool only:** `WarlordsEraCinema` on `/scene/warlords` — **not** the product hub

## Source mesh (hard)

| Item | Path |
|------|------|
| **Author GLB** | `D:\Games\Models\scene (2).glb` |
| **Project meta** | `D:\Games\Models\project (2).json` |
| **CDN bake (R2)** | `https://assets.grudge-studio.com/assets/world/airship/warlords_era_scene.glb` (~94 MB) |
| **Bake script** | `scripts/bake-warlords-era-scene.mjs` (+ `--upload` → R2 `grudge-assets`) |

### Storage law

| What | Where |
|------|--------|
| Scene / mesh / anim **binaries** | Cloudflare **R2** → `assets.grudge-studio.com` |
| Asset **index** | Cloudflare **D1** |
| Player characters / bag / wallet | **Railway** — never R2/D1 |
| Foundry SPA code | CF Pages `toon-rts-character-viewer` |
| **Never** | Fat GLBs in **GrudgeBuilder client** `public/` |

**Forbidden on hub load:** `interdimensional_floating_islands.glb`, opener stub as primary, Meshy play heroes.

## Production systems on hub

| System | Implementation |
|--------|----------------|
| Env | CDN scene(2) only (`SCENE_URLS`) |
| Layers | `warlordsEra/layers.ts` — env / colliders / characters / vfx |
| Water / terrain tags | `userData.warlordsLayer` on Acqua / isola / sabbia / palms |
| Deck pathfinding | `openerDeckPathAI` + Object_4/Object_6 anchors |
| 4 heroes | `deployGrudge6` / `foundryCrewLoader` |
| 3 NPC pirates | `pirateLords` + deck path AI + **E talk** |
| Cape parachute | hold Space in air (`playground/capeParachute`) |
| Practice boars | `playground/playgroundFauna` on island feet |
| Production HUD | `FoundryCombatHud` (combat / harvest / skills) |
| Camera cuts UI | **Hidden** on hub; `?studio=1` or `/scene/warlords` only |

## Re-bake + deploy

```bash
cd artifacts/character-viewer
node scripts/bake-warlords-era-scene.mjs --upload   # R2 only
npx vite build --config vite.config.ts             # parks heavy public → lean Pages zip
npx wrangler pages deploy dist/public --project-name toon-rts-character-viewer --commit-dirty=true
```
