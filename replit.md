# Workspace

## Overview

pnpm + TypeScript monorepo for **GRUDGE**, a Toon_RTS fantasy game built from a 6-race
asset pack (Barbarians, Dwarves, High Elves +Dark/Wood, Orcs, Undead, Western Kingdoms).
Three surfaces share one truth: `character-viewer` is the 3D asset/animation **lab**;
`grudge-game` is the playable **game** (codex + 3D world); `arpg-game` is the TPS
**shooter lab** (Heavy + weapons + course). Shared three-only kit: `lib/character-kit`.
Tech: React Three Fiber, Three.js r184, Drei v10, Rapier physics, TGA/FBX loading,
Mixamo→Bip001 retargeting.

**Live ARPG:** https://arpg-game-grudgenexus.vercel.app/ — see
`artifacts/arpg-game/README.md` (mixer before grip IK; never roll the right hand).

## User preferences

- **Mouse look is never inverted by default.** The user hates inverted/inverse
  mouse — every camera (mouse + gamepad) must default to non-inverted (mouse up =
  look up). If an invert option is ever added, it defaults OFF.

## Stack

pnpm workspaces · Node 24 · TypeScript 5.9 · Express 5 · PostgreSQL + Drizzle ORM ·
Zod (`zod/v4`) + drizzle-zod · esbuild (CJS) · Three.js r184 / R3F v9 / Drei v10.

## Architecture rules

- **Leaf artifacts can't import each other.** Shared truth lives in `lib/*`
  (`game-content`, `character-kit`). Several catalogs are **duplicated** between a lib
  and `character-viewer` and MUST be edited in lockstep — drift validators enforce this.
- **Additive constraint:** `character-viewer` (the lab) stays the stable reference;
  new game work goes in `grudge-game` / `lib/*`, never by mutating the lab's runtime.
- **NEVER emoji in rendered UI** — use lucide icons.
- **Reserved keys:** Digit/Numpad 1-9 are owned by emotes; new global keybinds avoid them.

## Artifacts

### `character-viewer` (port 24811) — the lab

- **SelectorPage (`/`)**: "GRUDGE Warlords" front door — race → class (Mage/Warrior/
  Ranger/Worg) → 6-tier visual skill codex; deterministic GRUDGE ID (`GRDG-XXXXXX`);
  "Load / Test in Scene →" hands a gear preset to the viewer (one-shot `pendingPresetId`
  applied once on next model load, then cleared). Theme in `src/styles/grudge.css`
  (scoped `.grudge-root`); state in `src/hooks/useGrudgeStore.ts`.
- **GrudgeHud** (`src/components/viewer/GrudgeHud.tsx`): viewer overlay shown after a
  hand-off; picked skills are trigger buttons firing placeholder VFX via
  `src/utils/skillFx.ts#fireSkillEffect` (the seam for real ability VFX).
- **Viewer (`/viewer`)**: 6-race selector + per-race texture-variant switcher; TGALoader
  + FBXLoader (parallel); `MeshLambertMaterial` (flat/toon, matches Unity `.mat`);
  auto-scale to ~2-unit bbox **computed over SkinnedMesh body parts only** (static
  off-origin weapons must never warp scale); `rotation.y = PI/2`; texture hot-swap;
  mesh visibility panel; Mixamo→Bip001 animation packs; Rapier **ragdoll death**
  (`src/utils/ragdoll.ts`, built from live world-space bone lengths — all races/scales).
  NOTE: `@dimforge/rapier3d-compat` MUST be a direct dep (Vite can't resolve it
  transitively under pnpm). State in `useCharacterStore`.

### `grudge-game` (port 22711, route `/game/`) — the game

Separate artifact from the lab; consumes `@workspace/game-content` + `@workspace/character-kit`.

- **Codex (`/game/*`)**: dark-fantasy reference UI (wouter + shadcn) browsing every game
  system from `@workspace/game-content` — Overview, Classes, Weapons, **Animations**,
  Controller, Harvest, Main Panel, Character. The Animations page fetches
  `/anims/baked/anim-manifest.json` at runtime and flags each clip wired / baked /
  catalog-only / missing (lucide icons only).
- **Class selector (`/classes`)**: race → class → tiered skill codex with lock-in +
  **Play in World**. New: **pirate island GLB backdrop** (`ClassSelectIsland.tsx`,
  `PirateIslandBackdrop.tsx`) — slow-orbit WebGL hero shot behind the 2D UI; dock
  posting rings mark where avatars will stand. Assets at
  `public/assets/environment/pirate-island.glb` (CDN: `models/environment/pirate-island.glb`).
- **3D World (`/world`)**: real R3F + Rapier scene (fullscreen, outside `AppLayout`).
  Equipment-driven character (race FBX → gear preset meshes + weapon → animPack
  idle/run/sprint + one-shot attack), WASD/arrows + on-screen pad, **Shift = sprint**,
  switchable action/mmo/rts cameras + camera pad. **Anim Test** HUD panel previews baked
  on-theme clips on the live character (loop holds until movement; one-shot returns to
  locomotion). Files in `src/pages/world/`: `worldStore.ts` (frame-loop singletons incl.
  `preview` token + `requestPreview`/`clearPreview`; `resetWorldInput` on unmount),
  `worldStore.modes.ts`, `useWorldInput.ts`, `CameraRig.tsx`, `GameCharacter.tsx`
  (sprint crossfade + async preview seam + ladder climb), `WorldScene.tsx`, `WorldPage.tsx`.
  **Parry / block combat** (`lib/game-content/src/parryCombat.ts`, `parryStore.ts`):
  tap **F** (or gamepad LT) = parry (narrow window, 2.5s attacker stun); hold F = sustained
  block (wider window, softer clash). Anime clash: emissive blink + squash on both fighters,
  Rapier bounce impulses, `ClashVfxLayer` sparks. Training dummies sit in a walled arena;
  knockback into walls or air→ground slams fire `earthquake.glb` via `EarthquakeBurst.tsx`.
  Sprint start, jump, and double-jump also trigger under-feet earthquake. Dodge
  (double-tap WASD) spawns `teleport-smoke.glb` at the feet (`DodgeSmokeVfx.tsx`).
  **Environment = modular building kit** (`buildingKit.ts` + `BuildingKit.tsx`): 20
  supplied 1×1×1 GLB modules (floors/walls/roofs/stairs/ladder/water/structure) live
  at `public/assets/world/<id>.glb` (tracked; served via the normal asset pipeline +
  R2). `Environment.tsx` renders `<BuildingKit/>` (replaces the old primitive caves/arch;
  keeps the dynamic crate/boulder props). Solid pieces get `colliders="trimesh"` so
  collision matches the mesh exactly; water is non-solid; ladders register a climb
  volume in `worldStore` (`registerLadder`/`isInsideLadder`) and `GameCharacter` drives
  a vertical climb from fwd/back input while inside it. **Single material/texture seam:**
  `buildingKit.ts#applyKitMaterials` — the kit GLBs reference unshipped external textures
  (stubbed to a blank PNG via a LoadingManager URL modifier) and are tinted by source
  material name for now; drop the real atlas in there only. Shared GLB scenes are
  module-cached and cloned per placement (detach on unmount, never dispose). **Kit GLBs
  must be uploaded to R2 (`upload-r2`, DIRS includes `assets`) for the default R2 asset
  base; locally set `VITE_ASSET_BASE=""` to serve them from a running character-viewer.**
  Loads assets (`/assets/*`, `/anims/baked/*`) from the configured asset host. **Default
  (committed in `main.tsx`): the `grudge-assets` R2 bucket via `https://assets.grudge-studio.com`**
  (public + CORS `*`), so `/world` and the codex Animations page work whether or not
  `character-viewer` is running and when grudge-game is deployed standalone. Override with
  `VITE_ASSET_BASE` — set it to `""` for root-relative assets served by `character-viewer`
  behind the same origin (the old proxy mode). WebGL is unverifiable in the headless sandbox
  (no GPU); HUD renders, canvas needs a real GPU browser.
- **Later slices** (not built): chunked island, harvest nodes + instancing, multiplayer.

### `api-server` (port 8080, paths `/api`) — durable override + character store

Express 5 + Drizzle/Postgres REST API. The **durable layer on top of the
read-only `@workspace/game-content` baseline**:

- **Overrides** (baseline + DB merge): `animation_overrides`, `tool_overrides`,
  `harvest_transforms` (the `/game/harvest` 3D editor persists tool/anim pos/rot/
  scale here; rotations stored in DEGREES).
- **Character base store**: `roster_heroes` (24 Warlords) + `gear_presets` (6×5)
  are a **read-only baseline seeded idempotently on boot** from game-content;
  `player_saves` are **per-player read/write** (scoped to `accountGid`).
- Contract-first: schema in `lib/db`, OpenAPI in `lib/api-spec`, generated zod
  (`lib/api-zod`) + React Query hooks (`lib/api-client-react`). Routes validate
  with the generated zod; `req.log`/`logger` only (never `console.log`).
- Client reads through the same-origin `/api` proxy by default; set
  `VITE_API_BASE` (grudge-game `main.tsx`) to target a standalone backend. All
  API hooks **degrade gracefully** to the static baseline / localStorage when the
  backend is unreachable (`src/lib/characterBase.ts`).
- Deploys to **Railway** (Nixpacks); see `artifacts/api-server/RAILWAY_DEPLOY.md`.

## Shared libs (`lib/*`)

### `lib/game-content/src/` — game system catalogs (single source of truth)

- `animations.ts` — `ANIM_LIBRARY` (clip↔key by `AnimCategory`) with optional `baked?`
  path; `ANIM_BY_KEY`, `animsByCategory`, `ANIM_LIBRARY_BAKED`, `WEAPON_ATTACK_ANIM`.
- `parryCombat.ts` — `SHADOW_LUNGE` attack timeline, parry/block windows, `CLASH_PHYSICS`
  bounce + environmental impact tuning; exported via `index.ts`.
- `classes.ts` — `ClassId` (mage/warrior/ranger/worge) + tiered `CLASSES` + effects.
- `weaponSkills.ts` — `WEAPON_SKILL_TREES` per `WeaponType`.
- `controller.ts` — `CameraMode`, `GAME_ACTIONS`, `PAD`, `DEFAULT_BINDINGS`, `ACTION_BARS`.
- `tools.ts` — `HARVEST_TOOLS`, `TOOL_CYCLE_ORDER`.
- `ids.ts` — `grudgeId` (`GRDG-XXXXXX`), `generateGrudgeUUID`, `parseGrudgeUUID`.
- `entitySpec.ts` / `npcSpec.ts` — versioned specs → deterministic IDs + portable codes
  (`GRDG1.` / `GRDGN1.`, self-contained b64url, no DOM/Node globals). **Decoders must
  validate the full nested shape** — `make*Spec` fills defaults and won't reject garbage.
- `generated/heroes.seed.json` — compiled 24 Warlords (`compile-heroes`).

### `lib/character-kit/src/` — framework-agnostic character build (three only, NO React)

Lets `grudge-game` build the SAME equipment-driven character as the lab without importing
the artifact. **Lockstep duplication:** `raceAssets.ts` (`RACE_ASSETS`, `RaceId` uses
`"high-elves"`) mirrors viewer `types/races.ts`; `gearPresets.ts` (`RACE_GEAR_PRESETS`,
6×5) mirrors viewer `types/meshCatalog.ts` — drift caught by `validate-character-kit`.
Modules: `skeleton.ts`, `anims.ts` (`ANIM_PACK_CLIPS`, `SPRINT_CLIP`, `bakedClipUrl`,
`loadBakedClip`), `texture.ts` (webp, flipY=true, SRGB), `loadCharacter.ts`.

### `lib/grudge-d1` + `cloudflare/grudge-worker` — Cloudflare hero foundation (additive)

D1 Drizzle schema (heroes/player_saves/inventory/faction_state/missions) + a thin Worker
read API (`/api/heroes`, `/api/hero/:id`, `/api/spawn`) — all codec logic stays in
`game-content`. **I write code/config; the user runs `wrangler` with their own creds.**
See `cloudflare/grudge-worker/wrangler.toml` and `DEPLOY.md`.

## Assets

Everything under `artifacts/character-viewer/public/`, served at root via the proxy:

- `assets/manifest.json` — full per-race index (models, textures, materials, animations).
- `assets/<race>/{models,textures,materials,animations}/` — per the manifest. Models are
  customizable FBX parts catalogs (characters/cavalry/siege/equipment).
- `assets/mesh-manifest.json` — auto-generated ground truth of every `<ABBR>_*` mesh
  inside each character FBX (`extract-mesh-manifest`).
- `anims/baked/**` — baked rotation-only Bip001 clips (motion=Y); `anim-manifest.json`
  indexes them (`extract-anim-manifest`).

### Character mesh pattern (drift-guarded)

`src/types/meshCatalog.ts` declares `RACE_MESH_CATALOG` (UI) + `RACE_GEAR_PRESETS`
(Mage/Knight/Ranger/Warrior/Unarmed). `validate-mesh-catalog` fails if any catalog/preset
mesh ID isn't in the FBX, or a preset is missing a required slot (head/body/arms/legs).
Slot conventions: `*_body_A` is bare/loincloth → clothed presets use `*_Body_B` (Leather);
`*_head_A`/`*_arms_A`/`*_legs_A` are bare variants; `*_weapon_*`/`*_Shield_*`/`*_Xtra_*`
are opt-in props, never required. On load the unarmed preset auto-applies so the scene
always opens with a complete character.

## Material spec (from Unity .mat sheets)

`_Glossiness/_Metallic/_SpecularHighlights = 0`, `_Color = white` → texture drives all
color → Three.js `MeshLambertMaterial({ map, color: 0xffffff })`.

## Key source files

- `character-viewer/src/components/viewer/Scene.tsx` — loaders, material, auto-scale,
  rotation fix, texture hot-swap; `AnimationLoader.tsx` — Mixamo→Bip001 retargeting.
- `character-viewer/src/types/races.ts`, `types/meshCatalog.ts` — race + mesh catalogs.
- `grudge-game/src/pages/world/` — the 3D world (see above).
- `grudge-game/src/pages/classSelect/` — pirate island char-select backdrop.
- `grudge-game/public/assets/vfx/` + `environment/` — staged GLB VFX + island props;
  catalog in `vfx/manifest.json`; runtime URLs in `world/vfx/vfxCatalog.ts`.
- `grudge-game/src/pages/Animations.tsx` — codex animation library.

## Verification (combat VFX slice — 2026-07-05)

| Gate | Result |
|------|--------|
| `pnpm --filter @workspace/grudge-game run typecheck` | Pass |
| `pnpm --filter @workspace/grudge-game run build` | Pass (~26s) |
| `pnpm --filter @workspace/grudge-game run test:world` | Pass — 233 headless checks (incl. 14-entry `VFX_CATALOG` + character/unit mastery caps) |
| R2 `models/vfx/*` + `models/environment/*` | Live on `assets.grudge-studio.com` (19 objects) |
| GPU manual | `/classes` island backdrop; `/world` parry F, dodge smoke, earthquake, Effect Library deploy |

## Key commands

- `pnpm run typecheck` / `pnpm run build` — full typecheck / build all packages.
- `pnpm run validate` — root gate: typecheck + validate-mesh-catalog +
  validate-character-kit + validate-anim-catalog + validate-glb-catalog +
  validate-mastery-html + validate-leg-retarget + grudge-game test:world + arpg-game test:course.
- `pnpm --filter @workspace/scripts run validate-leg-retarget` — GPU-free guard for the RAC
  rifle-pack leg-retarget fix: parses heavy.fbx + rifle locomotion clips via FBXLoader().parse,
  drives the REAL retargetRacClip, and asserts each retargeted clip reproduces the SOURCE leg
  directions (hips-local, within tolerance) while the torso stays upright. Fails if the leg
  rest-anchor skip regresses (bowed/splayed legs) or the torso correction is dropped (face-plant).
- `pnpm --filter @workspace/grudge-game run test:world` — graphics-free /world harness:
  plain-assertion checks for skillVfx.ts derivation, aoeMath.ts AoE/wave knockback, and
  parkourMath.ts wall/budget math (NO WebGL/Rapier; visuals + real physics still need a GPU browser).
- `pnpm --filter @workspace/scripts run extract-mesh-manifest` — regen mesh-manifest.json.
- `pnpm --filter @workspace/scripts run extract-anim-manifest` — regen anim-manifest.json
  (run after baking new anims).
- `pnpm --filter @workspace/scripts run validate-mesh-catalog` — mesh/preset drift.
- `pnpm --filter @workspace/scripts run validate-character-kit` — kit↔viewer drift.
- `pnpm --filter @workspace/scripts run validate-anim-catalog` — fail if ANIM_PACK_CLIPS /
  SPRINT_CLIP / ANIM_LIBRARY[].baked reference a missing baked JSON, or manifest is stale.
- `pnpm --filter @workspace/scripts run validate-glb-catalog` — fail if the GLB pipeline's
  spec→kit maps don't cover every race/class, or a race FBX/texture/baked clip is missing
  (input-only gate; generated GLBs are gitignored). Also flags a stale glb-manifest.json.
- GLB pipeline (HYBRID, output under `character-viewer/public/models-glb/`, gitignored):
  `export-character-glb` (flatten a spec/preset → 1 standalone GLB), `export-race-base`,
  `export-gear-parts`, `export-anim-bank` (clip-only, no geometry), then
  `extract-glb-manifest` → `glb-manifest.json`. All via `pnpm --filter @workspace/scripts run …`.
- `pnpm --filter @workspace/scripts run compile-heroes` — PREFABS → heroes.seed.json.
- `pnpm --filter @workspace/scripts run gen-d1-seed` / `upload-r2` — D1 seed / R2 upload.
- `pnpm --filter @workspace/scripts run upload-vfx-r2` — push `grudge-game/public/assets/vfx`
  and `environment` to R2 under `models/vfx/*` and `models/environment/*` (or per-file
  `wrangler r2 object put grudge-assets/models/vfx/<file> --remote --file=...`).
- Run apps via workflows (not root `pnpm dev`): restart the artifact's workflow.

## Deployment

The durable **api-server** (overrides + character base store) deploys to
**Railway** (Nixpacks): `railway.json` + `nixpacks.toml` at the repo root build
the esbuild bundle (`artifacts/api-server/dist/index.mjs`, workspace libs
inlined) and start it; healthcheck `/api/healthz`. The user provisions Postgres,
sets `DATABASE_URL`, runs `pnpm --filter @workspace/db run push` against it once,
and `railway up`. Full step-by-step in `artifacts/api-server/RAILWAY_DEPLOY.md`.
Point grudge-game at it with `VITE_API_BASE=https://<svc>.up.railway.app` (bare
origin — generated client paths already carry `/api`, so don't append it).

The `character-viewer` is a static SPA with **no runtime server dependency** (it
only fetches static JSON/FBX/TGA files). It can be published two ways:

- **Replit (autoscale)** — the default `[deployment]` target in `.replit`. One
  Publish (`suggest_deploy`) ships the whole monorepo (CV + grudge-game + api-server)
  behind the shared proxy. **The heavy asset tree never ships in the deploy bundle:**
  - Both Vite artifacts `@source not "../public"` their `index.css` so Tailwind v4's
    auto source-detection doesn't scan `public/assets` (453 MB of FBX/TGA) as text —
    that was reading binaries as class names and OOM-killing the build (8 GB cgroup).
    `public/assets`, `public/anims`, `public/models-glb` are gitignored.
  - In a **build**, CV defaults its asset origin to the R2 bucket
    (`https://assets.grudge-studio.com`) — see `src/config/assets.ts`. The default is
    injected by `vite.config.ts` `define` (`__GRUDGE_ASSET_BASE_DEFAULT__`) keyed off
    Vite's `command` (`build` → R2, `serve` → "" same-origin), **NOT** `import.meta.env.PROD`
    / `NODE_ENV` (the deploy build runs with `NODE_ENV=development`, so PROD is false).
    `VITE_ASSET_BASE` still overrides at runtime.
  - CV's `vite.config.ts` emits the app bundle under `bundle/` (custom `assetsDir`, not
    the default `assets/`) and a build-only `pruneHeavyAssets` plugin deletes
    `assets|anims|models-glb|textures|models|envmaps` from `dist/public` in `closeBundle`,
    so the deploy output is ~6 MB instead of ~561 MB. At runtime CV fetches `/assets|/anims`
    from R2 (same model as grudge-game). Upload assets to R2 with
    `pnpm --filter @workspace/scripts run upload-r2` (DIRS=`assets,anims,models-glb`).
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
- `pnpm --filter @workspace/scripts run validate-anim-catalog` — fail if `ANIM_PACK_CLIPS` / `SPRINT_CLIP` / `ANIM_LIBRARY[].baked` reference a baked path with no JSON, if `WEAPON_ATTACK_ANIM` maps a weapon to an anim key not in `ANIM_LIBRARY`, or the manifest is stale
- `pnpm --filter @workspace/scripts run validate-glb-catalog` — fail if the GLB pipeline's spec→kit maps miss a race/class, a race FBX/texture/baked clip is missing, or `glb-manifest.json` is stale (input-only gate; generated GLBs are gitignored)
- `pnpm --filter @workspace/scripts run export-character-glb` / `export-race-base` / `export-gear-parts` / `export-anim-bank` — HYBRID GLB pipeline (output under `character-viewer/public/models-glb/`); then `extract-glb-manifest` regenerates `glb-manifest.json`
- `pnpm --filter @workspace/grudge-game run test:world` — graphics-free /world harness: plain-assertion checks for `skillVfx.ts` derivation, `aoeMath.ts` AoE/wave knockback falloff, and `parkourMath.ts` wall-normal/velocity/budget math (NO WebGL/Rapier; visual + real physics behaviour still needs a real GPU browser)
- `pnpm --filter @workspace/scripts run validate-leg-retarget` — GPU-free guard for the RAC rifle-pack leg-retarget fix: parses `heavy.fbx` + rifle locomotion clips via `FBXLoader().parse`, drives the REAL `retargetRacClip`, and asserts each retargeted clip reproduces the SOURCE leg directions (hips-local, within tolerance) while the torso stays upright. Fails if the leg rest-anchor skip regresses (bowed/splayed legs) or the torso correction is dropped (face-plant). Needs the Heavy assets under `artifacts/character-viewer/public/assets/grudges/heavy`.
- `pnpm run validate` — root gate: typecheck + validate-mesh-catalog + validate-character-kit + validate-anim-catalog + validate-glb-catalog + validate-mastery-html + validate-leg-retarget + grudge-game test:world + arpg-game test:course
- `pnpm --filter @workspace/scripts run compile-heroes` — compile PREFABS → `heroes.seed.json`
- `pnpm --filter @workspace/scripts run gen-d1-seed` — regenerate `lib/grudge-d1/seed/heroes.seed.sql`
- `pnpm --filter @workspace/scripts run upload-r2` — upload `dist/public/{assets,anims,models-glb}` to R2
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
