# Foundry access · DB · UUID · sharing · grudge6 start — production review

**Surface:** `https://character.grudge-studio.com` (`/`, `/foundry`)  
**Deploy:** CF Pages `toon-rts-character-viewer`

---

## Access (auth)

| Item | SSOT | Status |
|------|------|--------|
| Sign-in | `id.grudge-studio.com` via `fleetAuth.buildLoginUrl` | Live |
| Token keys | `grudge_auth_token` · `grudge_session_token` · `grudge.token` · `sso_token` | Match fleet |
| Guest | Can view cinema; create/save needs JWT | OK |
| Account id | `grudge_id` / `grudge_account_id` | Written on SSO |

**Do:** always pass `redirect_uri` back to character.* after login.  
**Don't:** invent a second auth store for Foundry.

---

## Database (player state)

| Data | Authority | API |
|------|-----------|-----|
| Character CRUD | Railway Postgres | `GET/POST /api/characters`, `PATCH /api/characters/:id` |
| Account bag / GBUX | Railway | `/api/account/*` |
| Definitions (items, races) | ObjectStore | `master-items.json` etc. |
| Foundry local cache | localStorage active character keys only | Handoff |

**UUID:** character primary key is Railway UUID (`characterId`).  
Written on save/handoff: `grudge_active_character`, `gruda_active_character_{account}`, era maps.

---

## Sharing / handoff

```
Foundry create → POST Railway character (era=warlords, grudge6 model3d)
  → setActiveCharacterLocal(uuid)
  → client.grudge-studio.com{dest}?characterId={uuid}&from=gcs
```

| Dest | Path |
|------|------|
| Tutorial | `/tutorial?characterId=` |
| Home island | `/home-island?characterId=` |
| Zone / lobby / world | `/play` / `/world` with `characterId` |

Sharing a crew slot = share deep link with `characterId` (owner must be same account for private roster).

---

## grudge6 starting characters (easy paths)

Loader: `foundryCrewLoader.ts` → race kit order:

1. User `modelPath` if present on save  
2. **Local Foundry assets**  
   - `/assets/western-kingdoms/.../WK_Characters_customizable.FBX`  
   - `BRB_` / `DWF_` / `ELF_` / `ORC_` / `UD_` same pattern  
3. **CDN** `assets.grudge-studio.com/models/grudge6/*` and `/models/races/*`  
4. Capsule only on total failure  

**Render:** SI 1.8 m, sRGB textures, shadows, root-motion strip for deck walk.  
**Loco:** idle + walk clips → `setCrewAnim` from pathfinding AI.

---

## Ship pathfinding

| Piece | Role |
|-------|------|
| Deck graph | `deck/DeckLocations.ts` (wheel, quarterdeck, stairs, captain, fore/aft) |
| AI | `DeckCrewAI` goto → walk → work idle → wander |
| Mesh anchors | `loadWarlordsSkyEnv` resolves Cube063_65 etc. → world feet |
| Waypoints (visual) | Gold/blue rings on deck after intro transition |
| Slot homes | 4 rings under feet; top UI 4 circles = select/create |

---

## Cinema (Three.js)

| Feature | Module |
|---------|--------|
| Fans inside tubes | `airshipMeshMotion` (tubes static) |
| Helm | spins only when crew at wheel |
| Rope | never auto-animated |
| Drone cam | `droneCamera` intro → cruise → focus |
| Post | bloom + vignette + open wipe (`cinemaPost`) |
| Transition | floating + → invisible; waypoints appear |

---

## UI SSOT

- **Only top 4 circles** for select / create (no bottom chip row).  
- Empty circle → `/foundry?era=warlords&slot=N`.  
- Filled → select → enter play destinations on EntryPage bottom HUD.

---

## Checklist before claiming production

```
[ ] Sign-in → roster non-empty for test account
[ ] Empty slot + → Foundry create → save UUID → returns to hub
[ ] Heroes walk between deck posts with walk clip
[ ] Fans spin inside side tubes; tubes still; no rope thrash
[ ] Intro wipe → + gone → waypoints visible
[ ] characterId handoff lands on client with same UUID
```
