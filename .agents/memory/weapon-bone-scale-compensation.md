---
name: Weapon/prop attach must compensate for rig bone world-scale
description: Why props attached to Mixamo (Heavy/soldier) hand bones render ~13% size unless you divide out the bone world scale
---

# Attaching a prop to a non-unit-scaled rig bone

`normalizeHeavy` (lib/character-kit) fits the Heavy/soldier Mixamo FBX to human
height by scaling the whole model GROUP (`fbx.scale.setScalar(...)`). Mixamo FBX
are exported oversized, so the resulting group scale — and therefore EVERY bone's
WORLD scale — is ~0.13 (NOT 1). The skinned body looks correct because its mesh
is in native units scaled down by the same group.

`loadWeaponMesh` normalizes weapon geometry to TRUE world units (e.g. pistol
0.42). Parenting that mesh under the hand bone (`handBone.add(mesh)`) makes it
inherit the bone's ~0.13 world scale → it renders at ~13% (~5cm pistol) and looks
absent. No error fires — the mesh is just tiny.

**Rule:** when attaching a prop to a rig bone, divide out the bone's world scale.
Capture `1 / handBone.getWorldScale().x` at attach time and bake it into the
prop's local scale, so the catalog's normalized size renders at true world size
and the user-facing `attachScale` stays a clean 1.0 multiplier.

**Why:** "weapons not rendering" was actually weapons rendering at ~13% size; the
bone world scale (verified 0.1295 for heavy.fbx) was silently shrinking them.

**How to apply:** sample the bone world scale per-attach (not a constant) so it
works for any character with its own rig scale (Heavy vs soldier skins).
`localToWorld`-based grip IK and bone-local `attachPos` offsets are unaffected /
self-correct. When a scale-semantics fix like this lands, bump the persisted
tuner storage key so pre-fix user `attachScale` values don't over-scale.

Headless check (sandbox has no GPU): parse the FBX with `FBXLoader.parse`
(polyfill `globalThis.window.URL.createObjectURL` — heavy.fbx has an embedded
image that crashes parseImages otherwise), run `normalizeHeavy`, then read the
hand bone's `getWorldScale`.
