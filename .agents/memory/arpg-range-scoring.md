---
name: arpg-range practice-range scoring
description: How the arpg-game shooting-range scoring/streak/timed-challenge mini-game is wired and what stays in lockstep.
---

# arpg-game practice-range scoring

The shooting range (LabPage) is a scored mini-game on top of the hitscan resolver.

- **Zone scoring lives in `aimMath.ts`** (`popupHitScore`, `plateHitScore`,
  `streakMultiplier`, `ZONE_POINTS`) — pure, headless-testable, derives the
  head/center/body or bull/inner/outer zone from the `resolveShot` strike point.
- **Lockstep constraint:** the scoring zone radii/fractions (`PLATE_BULL_R`,
  `PLATE_INNER_R`, `POPUP_CENTER_R`, `POPUP_HEAD_FRAC`) MUST mirror the visual
  geometry drawn in `Targets.tsx` (plate ring radii 0.16/0.4, chest dot r≈0.16,
  head silhouette in the top slice). Change one → change the other or the scored
  zone won't match what the player aims at. No validator enforces this.
- **Pop-up head caveat:** the head box (`Targets.tsx`) renders slightly ABOVE the
  hit box top, so only the lower head band (≈ top 20% of the box) is actually
  hittable — head shots are intentionally precise. Don't "fix" by widening the
  box: `def.pos`/`def.half` are shared by both the hit box AND visual placement
  (`getHittableTargets` + `Targets.tsx` hinge/board offsets are coupled).
- **Store** (`shooting.ts` RangeStats): score/streak/multiplier accrue in `free`
  mode always, in `timed` mode only while `running`. `registerShotFired(hit)`
  breaks the streak on a miss; `registerHit(id, point)` awards `base*multiplier`.
  Timed countdown ticks inside `updateShooting(dt)`; best score per duration
  persists to `localStorage["arpg-range-best"]`. `resetRange()` → idle/free.
- **Verification:** GPU-less sandbox can't render the HUD (WebGL fails, scene
  never reaches `ready`), so the gate is `test:course` (headless harness) +
  typecheck. Visual HUD still needs a real GPU browser.
