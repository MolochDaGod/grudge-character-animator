---
name: character-kit flat-toon material convention
description: What material the shared Heavy/soldier/weapon loaders use and why, and which loader was deliberately left alone.
---

# character-kit uses flat-toon MeshPhong (map-driven), NOT Lambert

The shared `lib/character-kit` loaders surface meshes with **MeshPhongMaterial**:
`heavyLoad.ts#toonifyCharacterMesh` (Heavy + WW2 soldier bodies — soldiers route
through it), and `weapons.ts` (`toonWeaponMaterial` + the FBX `buildWeapon` path).
Pattern: when a texture exists the **map drives all base colour** (`color: white`),
plus a **dark, cool specular** (~`0x20-0x2a`) and modest `shininess` (18–24); when
there's NO map, the source diffuse colour is preserved. Maps also get
`anisotropy = 8` (three clamps to GPU max) so the body/weapon atlas stays crisp at
the shallow ARPG camera angle.

**Why:** flat Lambert read dead/plasticky-flat next to the character-viewer's Phong
look; the user wanted the arpg colored assets to match the explorer. Phong with a
*restrained* specular adds a stylised sheen without going glossy. Specular is kept
dark on purpose — bump it and armour turns plastic.

**How to apply:**
- This loader is shared by THREE surfaces: arpg-game (HeavyRig), the
  character-viewer **Grudges tab**, and any grudge-game Heavy/soldier use. A material
  change here moves all three in lockstep — that's intended (consistency). Keep any
  NEW material creation in character-kit on this same Phong+specular convention or
  the body and its weapon will mismatch (one flat, one shiny).
- **Deliberately NOT changed:** `loadCharacter.ts` (the 6-race GRUDGE equipment
  character used by grudge-game `/world`) stays MeshLambert — it was out of scope for
  the arpg request and matches the Unity `.mat` "no specular/gloss" data sheets. Don't
  "fix" that inconsistency without an explicit ask; it's intentional.
- grudge-game `formToon.ts` re-skins some forms to MeshToon (stashes `__origMat`,
  rebuilds from common fields map/color/opacity/normalMap) — Phong base is compatible
  with that stash/rebuild (those fields exist on Phong too).
- Scene side (arpg `LabScene.tsx`): drei `<SoftShadows>` (PCSS) + a warm-key /
  cool-rim / low-front-fill 3-point rig is what makes the Phong sheen read. Soft
  shadows globally patch the shadow shader; fine with the MeshBasic VFX. All visuals
  are UNVERIFIABLE in the GPU-less sandbox — gate is root typecheck + arpg test:course.
