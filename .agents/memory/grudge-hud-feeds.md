---
name: GRUDGE HUD live-feed composition
description: How the /game/hud screen is wired to the three live Grudge feeds and the staggered-load crash to avoid.
---

The full MMO HUD (`/game/hud`) composes data-driven parts from `src/components/hud/index.tsx`
and consumes ALL THREE live ObjectStore feeds: classes, weaponSkills, weapons.

- weaponSkills drives the action-bar slots + weapon-swap strip (weapons are class-agnostic →
  `allWeaponTypes`, never a class gate).
- classes drives party frames / vitals / tier.
- weapons.json is the gear catalog; it only matches the skill feed's TYPE ids fuzzily
  ("SWORD" ↔ category "swords"), so map by case-insensitive substring, not equality.

**Staggered-load crash (the non-obvious part):** the three react-query hooks resolve at
different times. Any hook/derivation that runs BEFORE the loading/error guards (hooks must
be called unconditionally) can see one feed populated while another is still `undefined`.
**Why:** e.g. weaponSkills can arrive before classes → a chat/derivation hook dereferences
an undefined class and crashes mid-load.
**How to apply:** make such hooks null-safe (return empty until inputs exist); never pass
`cls!` into a hook ahead of the guards.
