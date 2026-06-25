---
name: arpg weapon seating headless verifier
description: How attachRotDeg defaults for arpg-game guns are derived/validated headlessly, and what the verifier can and cannot prove.
---

# arpg weapon seating headless verifier

`scripts/src/verify-weapon-seating.ts` derives the `attachRotDeg` catalog defaults in
`lib/character-kit/src/weapons.ts` so equipped guns point DOWN RANGE in the arpg-game
shooting range. WebGL is GPU-less in the sandbox, but the *geometry* is fully numeric.

## The reference axis that actually works
"Down range" is a FIXED bind-pose group-forward (`computeBindForward`: shoulder-cross
in bind pose, sign from toes) → forward≈(0,0,1). This is the axis Mixamo aim clips are
authored against. **Earlier wrong attempts:** shoulder-cross in a posed stance, or
hips-rotated forward — both gave forward·forearm only ~0.26–0.33. The bind-pose
forward gives forward·forearm 0.86–0.96 across all stances. If you ever re-derive the
reference, validate it with forward·forearm, not by eye.

## Faithful attach is mandatory
The verifier MUST attach the weapon under the REAL RightHand bone with scale comp
`1/handWorldScale` and read the barrel through the full parent chain — identical to
`HeavyRig.applyWeaponPose`. Measuring on a bare weapon group gives the wrong answer
because the Mixamo hand bone is not unit-scaled (world scale ~0.13).

## Scoring (3 DOF, not 2)
Barrel direction is only 2 DOF; a perfectly-aimed gun can still be ROLLED 90° on its
side. Score = `dot(barrel,forward) − 0.5·|barrel.y| + 0.4·|vert.y|` where barrel =
longest mesh axis, vert = second-longest. The `|vert.y|` term keeps the gun upright.
**Known limitation:** `|vert.y|` is sign-agnostic, so a 180° upside-down roll scores
equal — the verifier cannot tell upright from inverted. Resolve that one flip via the
live in-game tuner, not headlessly.

## Confidence = barrel-axis dominance
`dominance = longest/next-longest` mesh axis. HIGH (auto-apply) needs dot>0.85 &
level<0.2 & dominance≥1.6. Near-cubic meshes (shotgun GLB 848×640×480, dom 1.33;
grenade dom 1.28) are LOW: the barrel axis is ambiguous, so their defaults are
provisional — hand-tune in the live tuner.

## When weapon defaults change
Bump the tuner `STORAGE_KEY` in `artifacts/arpg-game/src/scene/weaponState.ts`
(currently v5) so stale per-weapon overrides tuned against the old broken pose don't
re-break the new defaults.

**Why:** the previous catalog `[0,90,0]` was sideways/backward for every gun (rifles
barrel·fwd=-0.62). The verifier is the single source of truth for these numbers; trust
its dot/level/dominance over visual guessing, which is impossible in the sandbox.
