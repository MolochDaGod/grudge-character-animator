---
name: arpg-game character ring centering + frustum culling
description: Why the Heavy/soldier character drifted off its ground ring and vanished mid-move, and the rig-wrapper + frustumCulled fix.
---

# Character vs. ground ring centering (arpg-game /lab)

**Rule:** The loaded character model group must NOT have its `position` written
directly by the frame loop. Wrap it in an outer rig `<group>` that carries world
position + facing yaw; write the model child's local position as
`loaderBaseOffset + tunerOffset`.

**Why:** `normalizeHeavy`/`loadHeavy` bake an auto-centering offset into
`group.position` (feet on y=0, body XZ-centered on origin). The old frame loop
did `g.position.set(playerPos…)` every frame, which OVERWROTE that offset, so the
body sat off-center from its `PlayerMarker` ground ring. Capture the loader offset
once on load (`modelBaseRef`) and re-apply it under the rig.

**How to apply:** Net world transform is unchanged for weapon attach / grip IK
(`rig * model` == old `model` plus the intentional centering). The offset is in
the rig's LOCAL frame, so it rotates with facing — correct for "nudge the body on
its circle." Positioning is a live persisted slider (`characterTuner.ts`,
localStorage `arpg-character-tuner:v1`, mirrors `weaponState.ts`) because WebGL is
GPU-less in the sandbox — never hard-code magic centering numbers.

# Disappearing animated meshes

**Rule:** Set `child.frustumCulled = false` on every skinned/static body part in
the character loaders (`heavyLoad.ts` loadHeavy, `soldiers.ts` loadSoldier).

**Why:** Skinned meshes keep their BIND-POSE bounding sphere. As bones animate /
IK moves the body away from that pose, three frustum-culls a part whose stale
bounds left the view — hands/limbs (or the whole body) blink out. Disabling
per-mesh frustum culling is the standard fix.
