# ARPG Game (shooter lab)

Third-person shooter lab built on `@workspace/character-kit` — Heavy / Racalvin / race rigs, weapon catalog, obstacle course, Danger Room, HYDRA HUD.

**Live:** [arpg-game-grudgenexus.vercel.app](https://arpg-game-grudgenexus.vercel.app/)  
**Package:** `@workspace/arpg-game` · path `artifacts/arpg-game`

## Quick start

```bash
# from monorepo root
pnpm install
pnpm --filter @workspace/arpg-game run copy-assets   # stage weapons / heavy / danger packs
pnpm --filter @workspace/arpg-game run dev
```

```bash
pnpm --filter @workspace/arpg-game run typecheck
pnpm --filter @workspace/arpg-game run build          # Vite + asset staging
```

## Architecture (weapon + anim)

| Piece | Role |
|-------|------|
| `HeavyRig.tsx` | Player controller, equip, foot IK, post-mixer weapon seating + support-hand grip IK |
| `arpgAnimDirector.ts` | Locomotion blend + overlay channel; **must** call `mixer.update(dt)` every frame |
| `dirLocoBlend.ts` | 8-way idle/walk/run/sprint band blend; `setLocoScale` under overlays |
| `weaponState.ts` | Live tuner store (`localStorage` key `arpg-weapon-tuner:v7`) |
| `lib/character-kit/src/weapons.ts` | Catalog defaults (`attachPos` / `attachRotDeg` / foregrip) |

Frame order that keeps guns stable:

1. Input / locomotion intent  
2. `ArpgAnimDirector.update(dt)` → loco weights + overlay ramp + **`mixer.update(dt)`**  
3. Foot IK  
4. `applyWeaponPose()` — absolute attach transform; left-hand grip IK only (never roll the right hand; it parents the gun)

### Gun spin fix (2026-07)

**Symptom:** weapons spun with wild wrist motion as soon as equipped.

**Cause:**

1. Production `ArpgAnimDirector` advanced loco weights but never the mixer — bone poses froze while post-mixer wrist rolls still ran.  
2. `weaponGripProfile.handRollRightDeg` twisted the **right** hand (weapon parent) every frame, spinning the gun mesh.  
3. A broken edit-mode path called `applyWeaponPose` *before* `mixer.update`.

**Fix:**

- Director always calls `mixer.update(dt)` after loco/overlay weight resolve.  
- `handRollRightDeg` forced to **0** for all kinds; only support-hand roll remains.  
- Frame order: director → foot IK → `applyWeaponPose` / barrel aim.  
- Tuner storage `arpg-weapon-tuner:v7` reseeds attach pose from the catalog.

## Weapon tuner

Open the lab weapon panel / edit mode:

- Per-weapon attach position, rotation (XYZ deg), scale, foregrip  
- Grip IK toggle (two-handed)  
- Over-shoulder camera knobs  

Catalog seating is verified headlessly by `scripts/src/verify-weapon-seating.ts` (barrel down-range). GPU-only fine tuning stays in the tuner; attach pose is always reseeded from catalog on load so stale localStorage cannot re-break guns.

## Deploy

Vercel project for this artifact (team **grudgenexus**). Typical flow:

```bash
git push github feat/gameplay-modes-weapon-pose   # or main after merge
# Vercel auto-build, or:
pnpm --filter @workspace/arpg-game run build
```

See monorepo [DEPLOY.md](../../DEPLOY.md) and [README.md](../../README.md).
