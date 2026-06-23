---
name: grudge-characters
description: GRUDGE character roster + skeleton reference — which characters exist, which skeleton each one rides (Bip001 vs mixamorig), and how to put Mixamo motion on the Bip001 champions (retarget mixamorig:* → Bip001 *). Use when adding/identifying a character, deciding whether a clip applies directly or must be retargeted, wiring a new model's animations, or onboarding a Mixamo-rigged character (e.g. Lucy) into GRUDGE. For the bake pipeline use grudge-asset-pipeline; for the runtime animator use grudge-animation.
---

# GRUDGE Characters & Skeletons

The single most important fact about a GRUDGE character is **which skeleton it rides**,
because that decides whether an animation clip plays as-is or must be retargeted. There
are exactly two skeleton families in this project.

## The two skeleton families

### 1. Bip001 (the GRUDGE champions / fantasy roster)
- **Who:** the 6-race fantasy roster (Barbarians, Dwarves, High Elves +Dark/Wood, Orcs,
  Undead, Western Kingdoms) **and the Grudge R2 champion models**.
- **Bones:** `Bip001 Pelvis`, `Bip001 R Hand`, `Bip001 L Foot`, … (3ds Max biped naming).
  FBXLoader sanitises the spaces to underscores at load → `Bip001_Pelvis`, `Bip001_R_Hand`.
- **Animations: ZERO embedded.** These models ship as geometry + skeleton only. They are
  animated exclusively by **baked rotation-only Bip001 clips** (`public/anims/baked/**`,
  see grudge-asset-pipeline) loaded onto an `AnimationMixer`.
- **Every runtime system keys off Bip001 bone names** — baked clips, gear attach points,
  and the `/world` VFX seam (`Bip001_R_Hand` / `Bip001_L_Hand`). This is why Bip001 is the
  canonical target skeleton.

### 2. mixamorig (the imported / "grudges-era" characters)
- **Who:** the **Heavy** (`lib/character-kit/heavyClips.ts` / `heavyLoad.ts`), the **WW2
  soldiers** (`soldiers.ts`), weapon-pack rigs, and **Lucy** (a newly-added Mixamo
  character, not yet integrated).
- **Bones:** `mixamorig:Hips`, `mixamorig:RightHand`, … FBXLoader **strips the colon** →
  `mixamorigHips`, `mixamorigRightHand`. (Bone-rename prefixes must therefore be
  colon-less, e.g. `mixamorig1 → mixamorig`, or the rig freezes — see the soldier loader.)
- **Animations: Mixamo FBX clips apply DIRECTLY** — no Bip001 retarget. The Heavy normalize
  path differs from the race path (`rotation.y=0`, forward +Z; not the `PI/2` race path).

> **Rule of thumb:** Bip001 model → needs a baked/retargeted Bip001 clip. mixamorig model →
> plays Mixamo clips natively.

## Putting Mixamo motion on the Bip001 champions

Mixamo clips are authored on `mixamorig:*`; the champions ride `Bip001 *`. The bone names
**and** the bind poses differ, so you cannot just rename tracks. There are three sanctioned
paths — pick by what you're moving:

### A. A CLIP onto the existing Bip001 champions → BAKE (preferred)
Use the offline bake (`grudge-asset-pipeline`): `artifacts/character-viewer/tools/bake-anims.mjs`
does a **bind-relative** transfer mixamorig → Bip001 and emits **rotation-only LOCAL
quaternion tracks named for Bip001 bones** → `public/anims/baked/<category>/<name>.json`.
- **Why offline / bind-relative:** the old runtime "delta" retarget assumed source (Mixamo)
  and target (Bip001) shared a world frame — they do NOT. The Bip001 bind is an A-pose
  (~40° down), so a world-delta would corrupt the arms. The bake compensates.
- **Why rotation-only:** one clip then retargets onto **any** race/scale without stretching
  (bone lengths differ across races). Strip position/scale, keep rotation.
- After baking: regenerate `anim-manifest.json` and run the validators (grudge-asset-pipeline).

### B. A whole mixamorig CHARACTER that should inherit ALL existing Bip001 clips/gear/VFX → BONE-RENAME
Rename the rig's `mixamorig:* → Bip001*` so the character *becomes* a Bip001 character and
inherits every baked clip, gear attach point, and VFX anchor for free. This is the
external-pack onboarding path (memory: `character-pack-mixamo-pipeline`). Best when you want
the imported model to behave exactly like a native champion.

### C. Load-time retarget (lab only)
`artifacts/character-viewer/src/components/viewer/AnimationLoader.tsx` + `utils/retargeting.js`
retarget at load using the bone map, with a live BoneMapEditor for tuning. Use this in the
lab to preview/tune a mapping; bake (path A) for anything the game ships.

## The bone map (single source of truth)

`Bip001 → mixamorig` mapping lives in **`artifacts/character-viewer/src/types/boneMap.ts`**
(`DEFAULT_BONE_MAP`, 20 bones, head-to-toe). It is **duplicated** into `bake-anims.mjs` —
keep the two in lockstep. The mapping:

| Bip001 | mixamorig | Bip001 | mixamorig |
|---|---|---|---|
| Pelvis | Hips | L_Thigh | LeftUpLeg |
| Spine | Spine | L_Calf | LeftLeg |
| Neck | Neck | L_Foot | LeftFoot |
| Head | Head | L_Toe0 | LeftToeBase |
| L_Clavicle | LeftShoulder | R_Thigh | RightUpLeg |
| L_UpperArm | LeftArm | R_Calf | RightLeg |
| L_Forearm | LeftForeArm | R_Foot | RightFoot |
| L_Hand | LeftHand | R_Toe0 | RightToeBase |
| R_Clavicle | RightShoulder | | |
| R_UpperArm | RightArm | | |
| R_Forearm | RightForeArm | | |
| R_Hand | RightHand | | |

(Mixamo's extra `Spine1`/`Spine2` collapse onto the single Bip001 `Spine`.)

## Lucy (worked example)

Lucy is a **mixamorig** character. Decide her path by intent:
- **Make her a first-class champion** (use the existing baked Bip001 clips, gear, VFX) →
  path **B**: rename `mixamorig:* → Bip001*` on her rig.
- **Keep her on her own Mixamo rig** (like the Heavy) → Mixamo clips apply directly; give her
  a Heavy-style loader in `lib/character-kit` and her own clip catalog. No Bip001 retarget.
- **Reuse her Mixamo clips on the Bip001 champions** → path **A**: bake those clips to
  rotation-only Bip001 JSON.

## Where assets live

- Bip001 race FBX + baked clips: `artifacts/character-viewer/public/assets/**` and
  `public/anims/baked/**` (served root-relative through the proxy; default origin is the
  `grudge-assets` R2 bucket in a build — see replit.md Deployment).
- mixamorig "grudges-era" assets (Heavy etc.): `public/grudges/**`, uploaded with the
  focused `upload-grudges-r2` script (memory: `grudge-heavy-arpg`).

## Hard constraints (don't break these)

- **Bip001 is the canonical runtime skeleton** — gear/VFX/clip systems assume it. Convert
  imports to Bip001 (path B) unless you deliberately keep a separate mixamorig loader.
- **FBXLoader strips `:` from bone names** — any rename prefix must be colon-less.
- **Rotation-only clips only** for the shared baked library (cross-race retarget safety).
- **`DEFAULT_BONE_MAP` is duplicated in `bake-anims.mjs`** — edit both together.
- Leaf artifacts can't import each other; shared character code lives in `lib/character-kit`.

## Related skills

- **grudge-asset-pipeline** — the bake commands, manifest regen, and drift validators.
- **grudge-animation** — how baked clips drive the live character at runtime (AnimationDirector).
- **grudge-vfx** — the ability/VFX seam that attaches to `Bip001_*_Hand`.
