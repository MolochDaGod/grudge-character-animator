---
name: /world light-attack combos
description: Where the /world light attack clip actually comes from, and how the combo chain is layered on top.
---

# /world light-attack source + combo chain

The /world **light attack (KeyV)** plays the character-kit **`ANIM_PACK_CLIPS[pack].attack`**
clip (resolved into `attackClipRef`), **NOT** `game-content`'s `WEAPON_ATTACK_ANIM`.
`WEAPON_ATTACK_ANIM` only feeds the Weapons codex + viewer prefab lookup — editing it does
**not** change what /world swings on a click.

**Why:** tracing this requires hopping character-kit→GameCharacter; it's easy to "fix" the
wrong map (WEAPON_ATTACK_ANIM) and see no change in /world.

**Combo chain:** combos are layered **locally in grudge-game** (`worldSkills.ts#attackComboFor`,
keyed by `AnimPack`, resolving baked paths through `ANIM_BY_KEY`) — game-content is the
read-only superset, same precedent as the harvest loadout. `GameCharacter` preloads the combo
clips (non-blocking, guarded by `cancelled`), cycles one clip per click via the
`AnimationDirector`'s buffered `requestOneShot`, and resets the chain index after an idle
window (`COMBO_RESET_MS`). Packs with **no** combo entry (bow/magic) fall back to the single
`pack.attack` clip — that's intentional, not a gap.

**How to apply:** to change a melee combo, edit `ATTACK_COMBO_KEYS` in `worldSkills.ts`; to
change the single fallback swing for bow/magic, edit `ANIM_PACK_CLIPS` in character-kit. Combo
keys must have a `baked` entry in `ANIM_LIBRARY` or they're silently dropped.
