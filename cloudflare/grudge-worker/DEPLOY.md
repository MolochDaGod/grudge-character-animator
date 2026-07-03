# GRUDGE Worker — deploy

Thin Cloudflare Worker over D1 (hero read API + spawn decoder) **plus** the
in-world AI assistant brain (`POST /api/ai`). Deploy with your own credentials.

## D1 (hero read API)

```bash
wrangler d1 create GRUDGE                 # paste the id into wrangler.toml
wrangler d1 migrations apply GRUDGE       # uses migrations_dir
wrangler d1 execute GRUDGE --file=../../lib/grudge-d1/seed/heroes.seed.sql
wrangler deploy
```

Routes: `GET /api/heroes`, `GET /api/hero/:id`, `POST /api/spawn`.

## AI assistant (`POST /api/ai`)

Plain-English requests → **proposed** actions (animation candidates / VFX patch /
catalog edit). The worker is read-only: it never writes durable data (skill
bindings + VFX overrides are persisted by the Railway `api-server`).

Request body:

```json
{ "message": "give skill 2 a heavy ground slam", "grudgeId": "GRDG-XXXXXX", "weaponType": "hammer" }
```

Response: `{ "reply": string, "actions": Action[], "source": "gemini" | "fallback" }`
(see `AiAssistantResponse` in `@workspace/game-content`).

### Model key (Gemini)

The brain calls **gemini-2.5-flash** via the Generative Language API, grounded on
`ANIM_LIBRARY` + `WEAPON_SKILL_TREES`. Set the key as a Worker secret:

```bash
wrangler secret put GEMINI_API_KEY
```

### Graceful fallback (no key)

If `GEMINI_API_KEY` is unset **or** any Gemini call fails (network / quota / bad
JSON), the worker falls back to the deterministic keyword planner in
`@workspace/game-content` (`fallbackAiPlan`). It scores baked clips against the
request and surfaces ~3 previewable candidates, plus a VFX colour/intensity patch
when colour/effect intent is detected. `source` is `"fallback"` in that case, so
the client can label the reply. The endpoint therefore always returns usable
proposals — a key only improves quality, it is never required to function.

### Client wiring

grudge-game points at the worker with `VITE_AI_WORKER_BASE` (bare origin; the
client appends `/api/ai`). When the worker is unreachable the chat panel reports
the assistant is offline; durable skill data (bindings + VFX overrides) degrades
to localStorage independently via the `api-server` client.

**Vercel (grudge6.grudge-studio.com):** Project → Settings → Environment Variables:

```
VITE_AI_WORKER_BASE = https://grudge-worker.<your-subdomain>.workers.dev
```

Redeploy after setting. The World Agent panel (EDIT dock) sends a live context
snapshot each message: player position, parkour/physics, skill bindings, loco
behavior overrides, equipment meshes, collider QA zones, animation catalog size,
and recent gameplay logs.

### What the agent can propose

| Action kind | Applies to |
|-------------|------------|
| `animation` | Weapon skill slots 1–6 (preview + bind) |
| `locoBehavior` | Climb, swim, land, dodge roll, wall-run, etc. |
| `vfx` | Skill VFX colours / radius / impulse |
| `physicsTune` | Gravity + agility burst |
| `parkour` | Enable/disable wall-run training |
| `appearance` | Show/hide equipment mesh by name |
| `catalog` | Animation metadata (api-server) |

All proposals require player confirmation — nothing auto-applies.
