---
name: arpg-game combat/controls pass
description: arpg-game Heavy TPS lab — action state machine, grenade knockback seam, dual A/D semantics, and confirmed asset gaps (no bow/throw clip/enemies).
---

# arpg-game combat & controls

The arpg-game artifact is a Mixamo "Heavy" third-person-shooter **lab** (not the
GRUDGE Bip001 pipeline — Heavy uses `mixamorig:` bones, lives in `lib/character-kit`
`heavyClips.ts`, NO Bip001 retarget).

## One-shot action state machine (HeavyRig.tsx)
- Roll / melee / throw are controller-driven one-shots in a single `actionRef`
  (`{kind,t,dur,dirX,dirZ,spawned}`), gated to start only when grounded + no action
  active. Displacement/projectile timing is driven by the **frame loop**, NOT the clip,
  so the action fires immediately; the body clip loads async and only takes over if a
  **monotonic `actionTokenRef`** still matches (slow/late clip resolve can't preempt a
  newer action — same burst-window pattern as the /world anim preview seam).
- Completion sets `currentKeyRef = "__action_end__"` (a sentinel that matches no real
  clip key) to FORCE the next-frame locomotion crossfade to re-fire after the action
  faded the loco action out.
- **Why throw has no body animation:** the Heavy asset pack ships only Mauser98 rifle +
  Grenade meshes and a generic Grenade-throw is absent — throw is projectile-only,
  locomotion keeps playing underneath. Roll reuses `action/falling-to-roll`, melee reuses
  `extra/sword-and-shield-slash`. The pistol pack is NOT full 8-dir (forward/back/arc/
  strafe only) — `pistolClipKey` maps onto that partial set.

## Confirmed asset gaps (report, never fabricate)
- **No bow model or bow anims** (only Mauser98 rifle + Grenade weapon meshes).
- **No dedicated throw clip.**
- **No enemies** — the `knockback` impulse seam in `grenades.ts` currently only moves the
  player; enemies would read the same exported `knockback`/blast radius once they exist.

## Grenade seam (grenades.ts)
- Framework-free fixed pools (`grenades[]`/`blasts[]`), zero per-throw alloc; ballistic
  integrator (no Rapier in arpg-game); blast applies a **radial decaying knockback**
  (`exp(-7*dt)` decay) applied to `playerPos` in the rig frame loop. `<Grenades/>` is a
  pooled renderer that calls `updateGrenades(dt)` once per frame.

## Dual A/D semantics (inputState.ts)
- A/D **while RMB/aim held** → queues a dodge roll (`rollQueued`+`rollDir`, guarded by
  `!e.repeat`). A/D **without aim** → normal run-left/right locomotion (untouched).
- RMB = aim-down-sights (`input.aim`); LMB = melee (`meleeQueued`); G = throw (`throwQueued`).

## Origin-circle "duplication" bug
- Was a static ground ring pinned to the world origin (`OriginRing`) — once the character
  walked away it read as a second abandoned circle. Fixed by `PlayerMarker` (Ground.tsx)
  that tracks `playerPos` each frame at fixed y.

WebGL is GPU-less in this sandbox → "Error creating WebGL context" is EXPECTED; verify via
typecheck, not runtime. `validate` fails locally only on `validate-anim-catalog` (baked
clips live on R2, absent locally) — unrelated env block.
