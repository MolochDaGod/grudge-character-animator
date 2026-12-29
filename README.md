# GRUDGE Character Animator

pnpm monorepo for **GRUDGE** — character lab (`character-viewer`), playable world (`grudge-game`), and TPS shooter lab (`arpg-game`).

Full architecture, commands, and deployment: see [replit.md](./replit.md) and [DEPLOY.md](./DEPLOY.md).

| Surface | Live |
|---------|------|
| Character lab / studio | [character.grudge-studio.com](https://character.grudge-studio.com) |
| World / codex | [grudge6.grudge-studio.com](https://grudge6.grudge-studio.com) |
| ARPG shooter lab | [arpg-game-grudgenexus.vercel.app](https://arpg-game-grudgenexus.vercel.app/) |
| Repo | [MolochDaGod/grudge-character-animator](https://github.com/MolochDaGod/grudge-character-animator) |

## Quick start

```bash
pnpm install
pnpm --filter @workspace/grudge-game run dev    # http://localhost:22711/game/
pnpm --filter @workspace/arpg-game run dev      # TPS lab — see artifacts/arpg-game/README.md
```

Local `/world` loads baked clips from R2 when `artifacts/grudge-game/.env.local` sets:

```env
VITE_ASSET_BASE=https://assets.grudge-studio.com
```

## Artifacts

| Package | Role |
|---------|------|
| `@workspace/character-viewer` | 3D asset / animation lab |
| `@workspace/grudge-game` | Playable codex + `/game/world` |
| `@workspace/arpg-game` | TPS shooter lab (Heavy, weapons, course, Danger Room) |
| `@workspace/character-kit` | Three-only shared loaders, weapons, clips, IK (no React) |
| `@workspace/game-content` | Shared game data / combat / VFX catalogs |

Leaf artifacts **must not** import each other — share via `lib/*` only.

## ARPG weapon / anim (canonical)

Equipped guns parent to the **right hand**.

1. `ArpgAnimDirector.update(dt)` **must** call `mixer.update(dt)` every frame.  
2. **Never** apply per-frame wrist roll to the right hand (`handRollRightDeg === 0`); it spins the gun. Support-hand roll + blended foregrip IK only.  
3. Frame order: director (mixer) → foot IK → `applyWeaponPose`.  
4. Attach pose is absolute from catalog/tuner; storage key `arpg-weapon-tuner:v7` reseeds attach from catalog on load.

Details: [artifacts/arpg-game/README.md](./artifacts/arpg-game/README.md) · agent memory [`.agents/memory/arpg-weapon-mixer-grip.md`](./.agents/memory/arpg-weapon-mixer-grip.md).

## Recent features

| Feature | Where | Notes |
|---------|-------|--------|
| Spar mode | `character-viewer`, Combat → Spar mode | watch or fight an AI opponent from any era: six profiles, from passive dummy to boss, with a difficulty setting (#19) |
| Shared anim bank + blend layer | `character-viewer`, Anim → Blend layer | one bank, blend graph and state machine for every era: [ANIMATION_BLEND_AI.md](./artifacts/character-viewer/docs/ANIMATION_BLEND_AI.md) (#19) |
| Weapon and tool hit volumes | `character-viewer`, `/viewer?era=warlords` | grips, tip and edge capsules, impact windows, debug overlay: [table](./artifacts/character-viewer/docs/warlords-item-combat-profiles.md) (#18) |
| Class skills on baked clips | `character-viewer` | all 33 skill animation keys resolve to a clip (#17) |
| Real Run, separate Dodge Roll | Anim library | Run had been playing the roll (#16) |
| Gun spin fix | `arpg-game` | mixer + no right-hand roll (`cb961b4`) |
| HYDRA combat chrome | `arpg-game` | player/target frames, orbs, log |
| Gameplay modes | `arpg-game` | combat / harvest / build strip |
| Pirate island char-select | `/game/classes` | orbit island backdrop |
| Parry / block + dodge smoke | `/game/world` | F tap/hold; double-tap WASD |
| Effect Library + VFX pack | `/game/world` + R2 | `assets.grudge-studio.com/models/vfx/` |

### Combat controls (`/world`)

- **F** (tap) — parry; overlaps Shadow Lunge window → stun + clash  
- **F** (hold >220ms) — sustained block  
- **Double-tap WASD** — directional dodge + smoke  

## Verify before ship

```bash
pnpm --filter @workspace/grudge-game run typecheck
pnpm --filter @workspace/grudge-game run build
pnpm --filter @workspace/grudge-game run test:world

pnpm --filter @workspace/arpg-game run typecheck
pnpm --filter @workspace/arpg-game run test:course
BASE_PATH=/ VITE_ASSET_BASE= pnpm --filter @workspace/arpg-game run build
```

| Check | Notes |
|-------|--------|
| `grudge-game` typecheck / build | Required for world ship |
| `test:world` | Headless math (skillVfx, AoE, parkour, parry, catalog) |
| `test:studio-blend-spar` | Blend graph and Spar AI: `pnpm --filter @workspace/scripts run test:studio-blend-spar` |
| `arpg-game` typecheck / `test:course` | Shooter lab — **129** headless checks |
| `arpg-game` prod build | Must match Vercel `BASE_PATH=/` |
| Item feed (optional) | `objectstore.grudge-studio.com/master-items.json` |
| R2 VFX + environment | `assets.grudge-studio.com/models/...` |

**ARPG ship notes:** [updates/arpg-ship-ready.md](./updates/arpg-ship-ready.md) · [artifacts/arpg-game/README.md](./artifacts/arpg-game/README.md)

GPU smoke (manual):

1. `/game/classes` — island + UI  
2. `/game/world` — dodge smoke, parry clash  
3. ARPG live — equip rifle/shotgun: **no spin**, stance idle holds, grip IK stable  

## Asset pipeline

```
artifacts/grudge-game/public/assets/vfx/          # combat VFX GLBs + manifest
artifacts/grudge-game/public/assets/environment/  # island / props
artifacts/arpg-game/public/assets/grudges/        # heavy, weapons, course
```

```bash
pnpm --filter @workspace/scripts run upload-vfx-r2
# needs R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY
```

Runtime: grudge-game `vfxCatalog.ts` (dev → `public/assets/`, prod → CDN).

## Commit & push

```bash
git add <files>
git commit -m "docs: your message"
git push github <branch> --no-verify   # if git-lfs missing on PATH
```

Remote: `github` → `https://github.com/MolochDaGod/grudge-character-animator.git`
