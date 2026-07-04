# Character Studio (character-viewer)

Grudge6 **Character Studio** — Foundry, 3D viewer, and Save & Play handoff to Warlords.

**Live:** [character.grudge-studio.com](https://character.grudge-studio.com)  
**Deploy:** Cloudflare Pages project `toon-rts-character-viewer` (not Vercel — custom domain CNAMEs here).

## Routes

| Path | Purpose |
|------|---------|
| `/` | Entry hub |
| `/foundry` | Race / class / loadout builder (alias of Foundry) |
| `/viewer` | 3D preview + **Save & Play** |
| `/roster` | Prefab hero roster |

## Save & Play

1. Warlords sends the player here with `?era=warlords&returnTo=https://grudgewarlords.com/test-play&grudge_token=…`
2. Player builds in Foundry (`/` or `/foundry`) → opens Viewer → clicks **Save & Play**
3. `POST /api/characters` saves a grudge6 `model3d` payload (proxied by `public/_worker.js` → Railway)
4. Browser redirects to `returnTo` with `?characterId=…&from=gcs`

`returnTo` must **not** point back at `character.grudge-studio.com` or `grudge6.grudge-studio.com` (blocked in `src/lib/returnTo.ts`). Default fallback: `https://grudgewarlords.com/test-play`.

### grudge6 `model3d` payload

Warlords loads saved heroes via `setupGrudge6Equipment` / `parseModel3d`. The viewer builds:

| Field | Purpose |
|-------|---------|
| `renderPipeline: "grudge6"` | Tells Warlords to use the 6-race Bip001 loader |
| `baseModelId` | Race mesh id (e.g. `WK_male`, `ELF_female`) |
| `grudge6.slots` | Equipped mesh ids per slot (head, chest, weapon, shield, …) |
| `grudge6.animPack` | Locomotion/combat animation pack key |

Fleet auth (`src/lib/fleetAuth.ts`) reuses an existing `grudge_token` from the URL or `localStorage` — it does **not** wipe the session when `/api/auth/me` fails mid-save.

FBX meshes embed Unity `.psd` texture paths; `src/config/assets.ts` remaps those loader requests to the shipped race WebP atlas so the CDN never 404s on `.psd`.

## Build & deploy

```bash
cd artifacts/character-viewer
pnpm install   # from monorepo root
$env:PORT="5173"; $env:BASE_PATH="/"
npx vite build --config vite.config.ts
Copy-Item -Force public/_worker.js dist/public/_worker.js
npx wrangler pages deploy dist/public --project-name toon-rts-character-viewer --commit-dirty=true
```

## Key source files

- `src/lib/returnTo.ts` — safe post-save redirect
- `src/lib/fleetAuth.ts` — SSO token handoff + session for save
- `src/lib/buildModel3d.ts` — viewer meshes → grudge6 slot map
- `src/hooks/useSaveCharacter.ts` — Save & Play orchestration
- `public/_worker.js` — Cloudflare Pages worker (`/api/characters`, auth proxy, R2 assets)

## Monorepo context

This artifact lives in **grudge-character-animator** alongside `grudge-game` (`/game/world` on grudge6.grudge-studio.com). The 6-race Bip001 platform (meshes, baked anims, controllers) is **grudge6** — shared via `@workspace/character-kit` and `@workspace/game-content`.