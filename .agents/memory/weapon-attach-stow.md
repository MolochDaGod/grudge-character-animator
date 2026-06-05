---
name: Weapon attach / stow / texture
description: How standalone weapons attach to hands, get textured, and stow on the quiver socket in character-viewer, plus the live offset-tuning pattern.
---

# Weapon attachment, texturing, and stow

## Weapons render bare unless re-textured
Weapon FBXs in the Toon_RTS pack reference the `BRB_Standard_Units` material **only via an unloadable `.psd`**, so they ship effectively untextured. Fix: on each weapon clone, replace materials with `toPhongMaterial(...)` and assign the **race body TGA atlas** (`bodyTexRef.current`, color reset to white) as `.map`. Weapon UVs live in the same standard-units atlas as the body.

## Stow target = authored `Quiver_container` socket
The character FBX has an artist-authored `Quiver_container` bone (no spaces; FBXLoader keeps it underscored) parented under the spine — the correct back placement for a stowed weapon. Stow attach order: `Quiver_container` → `Bip001_Spine2/1/Spine` fallback → model root.
**Why:** hand-tuned spine offsets never match the authored socket; prefer the socket.

## WebGL can't render in the agent sandbox → ship a user-tunable editor
Attachment **angles cannot be visually verified by the agent** (WebGL context creation fails in the sandbox). So instead of guessing angles, the design is a live USER-facing grip-offset editor (WeaponPanel `GripTuner`: X/Y/Z sliders for in-hand / 2H off-hand / stowed pos+rot) persisted to `localStorage` (`cv:weaponOffsets`). "Copy weapons.ts" emits a snippet so good values can be baked into `WEAPON_REGISTRY` defaults.
**How to apply:** any future "fix the 3D angle/position" request that can't be eyeballed → expose a tunable + persist, don't hardcode blind guesses.

## Live re-pose without FBX reload (two-effect pattern)
Editing an offset slider must NOT reload the weapon FBX. Pattern:
- Attach effect registers each clone with a role (`primary`/`secondary`/`stow`) in `weaponClonesRef`; its deps **intentionally omit `weaponOffsets`** (eslint-disabled).
- A separate live-offset effect re-poses the registered clones when `weaponOffsets` changes.
- After the async FBX load finishes registering clones, bump `weaponAttachVersion` (in live-offset deps) so offsets edited *during* the load still get applied — otherwise a clone can come in with stale offsets.

## Per-TYPE grip pattern + full arsenal (consistency over per-weapon guessing)
The full arsenal = standalone equipment FBX **plus** the static weapon/shield meshes embedded in each race's customizable character FBX (all 6 races; Dwarves have ZERO standalone FBX so are internal-only). To grip them all *consistently* without WebGL:
- `WEAPON_TYPE_GRIP: Record<WeaponType, WeaponGrip>` is the per-type default pose; `gripForWeapon(def)` = per-weapon authored field ?? per-type default.
- Offsets resolve in **3 layers**: per-weapon override (`cv:weaponOffsets`) ?? per-type override (`cv:weaponTypeOffsets`) ?? `gripForWeapon` default. Tune one weapon → "Apply to all {type}" writes the per-type layer so every weapon of that type inherits.
**Why:** angles are unverifiable in-sandbox; "consistent" means *tune one of a type, all inherit*, not blind per-weapon guesses.

## Internal-mesh weapons = clone geometry, PRESERVE local transform
Internal arsenal defs carry `meshId` (+ `races:[race]`) instead of `file`. Attach branch: `file`→FBXLoader, else `meshId`→traverse `modelObj`, clone matching mesh into a plain `THREE.Mesh(sharedGeometry, sharedMaterial)` inside a Group (drops skinning — props are rigid), then run the same socket path. **Must copy `src.position/quaternion/scale`** onto the clone — forcing identity strips the authored pose and makes the per-type grip compensate for transform loss instead of real type differences. Geometry/material are SHARED with the source FBX → never dispose them on detach (cleanup only disposes the per-clone Phong materials). Internal static meshes are hidden by default in the base model, so cloning doesn't double-render in normal flow.

## Bow rig renders NO arrow (by design)
`BowRig` keeps only the dynamic bowstring (pulls to draw hand via `drawFrac`/`RELEASE_FRAC`, snaps at release) + limb-tip notch markers. The procedural nocked + flying arrows were removed at user request ("arrow only comes out on attacks").
**Why / rain-of-arrows:** the "Pro Longbow" pack (`public/anims/longbow/`) is ~fully wired and has NO sky-aim / volley / angled-up attack clip (only Attack, Draw Arrow, Aim Overdraw, Aim Recoil — all forward/level). A "rain of arrows" spell must be procedural: pitch the shared `weaponAim` target UP + spawn arcing arrows as a SEPARATE VFX, not by re-adding arrows to BowRig.

## Resource hygiene
`textureClone()` creates fresh `MeshPhongMaterial` per clone → dispose those materials when removing old weapon clones. Do NOT dispose geometry (shared across clones from one `weaponFbx.clone()` tree) or the `.map` (shared body atlas owned by the texture effect). Reset `bodyTexRef.current = null` synchronously at the start of the texture effect so a weapon attached during the async TGA load shows bare (then re-textures on version bump) rather than the previous race's atlas.

## Hand-bone resolution = exact-first, fuzzy fallback (findHandBone)
Weapon attach resolves the hand bone via module-level `findHandBone(root, "L"|"R")` in
Scene.tsx, NOT a hard-coded `node.name === "Bip001_R_Hand"` traverse. Exact Bip001 name
wins (correct for all 6 shipped races); fuzzy fallback (normalized name matches
r/left-hand patterns, excludes finger/thumb, shortest-name wins) only fires for
non-standard/re-exported/Mixamo rigs so the weapon lands on the wrist instead of the
model root. **Why:** "weapon on wrong place / not recognizing hand" → check findHandBone
first; angle is a SEPARATE concern (still user-tunable GripTuner, never hardcoded — WebGL
unverifiable in sandbox).
