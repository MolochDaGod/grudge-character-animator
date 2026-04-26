# Workspace

## Overview

pnpm workspace monorepo using TypeScript. MMO Toon RTS Character Viewer for all 6 races from the Toon_RTS asset pack — Barbarians, Dwarves, High Elves (+ Dark/Wood), Orcs, Undead, Western Kingdoms — using React Three Fiber, Three.js, TGA texture loading, and Mixamo animation retargeting onto Bip001 skeletons.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **Build**: esbuild (CJS bundle)
- **3D Engine**: Three.js r184 + React Three Fiber v9 + Drei v10

## Artifacts

### `character-viewer` (port 24811, path `/`)
- **Race selector**: 6 race buttons in header (Barbarians, Dwarves, High Elves, Orcs, Undead, W. Kingdoms)
- **Texture variant switcher**: "Skin:" buttons per race (e.g. Default/Brown for Barbarians; 7 variants for Elves; 6 for Orcs/WK)
- **Loader**: TGALoader for `.tga` textures, FBXLoader for `.FBX` models — loaded in parallel
- **Materials**: `MeshLambertMaterial` (toon/flat: no specular, no gloss — matches Unity `.mat` data sheets)
- **Auto-scale**: fits model to ~2-unit bounding box, sits on y=0
- **Rotation**: `fbx.rotation.y = Math.PI / 2` so character faces camera
- **Texture hot-swap**: switching skin variants swaps texture on existing model without reloading FBX
- **Mesh panel**: lists all mesh names from the loaded FBX for visibility toggling
- **Animation system**: Locomotion/Action/Weapon packs, Mixamo → Bip001 bone retargeting
- **Controls**: speed slider, skeleton overlay toggle, wireframe toggle
- **State**: Zustand store (`useCharacterStore`) — selectedRace, selectedTextureUrl, hiddenMeshes, etc.

### `api-server` (port 8080, paths `/api`)
- Express 5 REST API (currently minimal, for future character/inventory APIs)

## Asset Organization

All assets live under `artifacts/character-viewer/public/assets/` organized by race:

```
public/assets/
  manifest.json               ← full asset index (models, textures, materials, animations per race)
  barbarians/
    models/characters/        ← BRB_Characters_customizable.FBX
    models/cavalry/           ← BRB_Cavalry_customizable.FBX
    models/equipment/         ← BRB_bag, BRB_weapon_* (4 weapons)
    textures/                 ← BRB_StandardUnits_texture.tga, BRB_Standard_Units_brown.tga
    materials/                ← BRB_Standard_Units.mat, BRB_Units_brown.mat  (Unity data sheets)
    animations/characters/    ← BRB_mage_11_cast_B, BRB_spearman_07_attack
  dwarves/
    models/characters/        ← DWF_Characters_customizable.FBX
    models/cavalry/           ← DWF_Cavalry_customizable.FBX
    textures/                 ← DWF_Standard_Units.tga, DWF_Units_Brown.tga
    materials/                ← DWF_Standard_Units.mat, DWF_Units_Brown.mat
    animations/characters/    ← idle, run, run diagonal x2, run Reverse, worker attack, worker death
    animations/cavalry/       ← idle, run, death_B
  elves/
    models/characters/        ← ELF_Characters_customizable.FBX
    models/cavalry/           ← ELF_Cavalry_customizable.FBX
    models/siege/             ← ELF_BoltThrower.FBX
    models/equipment/         ← ELF_bolt, ELF_weapon_spear, ELF_weapon_staff_C
    textures/                 ← HighElves, DarkElves, WoodElves + Blue/Green/Red/Brown variants
    materials/                ← HighElf, DarkElf, WoodElf .mat files
    animations/cavalry/       ← cavalry_mage attack, cavalry_spear x4
    animations/siege/         ← boltthrower idle/move/attack/death
  orcs/
    models/characters/        ← ORC_Characters_Customizable.FBX
    models/cavalry/           ← ORC_Cavalry_Customizable.FBX
    models/siege/             ← ORC_Catapult.FBX
    models/equipment/         ← ORC_Shield_D, ORC_weapon_Axe_A, ORC_weapon_staff_B
    textures/                 ← default + black/blue/brown/green/red + ORC_Wolf_texture_A
    materials/                ← ORC_Standard_Units.mat, ORC_Wolf_A.mat
    animations/characters/    ← worker_12_working_A
    animations/cavalry/       ← idle, run, death_B
    animations/siege/         ← catapult idle/move/attack/death
  undead/
    models/characters/        ← UD_Characters_customizable.FBX
    models/cavalry/           ← UD_Cavalry_customizable.FBX
    models/equipment/         ← UD_Shield_C, UD_weapon_Spear, UD_weapon_staff_B, UD_weapon_Sword_C
    textures/                 ← UD_Standard_Units.tga, UD_Standard_Units_brown.tga
    materials/                ← UD_Standard_Units.mat, UD_Units_Brown.mat
  western-kingdoms/
    models/characters/        ← WK_Characters_customizable.FBX
    models/cavalry/           ← WK_Cavalry_customizable.FBX
    models/siege/             ← WK_Catapult.FBX
    models/equipment/         ← WK_weapon_staff_B, WK_weapon_sword_A
    textures/                 ← default + black/blue/brown/green/red/white + WK_Horse_A
    materials/                ← WK_Standard_Units.mat, WK_Horse_A.mat
    animations/cavalry/       ← idle, run, death_B
    animations/siege/         ← catapult idle/move/attack/death
```

## Key Source Files

- `src/types/races.ts` — RACES array: 6 races with modelUrl, textureUrl, textureVariants[]
- `src/components/viewer/Scene.tsx` — TGALoader + FBXLoader, MeshLambertMaterial, auto-scale, rotation fix, texture hot-swap
- `src/hooks/useCharacterStore.ts` — Zustand store: selectedRace, selectedTextureUrl, hiddenMeshes, etc.
- `src/pages/ViewerPage.tsx` — race selector + texture variant buttons in header
- `src/components/viewer/MeshPanel.tsx` — mesh visibility toggles from loaded FBX
- `src/components/viewer/AnimationLoader.tsx` — Mixamo → Bip001 retargeting
- `public/assets/manifest.json` — full structured index of all race assets

## Material Spec (from Unity .mat data sheets)

All Toon_RTS materials use Unity Standard shader with:
- `_Glossiness: 0` — no gloss
- `_Metallic: 0` — not metallic
- `_SpecularHighlights: 0` — off
- `_Color: white (1,1,1,1)` — texture drives all color
→ Three.js equivalent: `MeshLambertMaterial({ map: texture, color: 0xffffff })`

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-server run dev` — run API server locally
- `pnpm --filter @workspace/character-viewer run dev` — run character viewer locally

## Mesh Catalog (BRB_Characters_customizable.FBX)

### Skinned Meshes (deformed by Bip001 skeleton)
- **Head A–J** (10 variants): bare, horned, skull cap, plate visor, open face, full helm, winged, barbute, great helm, crown
- **Body A–H** (8 variants): leather, chainmail, plate light/mid/heavy, warlord, berserker, titan
- **Arms A–C** (3 variants): bare, bracers, gauntlets
- **Legs A–C** (3 variants): cloth, leather, plate
- **Shoulders A–C** (3 variants): light, medium, heavy

### Static Meshes (rigid props attached to bones)
- **Shields A–D**: round, kite, tower, buckler
- **Axes A–C**: hand axe, war axe, great axe
- **Swords A–B**: short, long
- **Hammers A–B**: mace, war hammer
- **Staffs A–C**: light, orb, gnarled
- **Bow, Spear, Dagger**
- **Extras**: bag/satchel, quiver, wood prop
