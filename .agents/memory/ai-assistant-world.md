---
name: AI assistant /world hydration scoping
description: Why /world AI-authored skill bindings + VFX must hydrate authoritatively (clear-then-apply) and scoped to the owned slots only.
---

The /world AI assistant (chat → propose → preview → confirm) saves skill
animation bindings + skill VFX overrides DURABLY keyed by GRUDGE ID
(api-server, degrading to localStorage). But the runtime stores it pushes into
(`animBindings`, `skillVfx` overrides) are **global singletons** shared by the
whole /world scene.

**Rule:** hydration of durable rows → runtime must be **authoritative**
(clear-then-apply), keyed on a signature that includes `grudgeId`. An
additive merge leaks the previous character's bindings/VFX when race/loadout
(and thus grudgeId) changes.

**But only clear what the panel owns.** `resetAnimBindings()` also wipes
loco/roll overrides set by the separate anim-binding capture tool (those are
global, NOT per-GRUDGE-ID). Use a targeted `clearSkillBindings()` (skill clip +
blend only) and `replaceAllVfxOverrides()` (whole override set) instead.

**Why:** found in code review — switching loadout kept stale skill clips/VFX on
the new character; a naive full reset would instead clobber the user's
locomotion/dodge bindings.

**How to apply:** any future per-entity customization layered on a global
runtime singleton needs the same clear-then-apply-by-id pattern, scoped to the
exact fields that layer owns.
