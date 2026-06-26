---
name: ANIM_LIBRARY.baked wiring
description: How the /game Animations codex "No asset" flag works and how to wire baked clips correctly without touching gameplay.
---

# ANIM_LIBRARY `baked` wiring

The /game Animations codex shows a catalog row as **"No asset"** iff its
`ANIM_LIBRARY` entry (lib/game-content/src/animations.ts) has no `baked` field —
nothing to do with whether a matching clip exists on disk. Many entries were
unwired even though real baked Bip001 clips existed, producing false "No asset".

**Fix pattern:** add `baked: "<rel>"` (path under /anims/baked, no `.json`) pointing
at a real clip from `anim-manifest.json`.

**Why it's safe / what it affects:**
- `ANIM_LIBRARY[].baked` drives ONLY (a) the codex status flag and (b) the /world
  Anim Test preview panel.
- Gameplay locomotion/attack is driven by `ANIM_PACK_CLIPS` + `SPRINT_CLIP` in
  lib/character-kit/src/anims.ts — a SEPARATE source. Adding `baked` does NOT change
  what plays during normal movement/combat.

**Gotchas:**
- Baked clip folders do NOT mirror catalog categories. e.g. catalog category
  `combat_sword` clips live under `sword/` or `sword_shield/` on disk; `traversal`
  climb clips live under `locomotion/` or `action/`. Wiring requires semantic
  name-matching against the manifest, not folder == category.
- For generic weapon-attack keys (sword_attack_a/b/c) match the in-game weapon style:
  the warrior uses `sword_shield/*` (per ANIM_PACK_CLIPS.sword_shield), so prefer
  `sword_shield/*` over great-sword clips for those.
- `validate-anim-catalog` enforces existence + manifest freshness ONLY — it does NOT
  check semantic intent, so a wrong-but-existing clip passes. Verify intent manually.
- Codex needs character-viewer running (it serves /anims/baked/anim-manifest.json via
  the proxy); a 502 on that path means the viewer workflow is down, not a code bug.
- Genuinely-missing clips (swim*, mine, plant_seed, consume, slide_*, walk_carry,
  hit_knockback, etc.) correctly stay unwired = "No asset".
