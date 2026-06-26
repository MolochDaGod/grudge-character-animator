---
name: WW2 soldier loader (skeleton + texture)
description: Why the arpg-game WW2 soldier skins were frozen + untextured, and the two non-obvious asset traps behind it.
---

# WW2 soldier loader — skeleton retarget + texture override

The WW2 soldier is one Mixamo FBX (`assets/grudges/ww2/ww2-soldier.fbx`) carrying
4 colour skins (`Body_<Colour>` + `Body_Head_<Colour>`) plus embedded weapon
props. It inherits the Heavy clip set by renaming its bone prefix (the standard
external-pack → Mixamo retarget trick), loaded via `loadSoldier` in
`lib/character-kit/src/soldiers.ts`.

## Trap 1 — FBXLoader strips the ":" colon from bone names

three's FBXLoader removes the `:` from FBX node names. A `mixamorig1:Hips` bone
loads as **`mixamorig1Hips`** (no colon). So any bone-prefix rename MUST use the
colon-less form: rename prefix `mixamorig1` → `mixamorig` (NOT `mixamorig1:` →
`mixamorig:`). The Heavy clips are authored on `mixamorigHips.*`, so after the
colon-less rename the soldier rig binds them.

**Why:** the rename was written with colons, never matched the stripped names, so
it silently no-op'd and the soldier stayed in bind pose (frozen). A bone-rename
that "does nothing" with no error is this bug.

**How to apply:** `"mixamorig"` is itself a prefix of `"mixamorig1"` — always
test/slice the **longer** `mixamorig1` form first. Verify loaded bone names with a
throwaway headless FBXLoader parse (needs `globalThis.window.URL.createObjectURL`
+ stubbed `TextureLoader`/`ImageLoader` to survive embedded-PNG decode in Node);
GPU render is unverifiable in the sandbox.

## Trap 2 — the soldier's body atlas filename is wrong in the FBX

The FBX references its texture as `TextyreWeapon.png` (typo'd + miscased). That
file does not exist; the dev server answers the path with `index.html`
(content-type `text/html`), so FBXLoader's auto-resolved map never decodes and the
body renders untextured. The real shipped atlas is **`weapon-texture.png`**
(128×128) — a COMBINED atlas: weapon colours on top, the four body-colour swatches
(red/blue/green/yellow) on the bottom; all 4 skins UV into the one atlas.

**Fix:** in `loadSoldier`, explicitly `loadBodyTexture("/assets/grudges/ww2/weapon-texture.png")`
and assign it to the visible body meshes, overriding the broken FBX map. flipY
(`true`) + sRGB match FBXLoader's own texture defaults, so UVs sample the same
orientation. Share the atlas across a skin's 2 visible meshes; per-mesh dispose in
teardown is fine (`THREE.Texture.dispose()` is idempotent).

## Related — `toonifyCharacterMesh` must preserve diffuse colour when map-less

When a source material has NO map, its diffuse `color` is the only colour source.
Forcing `color: 0xffffff` white-washes such parts to blank, and passing
`map: undefined` triggers a three warning. Build the Lambert params as
`map ? {map, color: white} : {color: src.color}` and omit the `map` key when null.

The Heavy (default) char is unaffected: its single mesh has an EMBEDDED PNG
(`map` present), correct `mixamorig*` bones, and binds the Heavy clips fine — it
was never the broken one; the 4 soldiers were.
