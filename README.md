# GRUDGE Character Animator

pnpm monorepo for **GRUDGE** — character lab (`character-viewer`), playable world (`grudge-game`), and TPS shooter lab (`arpg-game`).
Full architecture, commands, and deployment: see [replit.md](./replit.md) and [DEPLOY.md](./DEPLOY.md).

**Live:** [grudge6.grudge-studio.com](https://grudge6.grudge-studio.com) · **ARPG lab:** [arpg-game-grudgenexus.vercel.app](https://arpg-game-grudgenexus.vercel.app/) · **Repo:** [MolochDaGod/grudge-character-animator](https://github.com/MolochDaGod/grudge-character-animator)

## Quick start

```bash
pnpm install
pnpm --filter @workspace/grudge-game run dev    # http://localhost:22711/game/
pnpm --filter @workspace/arpg-game run dev      # TPS shooter lab (see artifacts/arpg-game/README.md)
```

Local dev loads baked clips from R2 when `artifacts/grudge-game/.env.local` sets:

```env
VITE_ASSET_BASE=https://assets.grudge-studio.com
```

## ARPG weapon / anim notes

Equipped guns parent to the **right hand**. `ArpgAnimDirector.update(dt)` must call **`mixer.update(dt)`** every frame before post-mixer grip IK. Never roll the right wrist per-frame (spins the gun); support-hand roll is absolute from the forearm. Details + history: [artifacts/arpg-game/README.md](./artifacts/arpg-game/README.md).

## Recent features (commit `bec2f9c`)

| Feature | Route | How to test |
|---------|-------|-------------|
| Pirate island char-select backdrop | `/game/classes` | Island orbits behind race/class UI |
| Parry / block clash | `/game/world` | Tap **F** during dummy windup = parry; hold **F** = block |
| Dodge smoke | `/game/world` | Double-tap WASD to dodge — smoke at feet |
| Earthquake VFX | `/game/world` | Parry knockback, wall slam, sprint/jump/double-jump |
| Effect Library | `/game/world` | HUD panel — deploy 14 catalog spells (fireball, frost wave, getsuga, …) |
| VFX GLB pack | CDN | `https://assets.grudge-studio.com/models/vfx/` |

### Combat controls (`/world`)

- **F** (tap) — parry pose; overlaps Shadow Lunge parry window → stun + clash bounce
- **F** (hold >220ms) — sustained block; wider absorb window, softer bounce
- **Double-tap WASD** — directional dodge + teleport smoke
- Training dummies spawn south of player with arena walls for wall-slam knockback

## Verify before ship

```bash
# Typecheck (must pass)
pnpm --filter @workspace/grudge-game run typecheck

# Production build (must pass)
pnpm --filter @workspace/grudge-game run build

# Graphics-free /world math harness (233 checks)
pnpm --filter @workspace/grudge-game run test:world
```

| Check | Status (2026-07-05) |
|-------|---------------------|
| `grudge-game` typecheck | Pass |
| `grudge-game` build | Pass (~26s) |
| `test:world` headless harness | Pass — 233 checks (skillVfx, AoE, parkour, parry math, Effect Library catalog) |
| R2 `models/vfx/*` + `models/environment/*` | 19/19 on `assets.grudge-studio.com` |
| Effect Library catalog | 14 deployable entries in `lib/game-content/src/vfxEffectCatalog.ts` |

GPU browser smoke test (manual):

1. `/game/classes` — pirate island visible, UI clickable on top
2. `/game/world` — dodge smoke, parry clash blink, earthquake on slam

## Asset pipeline

Staged locally:

```
artifacts/grudge-game/public/assets/vfx/          # combat VFX GLBs + manifest.json
artifacts/grudge-game/public/assets/environment/  # island / props
```

Upload to R2:

```bash
pnpm --filter @workspace/scripts run upload-vfx-r2
# needs R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY
# or: wrangler r2 object put grudge-assets/models/vfx/<file> --remote --file=...
```

Runtime URL resolution: `artifacts/grudge-game/src/pages/world/vfx/vfxCatalog.ts`
(dev → `public/assets/`, prod → `assets.grudge-studio.com/models/...`).

## Commit & push

```bash
git add <files>
git commit -m "feat(world): your message"
git push github main --no-verify
```

Remote: `github` → `https://github.com/MolochDaGod/grudge-character-animator.git`