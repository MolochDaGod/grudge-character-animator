# GRUDGE

**GRUDGE** is a Toon-RTS fantasy game built from a six-race asset pack
(Barbarians, Dwarves, High Elves — with Dark/Wood variants — Orcs, Undead, and
Western Kingdoms). It is a **pnpm + TypeScript monorepo** with two surfaces that
share a single source of truth:

- **`character-viewer`** — the 3D asset & animation **lab**: load any race's
  customizable FBX, hot-swap textures, build gear loadouts, play Mixamo→Bip001
  animation packs, and trigger physics-based ragdoll death.
- **`grudge-game`** — the playable **game**: a dark-fantasy **codex** documenting
  every game system, plus a real-time **3D world** with an equipment-driven
  character, locomotion, switchable cameras, and combat abilities.

> Tech: React + Vite, React Three Fiber, Three.js r184, Drei v10, Rapier physics,
> Express 5, PostgreSQL + Drizzle ORM, Zod. Node 24, TypeScript 5.9.

---

## Monorepo layout

```text
artifacts/
  character-viewer/   # 3D asset/animation lab (static SPA)        →  /
  grudge-game/        # codex + 3D world (static SPA)              →  /game/
  api-server/         # Express REST API (minimal, future use)     →  /api
lib/
  game-content/       # game-system catalogs: single source of truth
  character-kit/      # framework-agnostic character build (three only, no React)
  grudge-d1/          # Cloudflare D1 Drizzle schema (hero foundation)
scripts/              # shared utility + validation scripts
cloudflare/           # Cloudflare Worker (hero read API)
```

**Architecture rule:** leaf artifacts never import each other. Shared truth lives
in `lib/*`. A few catalogs are intentionally duplicated between a lib and the
viewer and **must be edited in lockstep** — drift validators enforce this in CI.

---

## Getting started

```bash
# prerequisites: Node 24 + pnpm
npm i -g pnpm
pnpm install
```

Each app reads `PORT` and `BASE_PATH` from the environment (even for builds). Run
the surface you want:

```bash
# the lab — http://localhost:24811/
PORT=24811 BASE_PATH=/ pnpm --filter @workspace/character-viewer run dev

# the game (codex + 3D world) — http://localhost:22711/game/
PORT=22711 BASE_PATH=/game/ pnpm --filter @workspace/grudge-game run dev

# the API server — http://localhost:8080/api
PORT=8080 pnpm --filter @workspace/api-server run dev
```

> The `grudge-game` 3D world (`/game/world`) and the codex Animations page load
> their models, textures, and baked clips from the static `/assets/*` and
> `/anims/*` files served by **`character-viewer`** — so the viewer must be
> running alongside the game in local dev. The world shows a clear warning banner
> if those assets are unreachable.

---

## Validation

A single root gate runs the full typecheck plus all drift validators:

```bash
pnpm run validate
```

This runs:

- `pnpm run typecheck` — full typecheck across all packages
- `validate-mesh-catalog` — fails on FBX mesh / gear-preset drift
- `validate-character-kit` — fails on drift between `lib/character-kit` and the viewer
- `validate-anim-catalog` — fails if any baked-clip reference is missing or the manifest is stale

Other useful scripts:

```bash
pnpm run build                                                  # typecheck + build all
pnpm --filter @workspace/scripts run extract-mesh-manifest     # regen mesh manifest from FBX
pnpm --filter @workspace/scripts run extract-anim-manifest     # regen baked-anim manifest
pnpm --filter @workspace/scripts run compile-heroes            # compile the Warlord roster
```

---

## Animations

Source Mixamo FBX clips are baked into rotation-only Bip001 JSON (motion isolated
to the Y axis) under `artifacts/character-viewer/public/anims/baked/**`, indexed
by `anim-manifest.json`. The `lib/game-content` `ANIM_LIBRARY` maps each clip to a
key and category; combat clips are wired to weapon skills and ability triggers.
The 3D world's **Abilities** HUD plays these on the live character, and the two
throw abilities (shield throw / main-hand blade throw) fire a returning
"boomerang" VFX in the scene.

To add animations: drop FBX into a folder under `public/anims/<batch>/`, run the
bake tool, regenerate the manifest, add `ANIM_LIBRARY` entries, then
`pnpm run validate`.

---

## Deployment

The `character-viewer` is a fully static SPA with no runtime server dependency.
See **[`DEPLOY.md`](./DEPLOY.md)** for the full Cloudflare Pages + R2 guide
(including how the `grudge-game` 3D world depends on the same asset host). It can
also be published directly on Replit's autoscale target.

---

## License

All rights reserved. Game assets are from a third-party CraftPix-style asset pack
and are subject to their own licensing terms.
