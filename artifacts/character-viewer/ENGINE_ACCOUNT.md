# Engine Account Database (Foundry)

**One shared Postgres for accounts + characters across Grudge Studio games.**

## Production era matrix

| Era | Pipeline | Slots | Notes |
|-----|----------|-------|-------|
| **warlords** | **grudge6** | **4** | Foundry create; camp ref puter.com/app/grudgewar |
| **nexus** | **toon** | **12** | Toon RTS 12 characters we made |
| **voxel** | **voxel** | **4** | Voxel / Explorer TVS |
| **armada** | — | **0** | **No characters** (ships only) |

Code SSOT: `src/lib/eraCharacterContract.ts` · `shared/definitions/gameEras.ts` (GrudgeBuilder) · `docs/CHARACTER_ERAS.md`

Warlords parts (grudge6): race · class · level · attributes · equipment · inventory · `model3d` (baseModelId, equippedMeshes, weaponSlots, skillLoadouts, grudgeDisplayId, **renderPipeline=grudge6**) · professions · anim packs.

Nexus: **toon** pipeline, 12 roster slots — not Foundry mesh forge.  
Voxel: **voxel** pipeline, 4 slots.  
Armada create is **blocked** server-side.

## Architecture

```
Browser (character | client | grudgewarlords | id)
    │  same-origin /api/*  OR  Bearer → Railway
    ▼
grudge-api-production (Railway)  ←  ENGINE ACCOUNT DB
    │
    ├─ users              grudge_id (one human)
    ├─ accounts           bag tokens, eraSlots, wallet, GBUX
    ├─ characters         UUID heroes (many per account)
    ├─ account_inventory  shared bag (all heroes)
    └─ resources / island / wallet …
```

| Concern | Authority |
|---------|-----------|
| Login UI | `id.grudge-studio.com` |
| JWT mint / accounts tables | Railway `grudge-api` (= Engine Account DB) |
| Character create / list | `POST/GET /api/characters` |
| Shared bag | `/api/account/inventory` · `/api/account/resources` |
| Not SSOT | localStorage alone · D1 · Puter KV · per-game private character DBs |

## Scope rules

| Scope | Data | API |
|-------|------|-----|
| **Account** | bag, resources, GBUX, characterTokens, eraSlots | `/api/account/*` |
| **Character** | mesh/model3d, equipment, attributes, profession XP | `/api/characters/:id` |

- Account bag is **shared** across all characters on the Grudge ID.  
- Profession XP / equipment mesh loadouts are **per character UUID**.  
- Foundry never invents a second roster — it only reads/writes Engine.

## Code (character-viewer)

| Module | Role |
|--------|------|
| `src/lib/engineAccount.ts` | SSOT paths, load session, bind local keys |
| `src/lib/grudgeAPI.ts` | Create / activate / seed bag via Engine paths |
| `src/lib/fleetAuth.ts` | Grudge ID SSO token keys + bridge |
| `public/_worker.js` | Proxy `/api/*` → Railway (not deprecated api.*) |

## Best practices (fleet)

1. **Same-origin `/api`** on every first-party app (Vercel rewrites / Pages worker).  
2. **Bearer JWT** on mutating calls; store under `grudge_auth_token` + fleet aliases.  
3. **One grudge_id → many character UUIDs**.  
4. **Activate** character before play handoff (`eraSlots.activeCharacterId`).  
5. **Handoff** to `client.grudge-studio.com?characterId=&from=gcs`.  
6. New game APIs: FK `grudge_id` / `account_id` / `character_id` — do not fork accounts tables.

## Smoke

```
GET character.grudge-studio.com/api/health     → grudge-api healthy
GET character…/api/account                    → same account id as client…
GET character…/api/characters  (with JWT)     → roster matches Warlords
```

See also: `grudge-production-wiring` · `shared/fleet/gameDataContract.ts` · `FLEET_URLS.gameData`
