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

### `character-viewer` (port 24811)

#### GRUDGE front door (route `/` — landing) + 3D viewer (route `/viewer`)
- **SelectorPage (`/`)**: "GRUDGE Warlords" class-selector front door — race picker
  (6 races) → class picker (Mage Priest / Warrior / Ranger Scout / Worg
  Shapeshifter) → 6-tier **visual-only** skill codex (auto tier + pick-N tiers).
  Side panel shows a deterministic **GRUDGE ID** (`GRDG-XXXXXX`), the running build,
  and Randomize / Reset / "Load / Test in Scene →" actions. Theme in
  `src/styles/grudge.css` (scoped under `.grudge-root`). Data in `src/types/grudge.ts`,
  state in `src/hooks/useGrudgeStore.ts` (persists key `gw-selector-v3` + active build
  `gw-active-build-v1`).
- **Handoff to viewer**: "Load / Test in Scene" maps class → existing gear preset
  (mage→mage, warrior→warrior, ranger→ranger, **worge→warrior** graceful fallback),
  calls `setSelectedRace` + `setPendingPreset(presetId)` + `setActiveBuild`, then
  navigates to `/viewer`. `Scene` consumes `pendingPresetId` **once** on the next model
  load (applies it instead of the default "unarmed", then clears it).
- **GrudgeHud** (`src/components/viewer/GrudgeHud.tsx`): top-left viewer overlay shown
  only when a build was handed off — surfaces the GRUDGE ID and renders the picked
  skills as **trigger buttons** that fire placeholder VFX via
  `src/utils/skillFx.ts#fireSkillEffect` (the single seam for real ability VFX later;
  flashes over `[data-scene-anchor]`).
- **Skill icons**: downscaled PNGs under the `public/assets/skills/` umbrella —
  icons in `skills/skillsicons/<set>/<Name>_<n>.png` (sets: earth/fire/frost/hunter/necro),
  resolved by `iconFor(cls, skillName)` via `ICON_DIR` in `grudgeClasses.ts`. Sibling
  folders `skills/skillsanimations`, `skills/skillclass`, `skills/skilleffects` are
  reserved for scriptable prefab systems (animations / class data / effects).

#### Viewer (route `/viewer`)
- **Race selector**: 6 race buttons in header (Barbarians, Dwarves, High Elves, Orcs, Undead, W. Kingdoms)
- **Texture variant switcher**: "Skin:" buttons per race (e.g. Default/Brown for Barbarians; 7 variants for Elves; 6 for Orcs/WK)
- **Loader**: TGALoader for `.tga` textures, FBXLoader for `.FBX` models — loaded in parallel
- **Materials**: `MeshLambertMaterial` (toon/flat: no specular, no gloss — matches Unity `.mat` data sheets)
- **Auto-scale**: fits model to ~2-unit bounding box, sits on y=0. **Bbox is computed over `SkinnedMesh` body parts only** — never over static meshes (weapons, shields, extras) which can sit far off-origin in the FBX and warp the scale.
- **Rotation**: `fbx.rotation.y = Math.PI / 2` so character faces camera
- **Texture hot-swap**: switching skin variants swaps texture on existing model without reloading FBX
- **Mesh panel**: lists all mesh names from the loaded FBX for visibility toggling
- **Animation system**: Locomotion/Action/Weapon packs, Mixamo → Bip001 bone retargeting
- **Ragdoll death**: Rapier physics (`@react-three/rapier`). "Die" hands bone control from the mixer to a capsule-body + spherical-joint ragdoll built from LIVE world-space bone lengths (all 6 races, any scale); "Reset" restores the rest pose and resumes the clip. See `src/utils/ragdoll.ts`. NOTE: `@dimforge/rapier3d-compat` MUST be a direct dependency (Vite can't resolve it as a transitive dep under pnpm).
- **Controls**: speed slider, skeleton overlay toggle, wireframe toggle, Die/Reset (Physics section)
- **State**: Zustand store (`useCharacterStore`) — selectedRace, selectedTextureUrl, hiddenMeshes, etc.

### `grudge-game` (port 22711, route `/game/`)

The playable GRUDGE world (in progress). Built as a SEPARATE artifact from
`character-viewer` (which stays the asset/animation lab, untouched). Consumes the
shared `@workspace/game-content` lib so a character authored in the viewer maps 1:1
onto game systems.

- **Slice 1 — Foundation Codex (current)**: a frontend-only, dark-fantasy reference
  UI (wouter + shadcn) that browses every game system defined so far, reading
  exclusively from `@workspace/game-content`. Pages: Overview (version + deterministic
  GRUDGE ID + summary tiles + the four classes), Classes (tiered class skill trees),
  Weapons (per-weapon-type skill trees), Animations (searchable clip library by
  category), Controller (per-camera-mode keybinding tables + gamepad map + action
  bars), Harvest (tools, gather nodes, cycle order).
- **Slice 2 — 3D World prototype (route `/world`, current)**: a real R3F + Rapier
  scene (NOT a codex page) rendered fullscreen outside `AppLayout`. Lit ground +
  background, the REAL equipment-driven character (race FBX → gear preset armor
  meshes + weapon mesh, animPack → idle/run locomotion + one-shot attack anim),
  movable via WASD/arrows + on-screen Forward/Back/Left/Right pad, with switchable
  **action / mmo / rts** camera modes + on-screen camera pad (rotate/raise/zoom).
  All HUD uses lucide icons — NEVER emoji. Files in `src/pages/world/`:
  `worldStore.ts` (mutable frame-loop singletons: `moveInput`/`camHold`/`camState`/
  `attack`/`playerPos`, `resetWorldInput` called on `WorldPage` unmount so a remount
  starts clean), `worldStore.modes.ts` (`CAM_MODES` action/mmo/rts), `useWorldInput.ts`
  (WASD/arrows + Space; avoids Digit/Numpad 1-9 reserved for emotes), `CameraRig.tsx`,
  `GameCharacter.tsx`, `WorldScene.tsx`, `WorldPage.tsx`. Reads assets root-relative
  (`/assets/*`, `/anims/baked/*`) served by `character-viewer` (root) via the shared
  proxy — **`character-viewer` must be running** for `/world` to fetch models/textures/
  clips in dev. WebGL is unverifiable in the sandbox headless browser (no GPU); the
  HUD renders and the three/rapier pipeline executes — the canvas renders on a real
  GPU-backed browser.
- **Later slices** (not built yet): chunked island, harvest nodes + instancing,
  web-multiplayer.

#### Shared foundation lib (`lib/game-content/src/`)

New typed, static catalogs re-exported from `index.ts` (alongside the existing
`gameContentSchema`). These are the single source of truth shared between viewer and
game; leaf artifacts can't import each other, so shared truth lives here.

- `animations.ts` — `ANIM_LIBRARY` (clip↔stable key, grouped by `AnimCategory`),
  `ANIM_BY_KEY`, `animsByCategory`, `WEAPON_ATTACK_ANIM`.
- `classes.ts` — `ClassId` (mage/warrior/ranger/worge), `CLASSES` (tiered trees:
  level 0/1/5…, auto + pick-N), `CLASS_EFFECTS` / `CLASS_EFFECT_BY_ID`.
- `weaponSkills.ts` — `WEAPON_SKILL_TREES` per `WeaponType` (usable skills =
  class tree ∪ equipped-weapon tree).
- `controller.ts` — `CameraMode` (action/mmo/rts), `GAME_ACTIONS`, `PAD`
  (W3C standard-gamepad map), `DEFAULT_BINDINGS` per mode, `ACTION_BARS`, `bindingFor`.
- `tools.ts` — `HARVEST_TOOLS` (hand-bone socket + gather anim + node types),
  `TOOL_CYCLE_ORDER`.
- `ids.ts` — `toSlug`, `hash32`, `grudgeId` (deterministic `GRDG-XXXXXX`),
  `generateGrudgeUUID` (prefixed instance ids), `parseGrudgeUUID`.
- `entitySpec.ts` — versioned `EntitySpec` (race/class/level/weapon/ai/systems/
  faction/equipment) → `canonicalSpec`/`specGrudgeId` + portable `GRDG1.<b64url>`
  spawn code. Self-contained UTF-8 + base64url codec (no DOM/Node globals).
  `isEntitySpecShape` is the exported shape guard reused by decoders.
- `npcSpec.ts` — `NpcSpec` WRAPS an `EntitySpec` under `base` and layers world
  fields (levelMode player|vendor|invincible|trigger, faction, aggro/protect radii,
  inventory, missions, aiChat). Deterministic `npcSpecGrudgeId` + portable
  `GRDGN1.<b64url>` NPC code. **Decode (`decodeNpcCode`) validates the FULL nested
  payload** (base via `isEntitySpecShape`, faction via `ENTITY_FACTIONS`, every
  inventory/mission/aiChat element) — `make*Spec` fills defaults and will NOT reject
  garbage, so the guards must.
- `generated/heroes.seed.json` — compiler output (24 Warlords): per hero `id`,
  `name`, `title`, `raceId`, `classId`, `faction`, `stars`, `grudgeId`, `code`,
  full `spec`. Regenerate with `pnpm --filter @workspace/scripts run compile-heroes`.

#### Shared character lib (`lib/character-kit/src/`)

Framework-agnostic (three only, NO React) so the 3D world in `grudge-game` can build
the SAME equipment-driven character the viewer/lab does, without importing from the
viewer artifact (leaf artifacts can't import each other). **Dual-source duplication —
keep in lockstep:** `raceAssets.ts` (`RACE_ASSETS`, 6 races; `RaceId` uses
`"high-elves"`) mirrors `character-viewer/src/types/races.ts`; `gearPresets.ts`
(`RACE_GEAR_PRESETS`, 6×5 — mage/knight/ranger/warrior/unarmed) mirrors
`character-viewer/src/types/meshCatalog.ts`. Drift between the two sides is caught
automatically by `validate-character-kit` (deep-compares the live objects; wired into
the root `validate` check). Other modules:
`skeleton.ts` (`unifySkeletons`/`powerOfTenScale`/`findHandBone`, ported from viewer
`Scene.tsx`), `anims.ts` (`ANIM_PACK_CLIPS` baked-clip paths + `toRotationOnlyClip` +
`bakedClipUrl`), `texture.ts` (`loadBodyTexture` webp, flipY=true, SRGB),
`loadCharacter.ts` (`loadCharacterModel` FBX→unify→per-mesh unit-normalize→bbox over
SkinnedMesh only→scale 2/maxDim→rotation.y=PI/2→sit on y=0; `applyGearPreset`,
`applyBodyTexture`). Composite lib; in root `tsconfig.json` references.

#### Cloudflare hero foundation (additive; humanoid lab + viewer untouched)

Persistence target for the playable game moves toward Cloudflare. **I write all
code/config; the user runs `wrangler` with their own creds** (D1/R2/Pages created
externally — see `cloudflare/grudge-worker/wrangler.toml` and `DEPLOY.md`).

- `lib/grudge-d1` — Drizzle (`drizzle-orm/sqlite-core`) D1 schema: `heroes`,
  `player_saves`, `inventory`, `faction_state`, `missions`. Generated migration
  under `migrations/`; idempotent seed at `seed/heroes.seed.sql` (DELETE+INSERT of
  the 24 heroes). JSON specs stored as TEXT (the typed shape is owned by
  `@workspace/game-content`). Schema subpath export: `@workspace/grudge-d1/schema`.
- `cloudflare/grudge-worker` (`@workspace/grudge-worker`) — Cloudflare Worker read
  API (D1 + optional R2 bindings): `GET /api/heroes` (summary list), `GET
  /api/hero/:id` (full spec), `POST /api/spawn` (`{code}` → `decodeNpcCode`
  GRDGN1 / else `decodeSpawnCode` GRDG1 → normalized spec + grudgeId). Thin
  transport only; all spec/codec logic lives in `@workspace/game-content`. Its own
  `wrangler.toml` points `migrations_dir` at `lib/grudge-d1/migrations`. The
  `cloudflare/*` glob is in `pnpm-workspace.yaml` and gated by the root `typecheck`.
- Compiler / uploaders (`@workspace/scripts`): `compile-heroes` (PREFABS → seed
  JSON), `gen-d1-seed` (seed JSON → seed SQL), `upload-r2` (S3-compatible parallel
  upload of `dist/public/{assets,anims}` → R2, key = relative path).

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

## Character Mesh Pattern (designed system)

The viewer treats each race's customizable FBX as a parts catalog. To prevent silent drift between hand-written presets and the actual FBX contents, the system has three layers:

1. **Ground-truth manifest** — `public/assets/mesh-manifest.json` is auto-generated from the real FBX bytes. It lists every `<ABBR>_*` mesh name found inside each character FBX.
   ```
   pnpm --filter @workspace/scripts run extract-mesh-manifest
   ```
   Run after adding/replacing any character FBX.

2. **Catalogs and presets** — `src/types/meshCatalog.ts` declares `RACE_MESH_CATALOG` (UI categories) and `RACE_GEAR_PRESETS` (Mage / Knight / Ranger / Warrior / Unarmed) per race. Every mesh ID referenced here MUST appear in the manifest.

3. **Validator** — fails on drift. Run before commit:
   ```
   pnpm --filter @workspace/scripts run validate-mesh-catalog
   ```
   Errors:
   - any catalog/preset mesh ID not in the FBX
   - any preset missing one of the four required slots: head, body, arms, legs (a complete character must always render)
   Warnings (non-fatal): FBX meshes not categorized in any catalog.

### Slot conventions in this asset pack

- `*_body_A` / `*_Body_A` is the **bare-skin / loincloth** mesh — no torso covering. Presets that should render a fully clothed character (including Unarmed) use `*_Body_B` (Leather) as the simplest visible shirt. Catalog labels reflect this honestly ("Bare / Loincloth").
- `*_arms_A`, `*_legs_A` are the bare-limb variants — fine for Unarmed (covered by Body_B at the torso).
- `*_head_A` is the bare-head/face mesh — fine for Unarmed.
- Static meshes (`*_weapon_*`, `*_Shield_*`, `*_Xtra_*`) are never required slots; they exist as opt-in props.

### Render-time guarantees

- On every model load, the unarmed preset is auto-applied, so the scene always opens with a complete, minimal character.
- Auto-fit bounding box is computed over `SkinnedMesh` body parts only — static off-origin weapon/shield meshes never warp the scale.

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

## Deployment

The `character-viewer` is a static SPA with **no runtime server dependency** (it
only fetches static JSON/FBX/TGA files). It can be published two ways:

- **Replit (autoscale)** — the default `[deployment]` target in `.replit`. Use the
  Publish button / `suggest_deploy`.
- **Cloudflare Pages + R2 (from your local machine)** — see [`DEPLOY.md`](./DEPLOY.md).
  Build with `PORT=5173 BASE_PATH=/ pnpm --filter @workspace/character-viewer build`
  (the Vite config requires `PORT` **and** `BASE_PATH` even for a build), push the
  small SPA (`dist/public`) to Pages, and offload the static `assets/` + `anims/` to
  an R2 bucket. The app uses root-relative asset paths (`/assets/*`, `/anims/*`), so
  the Pages `_worker.js` with an R2 binding maps those prefixes to the bucket with
  **no app code changes**. Upload with `pnpm --filter @workspace/scripts run
  upload-r2`. Full step-by-step (wrangler commands, the `_worker.js` router,
  `wrangler.toml` binding, troubleshooting) is in `DEPLOY.md`.
- **Cloudflare D1 + Worker (hero read API)** — `cloudflare/grudge-worker`. Create
  the DB and apply schema + seed with the user's creds:
  `wrangler d1 create GRUDGE` (paste the id into `wrangler.toml`),
  `wrangler d1 migrations apply GRUDGE`,
  `wrangler d1 execute GRUDGE --file=../../lib/grudge-d1/seed/heroes.seed.sql`,
  then `wrangler deploy`.

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-server run dev` — run API server locally
- `pnpm --filter @workspace/character-viewer run dev` — run character viewer locally
- `pnpm --filter @workspace/scripts run extract-mesh-manifest` — regenerate `mesh-manifest.json` from FBX
- `pnpm --filter @workspace/scripts run validate-mesh-catalog` — fail on catalog/preset drift
- `pnpm --filter @workspace/scripts run validate-character-kit` — fail on drift between `lib/character-kit` and `character-viewer` (race assets + gear presets)
- `pnpm --filter @workspace/scripts run extract-anim-manifest` — regenerate `public/anims/baked/anim-manifest.json` from baked clips (run after baking new anims)
- `pnpm --filter @workspace/scripts run validate-anim-catalog` — fail if `ANIM_PACK_CLIPS` / `SPRINT_CLIP` / `ANIM_LIBRARY[].baked` reference a baked path with no JSON, or the manifest is stale
- `pnpm run validate` — root gate: typecheck + validate-mesh-catalog + validate-character-kit + validate-anim-catalog
- `pnpm --filter @workspace/scripts run compile-heroes` — compile PREFABS → `heroes.seed.json`
- `pnpm --filter @workspace/scripts run gen-d1-seed` — regenerate `lib/grudge-d1/seed/heroes.seed.sql`
- `pnpm --filter @workspace/scripts run upload-r2` — upload `dist/public/{assets,anims}` to R2
- `pnpm --filter @workspace/grudge-worker run typecheck` — typecheck the Cloudflare worker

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
