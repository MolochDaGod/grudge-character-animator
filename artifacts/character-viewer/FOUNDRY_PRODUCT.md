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
8. **Warlords era = 4 heroes** — product reference **https://puter.com/app/grudgewar** (“4character page”). All character parts matter (race/class/mesh/gear/skills/attrs/anim). See `src/lib/eraCharacterContract.ts`.

## Deploy
```bash
pnpm --filter @workspace/character-viewer run build:production
npx wrangler pages deploy artifacts/character-viewer/dist/public \
  --project-name toon-rts-character-viewer
```
