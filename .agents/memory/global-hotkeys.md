---
name: Global hotkey reservations
description: Which keyboard inputs are already claimed by global listeners in character-viewer, so new global keydown handlers don't collide.
---

# Global hotkey reservations (character-viewer)

Multiple `window` `keydown` listeners run simultaneously in the viewer
(`useEmoteHotkeys`, `useSkillHotkeys`, possibly more). They do **not** coordinate
through a shared registry — each matches its own keys independently.

**Reserved:** `Digit1`–`Digit9` and `Numpad1`–`Numpad9` are owned by the emote
system (`useEmoteHotkeys` / `EMOTE_BY_NUM`).

**Why:** if a second global listener binds those codes too, both fire on one
press and fight over `setCurrentAnim`, causing flicker/competing animations.

**How to apply:** any new global keydown feature must (a) skip when
`isTypingTarget(document.activeElement)` is true and modifier keys are held, and
(b) refuse to bind / not react to the reserved Digit/Numpad 1–9 range (the Skill
Forge's key-capture rejects them with a notice). Add new reservations here when
you claim more keys.

**Modal capture — shapeshift forms:** when `currentFormId` is set the WORGE form
hotkeys claim **all** of Digit/Numpad 1–5 (form abilities) and Shift+1/2/3 (slot
transforms). Because there is no shared registry, every *other* global listener
must `return` early when a form is active (`useSkillHotkeys` and `useEmoteHotkeys`
both `getState().currentFormId` guard their keyboard AND gamepad paths), or one
press fires both a form ability and a legacy skill/emote. Also: skill keys are
unmodified, so `useSkillHotkeys` ignores `e.shiftKey` to leave Shift+1/2/3 for
forms.
