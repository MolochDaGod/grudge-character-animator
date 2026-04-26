# Workspace

## Overview

pnpm workspace monorepo using TypeScript. MMO Character Viewer for TOON_RTS characters with Mixamo FBX animation retargeting, React Three Fiber, and Three.js.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **3D Engine**: Three.js + React Three Fiber (R3F) + Drei

## Artifacts

### `character-viewer` (port 24811, path `/`)
- Barbarian character viewer with Mixamo FBX retargeting
- R3F Canvas with OrbitControls, Grid, HDR Environment (Poly Haven "Approaching Storm")
- **DQS (Dual Quaternion Skinning)** — GLSL shader injection via `onBeforeCompile` eliminating candy-wrapper joint artifacts (Kavan 2008 / skinning.org)
- **Postprocessing pipeline**: SMAA + SSAO + Bloom + Vignette via `@react-three/postprocessing`
- **PBR materials**: MeshStandardMaterial (roughness/metalness) with shadow-side back-face, envMapIntensity
- Animation system: Locomotion Pack, Action Pack, Weapon Packs (Sword & Shield, Magic, Rifle, Pistol, Longbow)
- Mesh visibility toggle (show/hide baked-in equipment per mesh name)
- Zustand state management
- Speed control, skeleton overlay, wireframe toggle

### `api-server` (port 8080, paths `/api`)
- Express 5 REST API (currently minimal, for future character/inventory APIs)

## Animation Packs (extracted to `attached_assets/extracted/`)
- `locomotion/` — Standard locomotion (idle, walk, run, jump, strafes, turns)
- `action/` — Action pack (idle, walk, run, jump, fall, landing, sneaking)
- `sword_shield/` — Sword & Shield combat (idle, run, attack x4, block, draw/sheath, death)
- `magic/` — Magic Staff (idle, walk, run, 1H attack, 2H AoE, death)
- `rifle/` — Rifle locomotion (idle, aim, crouch, run 8-dir, death)
- `pistol/` — Pistol locomotion (idle, walk, run, jump, strafe, kneel)
- `longbow/` — Longbow locomotion (idle, walk/run 4-dir, turn)

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally
- `pnpm --filter @workspace/character-viewer run dev` — run character viewer locally

## Planned Characters (future)
- Barbarian (done) — `BRB_Characters.fbx`
- Orc
- Undead
- Western Kingdoms (Human)
- Elf
- Dwarf

## Mesh Catalog (BRB_Characters.fbx — confirmed from browser)

### Skinned Meshes (SkinnedMesh, deformed by skeleton)
- **Head A–J** (10 variants): bare, horned, skull cap, plate visor, open face, full helm, winged, barbute, great helm, crown
- **Body A–H** (8 variants): leather, chainmail, plate light/mid/heavy, warlord, berserker, titan
- **Arms A–C** (3 variants): bare, bracers, gauntlets
- **Legs A–C** (3 variants): cloth, leather, plate
- **Shoulders A–C** (3 variants): light, medium, heavy

### Static Meshes (Mesh, rigid props attached to bones)
- **Shields A–D**: round, kite, tower, buckler
- **Axes A–C**: hand axe, war axe, great axe
- **Swords A–B**: short, long
- **Hammers A–B**: mace, war hammer
- **Staffs A–C**: light, orb, gnarled
- **Bow, Spear, Dagger**
- **Extras**: bag/satchel, quiver, wood prop

### Default Preset
Body A, Head A, Arms A, Legs A, Shoulders A, Axe A (all others hidden)

## Architecture Notes
- **FBX file serving**: Symlinks in `artifacts/character-viewer/public/` point to `attached_assets/`
  - `/models/barbarian.fbx` → symlink to `attached_assets/BRB_Characters_*.fbx`
  - `/anims/` → symlink to `attached_assets/extracted/`
  - Served directly by Vite dev server (public directory)
- **Loaders**: `three/examples/jsm/loaders/FBXLoader.js` (+ GLTFLoader, OBJLoader available)
- **Retargeting**: bone name matching (exact → clean name → fuzzy prefix/suffix match) against target skeleton
- **Animation blending**: fadeOut/fadeIn 0.25s crossfade between clips
- **Weapon packs**: Override the base locomotion controller when active
- **Vite + drei**: All optional peer deps of @react-three/drei v10 are installed in character-viewer:
  `three-stdlib`, `maath`, `troika-three-text`, `troika-worker-utils`, `troika-three-utils`,
  `webgl-sdf-generator`, `bidi-js`, `three-mesh-bvh`, `detect-gpu`, `tunnel-rat`, `meshline`,
  `@use-gesture/react`, `@use-gesture/core`, `stats-gl`, `stats.js`, `hls.js`, `@monogrid/gainmap-js`,
  `@mediapipe/tasks-vision`, `camera-controls`, `potpack`, `fflate`, `suspend-react`, `its-fine`,
  `react-use-measure`, `scheduler`, `@babel/runtime`, `regexparam`, `use-sync-external-store`
