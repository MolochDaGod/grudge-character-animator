---
name: arpg-game selectable characters (Heavy + WW2 soldier)
description: How the arpg-game model picker shares one clip set across multiple Mixamo characters, and the swap lifecycle.
---

# arpg-game selectable characters

The arpg-game lab can switch between the **Heavy** and the **WW2 soldier** colour
skins from one persisted picker. Both are driven by the SAME Heavy clip set.

## One clip set, many models (Mixamo prefix retarget)
- Heavy clips are authored against the `mixamorig:` bone prefix.
- The WW2 soldier FBX ships with a `mixamorig1:` prefix. `loadSoldier` renames every
  `mixamorig1:*` node to `mixamorig:*` BEFORE creating the mixer, so the soldier
  inherits the entire Heavy clip library with no rebake.
- **Why:** Mixamo clips are absolute local transforms on a standardized hierarchy, so
  matching the bone-name prefix is all that's needed to retarget across Mixamo rigs.
- **How to apply:** any new Mixamo character added to the picker must be prefix-renamed
  to `mixamorig:` to reuse the Heavy clips. Different rig families (e.g. Bip001) would
  need real retargeting, not just a rename.

## Soldier colour skins live in ONE FBX
- The single `ww2-soldier.fbx` contains 4 body+head colour variants (`Body_<Colour>` /
  `Body_Head_<Colour>`) PLUS the Mauser/Grenade props. Each "skin" is a visibility
  filter: show only the meshes whose name includes the colour; hide the other colours
  and the embedded weapon meshes (the weapon system attaches its own extracted copy).
- Auto-scale (`normalizeHeavy`) fits over SkinnedMesh only, so the static weapon props
  never warp the scale even while hidden.

## Swap lifecycle (no leak, no shared-cache trap)
- Each character is loaded FRESH per selection (no shared source cache), so the whole
  group can be safely disposed via `disposeLoadedCharacter` (geometry+material+map;
  three dispose() is idempotent). This is the opposite of the shared-GLB-clone trap —
  here nothing is shared, so full disposal is correct.
- The picker remounts the rig via React `key={characterId}`; the mount effect now keys
  on `characterId`, stops the mixer, clears the action cache, and disposes the old group
  on cleanup. A mid-load swap disposes the just-resolved group immediately.
- WebGL is GPU-less in the sandbox, so the picker UI + load wiring are verifiable but the
  rendered pose / retarget quality needs a real GPU browser.
