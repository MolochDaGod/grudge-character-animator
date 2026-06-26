---
name: Animation registry naming
description: Why grepping animations.ts for Mixamo source filenames can wrongly report clips as unregistered.
---

In `character-viewer`, clips in `src/types/animations.ts` are registered with
short, human-facing `name` values that do NOT match the original Mixamo upload
filename. Examples: source "Dodging" → name "Dodge"; "Crawling" → "Crawl";
"Getting Up" → "Get Up"; "Climbing To Top" → "Climb To Top"; "Punching" →
"Punch"; "Center Block" → "Block".

**Why:** verifying "is clip X registered?" by a case-sensitive grep of the source
name repeatedly produced false negatives (a clip was registered, just under a
different/shorter name and a lowercased `file:` path).

**How to apply:** to check registration, grep the `file:` path stem (the staged
filename, usually lowercased with underscores/spaces) rather than the Mixamo
display name, or grep case-insensitively. Source FBX live in
`public/anims/<cat>/`, baked JSON in `public/anims/baked/<cat>/`, and
`AnimationLoader` resolves every `/anims/*.fbx` to its `/anims/baked/*.json`, so a
registry `file:` with no matching baked JSON hard-fails loading.
