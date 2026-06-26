---
name: character-hands
description: Why Toon_RTS character hands are permanently fisted and how hand size is tuned
---

# Character hands (Toon_RTS asset pack)

## No finger bones — the fist cannot be opened
The customizable character FBXs for ALL 6 races have **no finger bones**. The arm
chain dead-ends at `Bip001_*_Hand` (a single rigid terminal bone; verified via
`strings` on `BRB_Characters_customizable.FBX` — zero "finger" occurrences). The
hand geometry is sculpted as a **closed grip/fist** so units can hold weapons.

**Consequence:** requests to "open the hands", "unclench the fist", or animate
fingers are **impossible with this asset** — there are no finger joints to rotate
and no separate open-hand mesh variant in the pack. The only real fixes would be
swapping in an alternate open-hand mesh (none exists) or remodeling the hand in a
3D tool (out of scope). Do not promise finger articulation.

**Why:** users repeatedly read the permanent fist as a bug; it's an asset
limitation, not something IK / pose / animation can fix.

## Hand size ("gorilla hands")
`bodyTuning.handSize` uniformly scales the `Bip001_*_Hand` bones (skinned hand
geometry scales with the bone). Default 1 = the asset's native (chunky, stylized)
size. The BodyPanel "Hands" dial floor was raised in reach to **0.3** (other limb
size dials stay 0.6–1.6) so the oversized hands can actually be shrunk. The `Size`
component takes optional `min`/`max` props for this. `bodyTuning` is global session
state (not persisted per race), so it resets on reload.

**How to apply:** if asked to make hands smaller, point at / extend the Hands dial
range — don't look for a per-race default.
