# ARPG Game (shooter lab)

Third-person shooter lab on `@workspace/character-kit` — Heavy / Racalvin / race rigs, weapon catalog, obstacle course, Danger Room, HYDRA HUD.

| | |
|--|--|
| **Live** | [arpg-game-grudgenexus.vercel.app](https://arpg-game-grudgenexus.vercel.app/) |
| **Package** | `@workspace/arpg-game` |
| **Path** | `artifacts/arpg-game` |
| **Vercel team** | `grudgenexus` |

## Quick start

```bash
# from monorepo root
pnpm install
pnpm --filter @workspace/arpg-game run copy-assets   # stage weapons / heavy / danger packs
pnpm --filter @workspace/arpg-game run dev
```

```bash
pnpm --filter @workspace/arpg-game run typecheck
pnpm --filter @workspace/arpg-game run build          # asset staging + Vite
pnpm --filter @workspace/arpg-game run test:course    # headless course / ballistics math
```

## Canonical architecture (weapon + anim)

Shared kit (three-only, no React) lives in `lib/character-kit`. The leaf owns the frame loop.

| Piece | Role |
|-------|------|
| `HeavyRig.tsx` | Player controller, equip, foot IK, post-mixer seating + grip IK + barrel aim |
| `arpgAnimDirector.ts` | Loco blend + overlay channel; **owns `mixer.update(dt)`** every frame |
| `dirLocoBlend.ts` | 8-way idle/walk/run/sprint; `setLocoScale` under overlays; `setAiming` slows gait |
| `weaponState.ts` | Tuner store — key **`arpg-weapon-tuner:v7`** (attach always reseeded from catalog) |
| `lib/character-kit/src/weapons.ts` | Catalog: meshes, attach defaults, mag/fireRate/ballistics |
| `lib/character-kit/src/weaponGrip.ts` | Per-kind support-IK weights + **left-hand roll only** |
| `lib/character-kit/src/twoBoneIk.ts` | `solveTwoBoneIk` / `solveTwoBoneIkBlended` (post-mixer) |

### Invariants (do not regress)

1. **Guns parent to the right hand.** Never apply a per-frame wrist roll to that bone (`handRollRightDeg` must stay `0`). Palm seating belongs in `attachRotDeg` / stance clips.
2. **`ArpgAnimDirector.update(dt)` must call `mixer.update(dt)`.** Without it, skeleton poses freeze while post-mixer grip rolls still run → compounding spin.
3. **Frame order:** input/loco intent → **director (mixer)** → foot IK → `applyWeaponPose` / barrel aim / bow draw IK.
4. **Attach transform is absolute each frame** (catalog/tuner eulers XYZ deg + hand world-scale compensation). Never accumulate.
5. **Storage key bump** when catalog attach defaults or mesh pivots change (`arpg-weapon-tuner:vN`). Attach pose is reseeded from catalog on load; only camera / enabled / weaponId / gripIk restore from localStorage.

### Gun spin fix (2026-07, `cb961b4`)

**Symptom:** weapons spun wildly as soon as equipped.

**Causes:** director stub never advanced the mixer; `handRollRightDeg` twisted the weapon parent; edit mode posed before mixer.

**Fix:** restore mixer in the director; force right-hand roll to 0; director → pose order; tuner `v7`.

## Weapon catalog + tuner

- Pack FBX nodes: grenade, pistol, M4, AK, marksman, sniper (`weapon-pack.fbx`).
- Self-contained GLBs: shotgun (`shotgun-12gauge.glb`), bow (`bow.glb`).
- Gameplay-only fields (`semiAuto`, `scopeFov`, mag, fireRate) stay on `WeaponDef` — **not** in `WeaponOverride`.
- Headless seating: `scripts/src/verify-weapon-seating.ts` (barrel down-range).
- Live GPU seating: lab weapon panel + pause/edit mode (Tab).

## Deploy

```bash
git push github feat/gameplay-modes-weapon-pose   # or main after merge
# Vercel project for this artifact auto-builds, or:
pnpm --filter @workspace/arpg-game run build
```

Monorepo deploy notes: [DEPLOY.md](../../DEPLOY.md) · [README.md](../../README.md)  
Agent memory: `.agents/memory/arpg-weapon-mixer-grip.md`, `arpg-weapon-pack-catalog.md`.
