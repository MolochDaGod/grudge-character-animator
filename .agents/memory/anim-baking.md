---
name: Animation baking requirement (character-viewer)
description: Why new /anims clips need a pre-baked JSON, how to bake, and how to pick a usable clip.
---

# Animation baking in character-viewer

The runtime animation loader treats **any** clip whose `file` path contains `/anims/`
as requiring a pre-baked, rotation-only JSON at the mirrored `/anims/baked/...` path.
If that JSON is missing, the clip does NOT fall back to FBX — it surfaces an
"isn't baked yet" load error. Only paths that do NOT contain `/anims/`
(e.g. race-specific `/assets/.../animations/*.FBX`) take the native-FBX path.

**How to apply:** before pointing any animation entry at a new `/anims/*.fbx`, confirm
the baked JSON exists (or run the bake), e.g.
`pnpm --filter @workspace/character-viewer run bake-anims "<path substring>"`.

## Two gotchas when baking

- **Static-pose clips are useless.** The bake prints `frames=N motion=y/n`. A clip with
  ~2 frames / `motion=n` (e.g. the "Castle Guard 02" guard-at-attention pose, ~0.03s) is a
  frozen pose, not an animation. Prefer clips with real duration/motion. For a
  "looking around / check both ways" idle, `standing idle 02 looking` (~3.2s) works well.
- **Embedded-image FBX crash the headless bake.** If an FBX embeds a binary texture,
  `FBXLoader.parseImage()` calls `window.URL.createObjectURL()` during parse and the bake
  dies with `window is not defined`. The bake tool only stubs TextureLoader/ImageLoader.
  Fix (if you must bake such a clip): stub `globalThis.window.URL.createObjectURL` near the
  other headless stubs in `tools/bake-anims.mjs`. Textures are irrelevant to baking
  (we only keep skeleton + rotation tracks).
