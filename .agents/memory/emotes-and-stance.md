---
name: Emotes & stance/stow systems (character-viewer)
description: How numpad emotes and the combat/harvest/build stance + weapon-stow-on-back work, and their tuning gaps.
---

# Emote hotkeys (numpad/digit 1-9)
- Bindings live in `src/types/emotes.ts` (`EMOTE_DEFS`), resolved by clip `name` against `UPLOADED_ANIMS`. Slots silently hide if a name is missing (dev `console.warn` guards drift).
- Only purely decorative clips are used as emotes (waves/dances/pray/point/clap/taunt) — never locomotion/combat clips. **Why:** user requirement: emote-ize only animations "serving no point."
- Global keydown in `useEmoteHotkeys.ts` matches `Numpad1-9` AND `Digit1-9`, ignores modifiers/repeat and form/contentEditable focus.

# Stance + weapon stow-on-back
- Store: `stanceMode: "combat" | "harvest" | "build"` (default combat, reset to combat on race change).
- In `Scene.tsx` weapon-attach effect: when stance != combat, the equipped standalone weapon is parented to a back bone (`Bip001_Spine2` → `Spine1` → `Spine` → model root) instead of the hand. A separate effect plays the put-back / grab transition clips ("Put Back Rifle Behind Shoulder" / "Grab Rifle From Behind Shoulder") on stance change when a weapon is equipped.
- **Tuning gap:** back-socket `BACK_POS`/`BACK_ROT` are hand-picked defaults (`[0,0.12,-0.1]`, rot `[0,0,155]`). They are NOT visually verifiable in the sandbox (no WebGL/GPU). The user must eyeball-tune them per rig; consider exposing sliders later like the per-weapon hand offsets.
- All standalone weapons stow on the back in non-combat stance (not just 2H), matching "all weapons that need to go on our back."
