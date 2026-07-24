# Foundry product rules (agent + human SSOT)

Canonical skill: **`grudge-foundry`** (`~/.agents/skills/grudge-foundry/SKILL.md`).

## Law
1. **Foundry creates characters only** for Grudge Warlords (Railway roster, grudge6).
2. **Hub `/`** = up to **4 hero slots** — select → enter live play.
3. **Live play** on **`client.grudge-studio.com`**: home-island · zone · lobby · tutorial · world.
4. **Lab tools** only with `?studio=1` (viewer, retarget, admin).
5. **Admin password** always **`admin123`** (Pages worker edge unlock).
6. **Never** trap players in create loops; hand off with `characterId` + `from=gcs`.
7. **Engine Account DB** (Railway Postgres via same-origin `/api/*`) is the **only** roster + bag SSOT — shared with client / warlords / id. See `ENGINE_ACCOUNT.md` + `src/lib/engineAccount.ts`.
8. **4 eras × 4 slots** (Engine Account DB): each era has a selection/creation scene with four "+" pedestals.
   - warlords → grudge6 · Foundry mesh create  
   - nexus → toon · voxel → voxel · armada → armada  
   UI: `EraFourSlotScene` + game play buttons. See `docs/CHARACTER_ERAS.md`.

## Deploy
```bash
pnpm --filter @workspace/character-viewer run build:production
npx wrangler pages deploy artifacts/character-viewer/dist/public \
  --project-name toon-rts-character-viewer
```
