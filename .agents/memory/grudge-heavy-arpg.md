---
name: Heavy character + arpg-game + Grudges tab
description: Where the grudges-era "Heavy" character lives, how the additive Grudges tab is mounted, and the separate R2 uploader for its assets.
---

# Heavy character / arpg-game / Grudges tab

The "Heavy" is a grudges-era, Mixamo-rigged character (separate from the 6-race
Bip001 roster). Its loader + clip catalog live in **`lib/character-kit`**
(`heavyClips.ts`, `heavyLoad.ts`), NOT duplicated into an artifact.

**Why:** character-kit is the three-only / no-React shared lib, so BOTH the new
`arpg-game` artifact and `character-viewer` consume the same Heavy loader without
a leaf-to-leaf import (which is forbidden) and without the drift-guarded
duplication pattern used for the 6-race catalogs.

**How to apply:**
- Heavy is Mixamo-rigged → Mixamo FBX clips apply directly (no Bip001 retarget).
  Heavy normalize differs from the 6-race `normalizeCharacterGroup`: `rotation.y=0`
  (forward +Z), scale over skinned bbox, feet y=0 — do not reuse the PI/2 race path.

## Additive Grudges tab (character-viewer ViewerPage.tsx)

The Grudges tab must be purely additive — it previews the Heavy without touching
the grudge6 runtime. The grudge6 `<Scene>` (+ HUD stack) is mounted ONLY when the
Grudges tab is INACTIVE; when active, only `<HeavyStage>` mounts.

**Why:** mounting both R3F canvases at once would mean two live WebGL contexts +
two render loops, and would risk disturbing grudge6 character state. Conditional
mount keeps the lab runtime untouched (the copy-don't-mutate constraint).

**How to apply:** Heavy preview state lives in its OWN zustand store
(`useHeavyStore`), never in `useCharacterStore`/`useGrudgeStore`. The HeavyStage
preview effect must re-run when the mixer becomes ready (a `ready` flag in its
deps), or a clip clicked before load finishes is silently dropped.

## R2 upload for Heavy assets

Heavy assets stage at `character-viewer/public/assets/grudges/**` and upload via
`scripts/src/upload-grudges-r2.ts` (npm `upload-grudges-r2`) — a FOCUSED uploader
separate from `upload-r2.ts` so the 453 MB race tree is never re-pushed for a
~17 MB Heavy pack. R2 key = path relative to `public/` (`assets/grudges/...`) so
it matches the URL the apps request.

**Why:** the env exposes R2 creds as `CF_ACCOUNT_ID` / `OBJECT_STORAGE_KEY` /
`OBJECT_STORAGE_SECRET` (the shared `upload-r2.ts` only reads the `R2_*` names);
the focused script accepts both. Verify uploads with GET on
`assets.grudge-studio.com` (the custom domain returns 403 on HEAD, 200 on GET).

## arpg-game strafe / screen-right convention

The TPS follow camera sits BEHIND the character looking toward world +Z, so the
player's screen-right is world **-X** (not +X). The "right" input axis must map to
-X at yaw=0 — i.e. `yawToWorld` negates the right term (`x = fwd*sin - right*cos`,
`z = fwd*cos + right*sin`). The strafe-clip selector must likewise negate `lx`
(`lx = -(dirX*cos - dirZ*sin)`) so the character's own right reads positive for
`classifyDir`. Aim over-the-shoulder offset also uses -X for a right-shoulder peek.

**Why:** with the naive `+right*cos` convention everything is internally
self-consistent but mirrored vs. the viewer — D moved the character screen-LEFT.
The user requires strafe/cameras to read from THEIR perspective (A=left, D=right);
see replit.md User preferences (also: mouse-look never inverted).

**How to apply:** any new movement/aim math in arpg-game keys off screen-right =
world -X behind the character. WebGL is GPU-less in the sandbox, so this can't be
visually verified here — reason it through the camera-behind-looking-+Z geometry.
