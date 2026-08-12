# Three.js — AnimationMixer · shake · terrain deploy (Foundry / fleet)

**Live hub:** `https://character.grudge-studio.com/?era=warlords`  
**Deck SSOT:** `openerDeckMeshSsot.ts` · `openerDeckPathAI.ts` · `FloatingIslandsCinema.tsx`  
**Hero SSOT:** `lib/character-kit` `deployGrudge6` · **one** `AnimationMixer` per body  

---

## 1. AnimationMixer law (no shake)

| Rule | Practice |
|------|----------|
| **One mixer per skeleton** | Never attach a second `AnimationMixer` to the same `SkinnedMesh` / kit root |
| **Rotation-only clips** | Strip **all** `.position` and `.scale` tracks on grounded heroes |
| **Baked packs** | `loadBakedClip` → `toRotationOnlyClip` (Bip001 JSON under Open / CDN) |
| **Embedded fallback** | `stripRootMotion` on deploy — same strip |
| **Gait switch** | Weight fade / `fadeIn`·`fadeOut` once when mode changes — **not** every frame |
| **Update order** | Locomotion writes **outer** `Group.position` → then **one** `mixer.update(dt)` |
| **Never** | Write `model.position` from both AI and hip tracks · `skeleton.pose()` multi-call · Mixamo on Bip001 |
| **Foot IK** | Optional; if used: before mixer → mixer → after mixer (see `LordFootIk.ts`) — **not** on Foundry deck agents by default |

### Shake checklist (debug)

```
[ ] Only one mixer.update per hero per frame
[ ] Clip tracks have zero .position (console: clip.tracks.filter(t => t.name.includes('position')))
[ ] Hero root is deploy outer group; bones only driven by mixer
[ ] Deck Y sample hits hull (Object_4), not railing/stairs flicker
[ ] Y smoothed or delta-clamped (sampleShipDeckY + path AI)
[ ] OrbitControls not fighting a second camera writer
```

### Deploy helper

```ts
const d = await deployGrudge6({ raceId, meshIds, loadAnimPack: true, … });
// d.mixer — sole mixer
// d.root  — outer group (place this on deck)
setDeployedGait(d, "walk" | "idle"); // once when gait changes
// tick:
d.root.position.copy(worldFeet);
d.mixer.update(dt);
```

---

## 2. Foundry deck plant (hub)

| Step | API |
|------|-----|
| Load | `opener-scene.glb` |
| SI | `fitOpenerSceneByStairs` — stairs `Object_6` → **2.0 m** |
| Anchors | `buildOpenerDeckAnchors` — exact mesh names |
| Path | Graph BFS `pathOnDeck` + `updateOpenerCrewAgent` |
| Y | `sampleShipDeckY(ray, hull, x, z, fromY, deckY)` |
| Clamp | `clampToOpenerShip` |
| Mesh | `loadFoundryCrewHero` → `deployGrudge6` only |

**Stairs / hull IDs:** `Object_6` · `Object_4` (exact match, never substring).

---

## 3. Terrain / world deploy best practices

| Layer | Production practice |
|-------|---------------------|
| **Units** | 1 unit = 1 m SI |
| **Height** | Sector heightmap / heightfield / GLB surface — one SSOT sampler for feet + path |
| **Physics** | Rapier fixed terrain (trimesh/heightfield); CCT capsule for player only |
| **Raycast plant** | Down-ray from feet+ε; prefer horizontal faces; clamp ΔY per frame |
| **Characters** | Never scale heroes to match terrain decade bugs; fix terrain or use SI fit once |
| **Nav** | Island play: navmesh / A*; cinema hub: **graph + clamp** (this file’s deck) |
| **Assets** | glTF Draco/Meshopt from `assets.grudge-studio.com`; convert offline |
| **Scripts (ingest)** | GrudgeBuilder `scripts/ingest-recent-downloads.mjs` tags `terrain/heightfield` |
| **Verify** | Fleet tools: `verify_mesh_scale`, `verify_character_animation`, `verify_terrain_physics` when available |

### Terrain deploy script pattern

```bash
# 1) Convert / bake terrain shell → production GLB (Blender headless or grudge-asset-convert)
# 2) Upload R2: models/maps|terrain/… 
# 3) Register D1 index if needed (assets index — not player SSOT)
# 4) Client: load GLB + build BVH / Rapier collider once
# 5) Feet: sampleHeight(x,z) same field for player + AI
# 6) Never ship raw 100× unit FBX as play terrain
```

### Anti-patterns

- Second physics engine on same body  
- Pelvis Y = 0 as “grounded”  
- Anim position tracks + root re-ground every frame  
- Full-scene Box3 plant (heroes on islands instead of deck)  
- OrbitControls writing camera during TPS combat  

---

## 4. Related code

| Concern | Path |
|---------|------|
| Deploy + strip + mixer | `lib/character-kit/src/deployGrudge6.ts` |
| Deck mesh / ray Y | `src/components/airship/openerDeckMeshSsot.ts` |
| Walk AI | `src/components/airship/openerDeckPathAI.ts` |
| Cinema tick | `src/components/airship/FloatingIslandsCinema.tsx` |
| Multiverse parity strip | `grudge-multiverse/game/characterDeploy.js` `stripPositionTracks` |
| Multiverse director | `grudge-multiverse/game/bip001Director.js` |

---

## 5. Quick test (hub)

1. Open `/?era=warlords` signed-in with 1–4 heroes  
2. Heroes walk deck without vertical flicker  
3. Select → lock idle (no double gait flip)  
4. Console: deck props line includes `stairs=Object_6` · `hull=Object_4`  
