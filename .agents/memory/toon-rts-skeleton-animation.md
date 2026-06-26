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
- Formula is **`tgtW = srcCur · inv(srcBind) · qFix · tgtBind`** where `qFix = setFromUnitVectors(tgtBindDir, srcBindDir)` per bone pair (dir = world vector to a chosen child, via `CHILD_FOR_DIR` map). Do NOT use the plain `srcCur·inv(srcBind)·tgtBind` (no qFix) — it leaves a CONSTANT ~40–45° arm error because per-clip **Mixamo source bind is T-POSE while Bip001 target bind is A-POSE**. The qFix rotates the target's A-pose bind direction onto the source's T-pose bind direction so the world-delta lands correctly. Verified: arm error drops 43°→3–5° (idle/walk), ~13–15° on fast/dynamic clips (acceptable, no L/R crossing).
- **Symptom of stale/old bake = hands CROSSED (left hand on right's side).** The pre-qFix bake flips the arm X-component sign, visually crossing the hands. If a user reports crossed/reversed hands on SOME clips but not others, the cause is almost always **partially re-baked packs** — a formula change requires re-baking ALL 11 packs (action, club, dual, locomotion, longbow, magic, mixamo, pistol, rifle, sword, sword_shield, unarmed), not just the one you tested. Runtime `Arm-Space` (default 50 = zero offset, code skips) and `Mirror` (default off) do NOT cause this; rule them out by confirming defaults before chasing runtime code.
- A handful of source FBX (`longbow/rac.fbx`, `mixamo/longbow/idle.fbx`, `Castle Guard 02.fbx`) fail FBXLoader with "Unknown property type" / "window is not defined" — pre-existing loader incompatibilities, not bake bugs; not in the working set.
- **NEVER `rm` anything under `public/anims/` — it is a SYMLINK to `attached_assets/extracted/`, which is the git-tracked animation SOURCE.** A `rm -rf public/anims/<dir>` once deleted 335 git-tracked source FBX. Recovery is read-only `git show HEAD:<path>` only (`git restore`/`git checkout` are blocked → delegate). Bake OUTPUT (`public/anims/baked/`) is also tracked there; edits show as modified JSON under `attached_assets/extracted/baked/`.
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

## Runtime procedural bone offsets layered over a mixer clip (Scene.tsx useFrame)
Several controls add an offset ON TOP of the mixer's animated pose, applied each frame in `useFrame` AFTER `mixer.update(delta)`. Order matters and is: mixer → Mirror (L/R quaternion swap, reflect x) → Arm-Space (local-axis multiply on UpperArms) → Head-Look. Each modifies bone LOCAL `.quaternion`; the renderer recomputes matrices at draw.
- **Axis-agnostic world-space offset (head-look):** to add a WORLD-space rotation Δ around a joint while preserving the animated pose and not depending on per-bone roll, convert to local: `newLocal = inv(parentWorld) · Δ · parentWorld · oldLocal`, done via `bone.quaternion.premultiply(parentW).premultiply(Δ).premultiply(inv(parentW))`. Get `parentW` via `bone.parent.getWorldQuaternion()` (it calls updateWorldMatrix(true,false), so it reflects current locals incl. offsets already applied to ancestors this frame).
- **Splitting a turn across a chain (neck+head):** apply a FRACTION of Δ to the parent first (neck 0.45), then the child (head 0.55). Because the child's `getWorldQuaternion` already includes the parent's new offset, the two compose to ~full Δ — apply parent-before-child.
- **Perf:** preallocate all scratch Quaternions/Vector3 as refs; gate the whole block on `value !== neutral` (e.g. `lookYaw!==0||lookPitch!==0`, `animArmSpace!==50`) to no-op when idle. Reusing one shared scratch quat (`_qTmp`) across mirror + head-look in the same frame is safe — uses are sequential, no retained aliasing.
- Slider→angle convention for head-look: range -100..100 → clamped yaw ±70°, pitch ±45°; world delta = `qYaw(worldUp) · qPitch(worldRight)`.
- Crossfade between clips lives in `AnimationLoader.playClip`, reads `store.crossfadeDuration` (default 0.25s) via `getState()` so changing it does NOT re-run the load effect; `0` = instant snap (`stop()` then `reset().play()`), `>0` = `fadeOut`/`fadeIn`.

## Registry wiring: verification + zip-pack policy
- **Verify wiring by reconciliation**, not by eye: `find -L public/anims/baked -name '*.json'` (strip prefix/.json) vs `grep -oh '/anims/[^"]*\.fbx' src/types/animations.ts` (strip /anims/ + .fbx), sorted. Goal: baked-count == wired-count, 0 broken (wired w/o baked), 0 baked-but-unwired. comm -13 / comm -23 give the two diff sets.
- **A clip "works with our characters" iff it bakes** (Mixamo→Bip001 retarget succeeds). The bake tool skips non-mixamo and reports failures; known permanently-broken sources: `longbow/rac.fbx`, `mixamo/longbow/idle.fbx` ("Unknown property type").
- **Ingesting a new Mixamo zip pack**: extract to /tmp, copy ONLY filenames not already in the dest anims dir (skip dups so existing wired clips aren't clobbered), bake the folder (idempotent), then add registry entries. Pro_Longbow_Pack overlapped existing longbow by 12 files; 27 were new.
- **GLB/prefab packs are NOT viewer anims.** The big `add` zip (toon_rts/characters/*.glb per-race prefabs + foreign synty/grudge rigs + nested zips + PNGs) belongs to the FUTURE r3f/rapier game-engine phase, not the FBX-based viewer. Deferred on purpose — do not bloat the viewer repo with it.

## Cross-weapon "Movement (blend)" group
- The AnimationPanel plays ONE full-body clip at a time; weapon packs only render in the Combat tab for the active weapon. To make movement clips (strafes/dodges/sneaking) reusable across weapons, there is a shared `MOVEMENT_ANIMS` (pack:"movement") rendered as an always-visible "Movement (blend)" subsection in the Combat tab — independent of which weapon pack is active.
- **Why:** user wants these for engine-side blending (lower body weapon-agnostic) and for strafing with tome/main-hand, not bow-only. The complete 4-way directional dodge/aim-strafe set only exists in the Pro_Longbow baked clips, so those are referenced there (their upper body holds a bow — that's fine; the LOWER body is the blend target).
- A clip referenced from multiple lists (e.g. a bow file in both the longbow pack and MOVEMENT_ANIMS) is fine — both resolve to the same baked json; no re-bake needed.

## Rifle 8-way locomotion ingest + per-pack "controller/skills" organization
- The rifle WEAPON_PACK is the rifle "controller": a full 8-way set (walk/run/sprint forward/back/left/right + 4 diagonals each), crouch-walk 8-way, turns (+crouch turns), jump up/loop/down, plus aim idles. "Weapon skills" = hit-reaction/death clips. All baked Mixamo→Bip001 (0 fail).
- Reconcile per-pack with QUOTED filenames: `grep -oE '/anims/<pack>/[^"]*\.fbx' animations.ts | sort -u` vs `find -L public/anims/baked/<pack> -name '*.json'`. Counts must match. Do NOT loop over the refs unquoted — clip filenames contain spaces and word-split into false "BROKEN" lines; trust the count parity instead.

## Great Sword (2H) pack ingest — CURATION + cross-weapon reuse
- When the user asks for "animations that look good" / "unique fun UX", CURATE: wire a strong organized subset (controller: idle/walk/run/strafe/turn/180/jump/crouch; skills: attacks/spin/jump-attack/slide-attack/kick/power-up/cast/block/impact/death/draw) and skip near-duplicate variants (idle 3-5, impact 2-5, crouch 2-6, slash 4-5, blocking 2-3). Baked-but-unwired clips are ACCEPTABLE here (explicit curation) — unlike full-ingest packs.
- Animation clips are PURE SKELETAL MOTION; the visible weapon is the equipped mesh. So a 2H great-sword motion (casting/power-up/spell) reads fine on a Magic Staff — cross-wiring a few sword/*.fbx files into the `magic` pack is valid and is how "staves a bit" is satisfied. A pack entry's `file` may point at another pack's folder; the loop/weapon fields are what matter.
- Corrupt source FBX: some Mixamo clips fail to bake with "THREE.FBXLoader: Unknown property type" (e.g. great sword slash (4).fbx). Do NOT wire a ref without a baked json — just omit the bad clip; leaving the unbaked fbx in the folder is harmless (src fbx count > baked count is fine as long as every WIRED ref resolves).
- No `spear` weapon type exists in the WeaponType union — do not invent one; flag and offer to add a dedicated spear pack.
