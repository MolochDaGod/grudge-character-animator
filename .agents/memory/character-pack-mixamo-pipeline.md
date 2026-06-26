---
name: External character pack → Mixamo → Bip001 pipeline
description: How to bring an unrigged third-party character (Sketchfab/OBJ/GLB pack) into GRUDGE so it inherits the existing Bip001 clips, gear, and VFX.
---

# External character pack → GRUDGE (Mixamo auto-rig path)

Third-party character packs (e.g. Sketchfab "Vietnam soldier pack") ship as **static
geometry only** — no skin, no skeleton, no animations. To use one in GRUDGE it must be
rigged, and the END skeleton must be **Bip001** (not mixamorig), because every runtime
system keys off Bip001 bone names: baked rotation-only clips, gear attach points, and the
`/world` VFX seam (`Bip001_R_Hand`/`Bip001_L_Hand`).

**Chosen path (Option A): Mixamo auto-rig + bone rename.**
1. Split the pack into one mesh per character (the splitter does this — see below).
2. User uploads each to Mixamo → auto-rig → produces a **mixamorig** skeleton (FBX).
3. Rename `mixamorig:* → Bip001*` so it inherits ALL existing baked clips + gear + VFX.
   (mixamorig↔Bip001 is ~1:1; the repo already retargets Mixamo→Bip001 for clips.)
**Why not skin to our actual Bip001 skeleton (Option B):** more manual skinning effort and
only pays off if you need the EXACT bone proportions of the fantasy races — unnecessary,
because clips are rotation-only and retarget across any proportions.

**What's automatable here vs manual:** I split/convert geometry and (later) script the
deterministic bone-rename. Mixamo auto-rig + any Blender cleanup are MANUAL user steps
(external tools, like the wrangler steps).

## Splitter tool
`scripts/src/split-character-pack.mts` (`pnpm --filter @workspace/scripts run
split-character-pack <input.glb> [outDir]`). Emits per-mesh `<material>.obj` + `.mtl` +
`_basecolor.png`. Named after the **material** (that's the character identity in merged
packs). Then zip obj+mtl+png per character for a single Mixamo upload.

**Gotchas baked into the tool / worth remembering:**
- **Bake the world matrix into vertices.** Sketchfab GLBs carry a **-90° X root rotation**
  (Z-up→Y-up) on the `Sketchfab_model` node; without baking it the OBJ is on its side.
  Transform positions by world matrix, normals by the normal matrix.
- **Flip V** (`vt = 1 - uv.y`): glTF UV origin is top-left, OBJ is bottom-left.
- **pnpm runs package scripts with cwd = the package dir** (`scripts/`), so pass the GLB as
  an ABSOLUTE path or it resolves under `scripts/attached_assets`.
- **No `zip` binary in the sandbox** — write store-only zips with Node (CRC32 + local/central
  headers) or use a lib; verify with python `zipfile.testzip()`.
- T/A-pose check without a GPU: a single-figure bbox with width(X) ≈ height(Y) and shallow
  depth(Z) ≈ arms-out pose → riggable by Mixamo.
