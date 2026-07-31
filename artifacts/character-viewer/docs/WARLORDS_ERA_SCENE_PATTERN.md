# Warlords era scene pattern — one done right

**Goal:** Complete **one** era scene (Warlords / The Grudge airship) so every later era copies the same pattern for **scene open**, **Forge automation**, **DB share**, **UUID**, **prefabs**, **HUDs**, and **asset deploy**.

**Live surfaces**

| Role | URL |
|------|-----|
| Hub 4-slot cinema | `https://character.grudge-studio.com/?era=warlords` |
| Create | `https://character.grudge-studio.com/foundry?era=warlords` |
| **Open as scene** | `https://character.grudge-studio.com/scene/warlords` |
| Scene embed | `…/scene/warlords?embed=1` |
| Client mirror | `https://client.grudge-studio.com/heroes` |
| Forge editor | `https://forge.grudge-studio.com` |

Code SSOT: `src/lib/eraScenePattern.ts` · runtime `window.__GRUDGE_ERA_SCENE__` on scene page.

---

## 1. Pattern layers (memorize)

```
┌─────────────────────────────────────────────────────────────┐
│  HUD (4 circles) · SSO · play handoff (characterId UUID)    │
├─────────────────────────────────────────────────────────────┤
│  SCENE RUNTIME — WarlordsAirshipCinema                      │
│   drone cam · post · fans · path graph · grudge6 loco       │
├─────────────────────────────────────────────────────────────┤
│  CHARACTERS — Railway UUID · era=warlords · grudge6 kits    │
├─────────────────────────────────────────────────────────────┤
│  ASSETS — R2 CDN baked GLB/WebP · ObjectStore JSON defs     │
├─────────────────────────────────────────────────────────────┤
│  FORGE — import → convert → quality gates → R2 → bind scene │
└─────────────────────────────────────────────────────────────┘
```

---

## 2. Open as scene (must never regress)

| Mode | How |
|------|-----|
| Full product hub | `/` + era |
| Create | `/foundry` |
| **Scene only** | `/scene/warlords` or `?scene=1` |
| Embed / iframe | `/scene/warlords?embed=1` (minimal chrome) |
| Studio chrome | `?studio=1` |

Scene mode still loads Railway roster when signed in, still pathfinds, still uses top circles for select/create.

---

## 3. Forge editor — automate & streamline

**Forge is not a second asset authority.** It converts and binds assets that ship to CDN.

### Streamlined pipeline (automation checklist)

| # | Step | Tool | Output |
|---|------|------|--------|
| 1 | Import FBX/GLB/ZIP | Forge drop zone / `assetConverter` | Editor mesh |
| 2 | Bake meshopt + WebP | `grudge-asset-convert` / in-editor convert | Production GLB |
| 3 | Quality gates | SI 1.8 m, sRGB, idle/walk, feet, shadows | `.meta.json` |
| 4 | UUID register | ObjectStore / D1 asset index | Stable asset id |
| 5 | Upload R2 | wrangler / upload-pack | `assets.grudge-studio.com/...` |
| 6 | Bind era scene | Foundry slot / `.gfscene` entity | Spawnable prefab |
| 7 | HUD + handoff | 4 circles · Railway character UUID | Play destinations |

**Access to baked resources**

| Kind | Where |
|------|--------|
| Race kits grudge6 | `/assets/{race}/models/...` + CDN `models/grudge6/` |
| Env airship | `models/warlords/foundry/warlords_crew_scene.glb` |
| Anims baked | `/anims/baked` / CDN packs |
| Icons / HUD art | ObjectStore + R2 icons |
| Definitions | ObjectStore `master-*.json` |

**Forge open Warlords template**

1. Open `https://forge.grudge-studio.com`  
2. Import env GLB from CDN key above  
3. Or open scene handoff JSON from Foundry `window.__GRUDGE_ERA_SCENE__` / `warlordsSceneDescriptor()`  
4. Place prefabs on deck anchors (mesh names in `eraScenePattern.deckMeshes`)  

Parity SSOT for editor architecture: `Grudge-Studio-Forge/docs/THREEJS_EDITOR_PARITY.md`.

---

## 4. Database share

| Data | Authority |
|------|-----------|
| Player characters | **Railway** `characters.id` UUID |
| Era tag | `warlords` |
| Account | `grudge_id` |
| Item/recipe defs | ObjectStore (shared, not per-player) |
| Binary meshes | R2 CDN |
| LocalStorage | Active character handoff only |

Share between Foundry ↔ client ↔ Open: **same UUID** + Bearer JWT + era query.

---

## 5. Prefab quality (game-ready)

Every Warlords hero / prop that ships must satisfy:

- `uuid_stable`
- `si_height_1_8m`
- `srgb_maps`
- `loco_idle_walk`
- `root_motion_stripped`
- `feet_grounded`
- `shadows_cast_receive`
- `era_tag_warlords`
- `cdn_or_pages_url`

---

## 6. HUD contract

| Element | Rule |
|---------|------|
| Top 4 circles | Only select / create UI |
| Empty + | → Foundry create `slot=N` |
| Filled | Select · show name/level/uuid prefix |
| Enter play | `characterId` + `from=gcs` + dest |
| Scene embed | Hide product chrome; keep circles if not embed |

---

## 7. Deployment

| Surface | Host | Artifact |
|---------|------|----------|
| Foundry / scene | CF Pages `toon-rts-character-viewer` | character-viewer dist |
| Client heroes | Vercel `grudge-builder` | client SPA |
| Assets | R2 `assets.grudge-studio.com` | GLB/WebP |
| API | Railway | characters/account |
| Forge | forge.grudge-studio.com | game-forge SPA |

---

## 8. Copy this pattern for the next era

1. Fork `eraScenePattern` constants (scene id, glb, race kits, deck graph).  
2. New cinema component or config-driven airship/plate.  
3. Same 4-slot hub + Railway era filter.  
4. Same prefab gates + Forge pipeline.  
5. Same `/scene/{era}` open route.  

**Do not invent a second DB or second asset host.**
