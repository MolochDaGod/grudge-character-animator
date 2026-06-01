---
name: Toon_RTS skeleton unification for animation
description: Why Mixamo clips never deformed the Toon_RTS customizable FBX characters, and the proven rebind fix.
---

# Toon_RTS animation: per-mesh disconnected skeletons

## The problem
Each race's `*_Characters_customizable.FBX` ships ~27 SkinnedMeshes, and **every mesh has its OWN skeleton referencing DISCONNECTED duplicate bone instances** (same name appears many times: Head ×18, Spine ×15, L_Thigh ×11, …). In a mesh's own skeleton, rotating the thigh moves the foot by **0.000** — the bones live in separate dead-end chains. So no AnimationClip could ever deform the mesh. This is why locomotion/action/combat "never worked," not a retarget-math bug.

## The fix (runtime, `unifySkeletons` in Scene.tsx)
1. Build a CANONICAL map = shallowest bone-node per name via BFS from the FBX root.
2. Rebind every SkinnedMesh to share canonical bone instances:
   `mesh.bind(new THREE.Skeleton(bones.map(b => canon.get(b.name) ?? b), oldSkeleton.boneInverses), mesh.bindMatrix)`.
   **Reuse the original `boneInverses` and `bindMatrix`** — do not recompute.

**Why reuse is safe:** the canonical bone sits at the exact same bind world position as the duplicate it replaces, proven numerically: `max |canon.matrixWorld · originalBoneInverse − I| = 0.0000`. Bind pose preserved; nothing deforms at rest.

**Why no bone renaming is needed:** `THREE.PropertyBinding.findNode(fbx, name)` already returns the shallowest (canonical) bone (DFS-preorder hits ancestors first), so the mixer drives the exact instances the meshes are now bound to.

**Order:** unify must run after FBX load and BEFORE `new THREE.AnimationMixer(fbx)`. Applying `fbx.rotation.y` and uniform auto-fit scale to the root AFTER unify is fine — root transforms move meshes+bones together, skinning stays consistent.

## How to apply
- Re-run/extend for any new customizable FBX; same disconnected-skeleton pattern is expected across all 6 races.
- If `canon.get(b.name)` ever misses (logged via console.warn), that region won't deform — investigate the bone naming in the new asset.

## Retarget bake (offline, tools/bake-anims.mjs)
- Use **F3 world-delta formula** `srcCur · inv(srcBind) · tgtBind`, NOT F2 (`tgtBind·inv(srcBind)·srcCur`, which folds the character). Root cause: BRB bind is A-pose vs Mixamo T-pose + bone-roll diffs; F3 preserves the world motion axis (both rigs face +Z).
- `resetTargetToBind` must restore AS-LOADED bind LOCAL quaternions (canonical bones have NON-identity bind locals; forcing identity collapses the rig).
- Node FBX scripts: stub `THREE.TextureLoader/ImageLoader.prototype.load`, `loader.parse(arraybuffer, "")`, run from `artifacts/character-viewer`, pipe `| grep -v "skinning weights"`.
- WebGL cannot render in this sandbox — validate NUMERICALLY only (bone world positions, deltas). The user's real browser renders fine.

## Adding new Mixamo clips / combat packs (registry-driven UI)
The AnimationPanel renders ENTIRELY from constants in `src/types/animations.ts`; no UI edits needed to add clips.
- Loco tab ← `LOCOMOTION_ANIMS`, Action tab ← `ACTION_ANIMS`, Combat tab ← the `WEAPON_PACKS` entry whose `weapon` matches `activeWeapon`, Race tab ← `RACE_SPECIFIC_ANIMS`.
- Add a combat pack: extend the `WeaponType` union in `animations.ts` and push a `{id,label,weapon,anims}` to `WEAPON_PACKS`. The Gear-tab "Combat pack" buttons auto-list it and call `setActiveWeapon(p.weapon)`.
- `animations.ts` `WeaponType` is a SEPARATE union from `weapons.ts` `WeaponType` (same name, different members). Store's `activeWeapon` is typed `string`, so extending the anim union never touches weapons.ts. Don't conflate them.
- `setActiveWeapon` only swaps the pack list, it does NOT auto-play the first clip (by design).
- Pipeline to wire a clip: copy FBX → `public/anims/<cat>/<clean lowercase name>.fbx` (symlink to `attached_assets/extracted/`), bake (`node tools/bake-anims.mjs [substr filters]`, writes per-file/idempotent), then add `{name,file:"/anims/<cat>/<name>.fbx",pack,category,loop}`. AnimationLoader maps `/anims/x.fbx`→`/anims/baked/x.json` automatically.
- Validate refs: every registry `file:` for `/anims/` must have a matching `public/anims/baked/*.json`; `/assets/` paths use native FBX.
- Static/near-zero-frame poses (e.g. a 2-frame "sitting" pose) → `loop:false` (clamp), not loop, to avoid micro-jitter.
