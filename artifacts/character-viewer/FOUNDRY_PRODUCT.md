# Foundry product rules (agent + human SSOT)

Canonical skill: **`grudge-foundry`** (`~/.agents/skills/grudge-foundry/SKILL.md`).

## Law

1. **Warlords primary create = WCS + GrudgeBuilder**, not Foundry alone:
   - Empty `+` → **WCS** `/character-creation`
   - **POST** Railway `/api/characters` (account + character **UUID** + grudgeCode)
   - **AI-prompted avatar** image saved on the character
   - **cNFT mint** (Crossmint) → `cnftId` / `cnftAddress` on the character row
   - Return to hub with `characterId` → activate on account `eraSlots.warlords`
2. **Foundry** (`/foundry`) = optional **grudge6 mesh / kit attach** for 3D play (race/class/skills → model3d), not the account-mint funnel.
3. **Hub `/`** = up to **4 hero slots per era** — select → enter live play.
4. **Live play** on **`client.grudge-studio.com`**: home-island · zone · lobby · tutorial · world.
5. **Lab tools** only with `?studio=1` (viewer, retarget, admin).
6. **Admin password** always **`admin123`** (Pages worker edge unlock).
7. **Never** trap players in create loops; hand off with `characterId` + `from=gcs` / `from=wcs-create`.
8. **Engine Account DB** (Railway Postgres via same-origin `/api/*`) is the **only** roster + bag SSOT.
9. **4 eras × 4 slots**: warlords / nexus / voxel / armada — each scene has four `+` pedestals.
   - warlords → WCS create + cNFT · pipeline grudge6  
   - nexus → toon · voxel → voxel · armada → armada  

## Warlords create sequence

```
character.grudge-studio.com  [+ empty pedestal]
    │
    ▼
wcs.grudge-studio.com/character-creation?return=<hub>&era=warlords&slot=N
    │  race · class · attrs · AI avatar prompt
    ▼
POST grudge-api /api/characters
    │  accountId + character UUID + grudgeCode
    │  avatarUrl (AI) · cnftId (Crossmint)
    ▼
return → character.grudge-studio.com/?era=warlords&characterId=&from=wcs-create
    │  activateCharacter · eraSlots.warlords.activeCharacterId
    ▼
4-slot scene shows hero · Enter live play
```

Code: `src/lib/warlordsCreate.ts` · `EntryPage` · GrudgeBuilder `server/routes.ts` POST `/api/characters`.

## Deploy

```bash
pnpm --filter @workspace/character-viewer run build:production
npx wrangler pages deploy artifacts/character-viewer/dist/public \
  --project-name toon-rts-character-viewer
```
