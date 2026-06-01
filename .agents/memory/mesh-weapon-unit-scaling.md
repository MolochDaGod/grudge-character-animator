---
name: Character/weapon unit scaling
description: How mesh + standalone-weapon sizing works in the character-viewer, and why the "100x oversized" premise didn't reproduce.
---

# Toon_RTS mesh & weapon unit scaling

The character-viewer auto-fits each race FBX by computing a body bounding box
over **SkinnedMesh parts only**, then `fbx.scale = 2 / bodyMaxDim`. Static
meshes (weapons/shields/extras) inherit that one uniform scale.

## Key fact (verified against the real FBX bytes, all 6 races)
Every mesh in this asset pack — skinned body parts AND static weapons/shields/
extras — is authored in **one consistent unit**: local node scale ≈1 and raw
geometry extents in the ~18–90 range (bodies ~63, spears/staves ~76–89,
shields ~30–55). Hand bones (`Bip001 R/L Hand`) have world scale 1.0 in bind
pose. **No mesh is order-of-magnitude oversized.**

Standalone equipment FBXs (`*/models/equipment/*.FBX`) load at the same units
(maxDim 30–89, all <100), so the old `maxDim > 100 ? 1/maxDim : 1` heuristic
**never fired** — and if it ever did, it would have shrunk a big weapon to
near-invisible, not enlarged it. A standalone weapon attached at local scale 1
to a hand bone (which already carries the fit scale) renders ~2 units — correct.

**Why this matters:** the "100x oversized meshes" bug premise does NOT reproduce
on current assets. Don't burn time hunting a live repro — it was likely a
defensive/hardening request, or aimed at future replacement assets.

## The robust fix in place
`powerOfTenScale(reference, current)` in `Scene.tsx` snaps only
*order-of-magnitude* unit mismatches (returns 1 for same-magnitude, 0.01 for a
~100x mismatch). Applied two ways:
- Load time: each non-skinned mesh is normalized to the body's median skinned
  effective scale (no-op on clean assets; corrects a hypothetical 100x mesh).
  Body raw extent is stashed at `fbx.userData.bodyRawMax`.
- Weapon attach: `weaponScale = powerOfTenScale(bodyRawMax, weaponRawMax)`,
  replacing the brittle `> 100` magic number.

**Why power-of-ten (not exact ratio):** legit author variation exists (ELF heads
~1.145, ORC bodies ~1.029); forcing exact equality would wrongly resize those.
Snap only at ≥~3.16x (log10 rounding boundary).

## Sandbox limitation
WebGL context cannot be created in the agent sandbox ("Could not create a WebGL
context"), so app-preview screenshots show no 3D model and the `[AnimLoader]
Load error` is expected there. Verify FBX/scale logic with headless Node +
FBXLoader (needs DOM polyfills: `global.self/window`, and a `document` whose
`createElement`/`createElementNS` return a stub with `addEventListener`).
