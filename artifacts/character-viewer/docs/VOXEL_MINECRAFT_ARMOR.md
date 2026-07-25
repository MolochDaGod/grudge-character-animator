# Voxel Minecraft armor (realistic multipack)

## Source

`D:\Games\Models\realistic_minecraft_armor.glb` (~118 MB, Sketchfab `Fin_Armor.fbx`)

## Have we integrated it?

| Step | Status |
|------|--------|
| Source located | Yes |
| Node/mesh catalog (Gold, Iron, Leather×2, Magic×2) | Yes — `src/lib/voxelMinecraftArmor.ts` |
| Multipack isolation rule | Yes — never place whole pack |
| Extract script | `scripts/extract-voxel-minecraft-armor.mjs` (stage only; shared textures keep size high) |
| Per-set production GLBs on R2 | **Not yet** — need meshopt + texture atlas split before R2 |
| Runtime equip path | **Preferred:** load multipack once → clone **nodeName** (Gold/Iron/…) — same as nature multipacks |
| Runtime equip on voxel body | **Partial** — catalog ready; wire equip on explorer/voxel body next |

## Sets (from GLB JSON)

| Id | Node | Tier |
|----|------|------|
| leather_1 | Leather_1 | 1 |
| leather_2 | Leather_2 | 1 |
| iron | Iron | 2 |
| gold | Gold | 3 |
| magic_1 | Magic_1 | 4 |
| magic_2 | Magic_2 | 5 |

**Props only (not equip):** `Stand`, `Font`

## Best practices

1. **Isolate** by `nodeName` — same as nature multipacks.
2. **Compress** before CDN: meshopt or Draco (118 MB → target &lt; 5–15 MB / set).
3. **SI scale** vs voxel player 1.8 m.
4. **CDN path:** `assets.grudge-studio.com/models/voxel/armor/sets/{id}.glb`
5. Do **not** commit the 118 MB source to git — stage under `public/assets/voxel/armor/` locally only.

## Commands

```bash
# Stage + extract (install gltf-transform first for real extracts)
cd artifacts/character-viewer
pnpm add -D @gltf-transform/core @gltf-transform/functions
node scripts/extract-voxel-minecraft-armor.mjs

# Optimize one set
npx @gltf-transform/cli optimize public/assets/voxel/armor/sets/iron.glb public/assets/voxel/armor/sets/iron.opt.glb

# Upload
npx wrangler r2 object put grudge-assets/models/voxel/armor/sets/iron.glb --file=... --remote
```

## Foundry voxel hub

`?era=voxel` → full-bleed **EraFourSlotScene** (4-character party), not Warlords airship.
