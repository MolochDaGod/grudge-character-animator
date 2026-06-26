# Deploying the GRUDGE api-server to Railway

The `api-server` is an Express 5 + Drizzle/Postgres service that acts as the
durable store for GRUDGE:

- **Overrides** layered on top of the read-only `@workspace/game-content`
  baseline — animation overrides, tool overrides, and harvest tool/anim
  transforms (the `/game/harvest` 3D editor writes here).
- **Character base store** — the 24-Warlord roster + gear/class presets
  (read-only baseline, seeded idempotently on boot) and **per-player saves**
  (read/write).

The whole repo is a pnpm monorepo. esbuild (`build.mjs`) bundles the server and
all workspace libs into a single `artifacts/api-server/dist/index.mjs`, so the
runtime only needs Node + that bundle.

> **Division of labour:** the agent writes/maintains all code and config in this
> repo. **You** run the Railway deploy with your own account/credentials.

---

## What's already in the repo

- `railway.json` (repo root) — builder + start command + healthcheck.
- `nixpacks.toml` (repo root) — Nixpacks phases (Node 24 + pnpm 9, install,
  esbuild build).
- Healthcheck endpoint: `GET /api/healthz`.

You do **not** need a Dockerfile — Nixpacks handles the build.

---

## One-time setup

1. **Create the project**
   - Install the CLI: `npm i -g @railway/cli`, then `railway login`.
   - From the repo root: `railway init` (or create a project in the dashboard
     and `railway link` it).

2. **Provision Postgres**
   - Dashboard → **New → Database → PostgreSQL**, or `railway add --database postgres`.
   - Railway exposes the connection string as `DATABASE_URL` on the database
     service. Reference it from the api-server service as a shared variable
     (`DATABASE_URL = ${{Postgres.DATABASE_URL}}`) so the server picks it up.

3. **Set environment variables** on the api-server service:
   - `DATABASE_URL` — from the Postgres service (see above).
   - `NODE_ENV=production`.
   - **Do not set `PORT`** — Railway injects it automatically and the server
     reads `process.env.PORT`.

4. **Push the database schema** (the server seeds rows but does **not** create
   tables). Run drizzle-kit against the Railway database once, and again
   whenever the schema in `lib/db` changes:

   ```bash
   # Use the Railway Postgres connection string for this command only.
   DATABASE_URL="<railway postgres url>" pnpm --filter @workspace/db run push
   ```

   You can copy the URL from the Railway dashboard (Postgres service →
   Variables → `DATABASE_URL`) or pipe it through the CLI:
   `railway run --service Postgres pnpm --filter @workspace/db run push`.

---

## Deploy

From the repo root:

```bash
railway up
```

Railway will:

1. `pnpm install --frozen-lockfile`
2. `pnpm --filter @workspace/api-server run build` (esbuild → `dist/index.mjs`)
3. Start `node --enable-source-maps artifacts/api-server/dist/index.mjs`
4. Poll `GET /api/healthz` until healthy.

On boot the server idempotently seeds the roster (24 heroes) and gear presets
(30 rows). Re-running the deploy is safe — the seed upserts.

---

## Point grudge-game at the Railway backend

The grudge-game client reads the API base from `VITE_API_BASE` (falls back to
the same-origin `/api` proxy in dev). To use the Railway service from a
deployed/standalone grudge-game, set:

```
VITE_API_BASE=https://<your-service>.up.railway.app
```

> **Do not append `/api`.** The generated client request paths already include
> the `/api` prefix, so a base ending in `/api` would produce `/api/api/...`
> and 404. Use the bare origin.

(Use the public domain Railway assigns under the service's **Settings →
Networking → Public Networking**.) CORS is open (`app.use(cors())`), so the
browser can call it cross-origin.

---

## Verify

```bash
curl https://<your-service>.up.railway.app/api/healthz
curl https://<your-service>.up.railway.app/api/roster        # 24 heroes
curl https://<your-service>.up.railway.app/api/presets       # 30 presets
```

If `/healthz` is green but `/roster` is empty, the schema push (step 4) didn't
run against the Railway database — re-run it and redeploy.
