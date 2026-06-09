---
name: Modular hat attach in /world
description: How modular gear (a hat GLB) is attached/auto-fit/tuned on the live character in grudge-game /world, and how placement was validated without a GPU.
---

Proof-of-concept for modular equipment on the unified Bip001 skeleton in
grudge-game `/world`.

**Bone:** `Bip001_Head`. Its world quaternion is IDENTICAL across all 6 races
(`~[0.734, 0.679, 0, 0]`, a 180° flip — the bone frame is heavily rotated vs
world), and bone world scale is uniform ~0.03. So the hat must be counter-rotated
to upright and auto-scaled per character.

**Attach structure (child of bone):** anchor (position = bone-local crown,
quaternion = upright-relative-to-body) → tuner (world-unit nudges ÷ boneWorldScale)
→ scaler (baseScale × userScale) → hat clone. Being a bone child, the hat rides
head animation for free — no per-frame transform needed.

**Auto-fit:** `baseScale = (headMeshWidth * 0.9) / (hatNativeWidth * boneWorldScale)`.
Measure the head bbox with body facing yaw temporarily set to 0, else the bbox is
a rotated box and width is wrong. anchor pos = `head.worldToLocal(headTopWorld)`,
restQuat = `(groupQuatInv * boneWorldQuat).invert()` (stands hat upright relative
to the body/group frame; facing applied above cancels out).

**Validation without GPU:** WebGL can't init in the headless sandbox. Validate
placement by reusing `scripts/src/lib/glb/compose.ts#composeCharacter` (loads race
FBX + applies gear preset headlessly, no GPU) and a dummy box matching the hat's
native bbox — confirm the box's world bbox sits on the head crown at the right
width. Headless GLTFLoader CANNOT decode WebP textures (`self`/canvas missing) —
only geometry math is checkable, so use a dummy box, not the real GLB.

**State seam:** `worldStore.hat` singleton {on,scale,height,forward,yaw,token};
setHat() bumps token (mirrors the `preview` pattern). GameCharacter consumes the
token in its frame loop (attach/detach/retune). WorldPage HUD panel persists the
tunables to localStorage. See `shared-glb-clone-disposal.md` for the teardown trap.
