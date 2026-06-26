---
name: Bip001 animation mesh-stretch root cause
description: Why Toon_RTS / Mixamo-derived Bip001 clips warp the character mesh, and the rotation-only fix
---

# Bip001 animation stretching — measured root cause + fix

**Symptom:** playing a Bip001 animation clip on a Toon_RTS character (R3F/Three.js)
stretches/warps the mesh instead of conforming to it.

**Root cause (measured, not guessed):** clips exported via FBX2glTF / from Unity
bake a TRANSLATION track onto every bone, including bone-offset bones
(`Bip001 L Clavicle`, `Bip001 Spine`, `Bip001 Neck`) and the root. Those tracks are
CONSTANT (carry no motion) but their values were authored against a
different-proportioned skeleton, e.g. idle clip `Bip001 L Clavicle`=[0.1111,…] vs the
character model's true rest offset [0.1293,…]. The mixer overwrites the model's real
bone lengths with the clip's lengths every frame → skin dragged to wrong positions.
Also: the character model's root `Bip001` carries scale 2.540 (inches→cm Unity export);
the model rest hip is y=0.735 while clips encode y≈0.47, another mismatch.

**Fix (same principle as Unity Humanoid avatar): transfer ROTATIONS only.**
Filter the clip to `*.quaternion` tracks before `mixer.clipAction(clip)`. Bone
lengths then come from the model skeleton (correct proportions); rotations drive the
motion. These clips are in-place (root translation constant) so dropping translation
loses no motion. Implemented as `toRotationOnlyClip()` in AnimationLoader.

**Why:** Three.js has no humanoid-avatar abstraction; the mixer binds tracks to bones
by name and applies whatever is in them, including harmful bone-length translations.

**Mixamo note:** runtime mixamo→Bip001 retarget in Three.js is NOT solvable cleanly
(no avatar layer). The production R2 pipeline retargets OFFLINE (Unity/Blender) into
Bip001 namespace, then FBX2glTF→GLB. Local Toon_RTS anim FBXs are ALREADY Bip001
namespace (21 bones, zero mixamorig) so they play directly once rotation-only.
