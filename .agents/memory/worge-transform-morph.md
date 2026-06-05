---
name: Worge transform morph + form kits
description: Why the worge body-swap is a point-cloud morph (not a vertex morph) and the lifecycle invariants around it.
---

# Worge animal-form transform morph

The viewer's worge body-swap (humanoid ↔ bear/boar/goat) is a **point-cloud
morph**, NOT a literal vertex morph.

**Why:** the humanoid FBX and each animal GLB have entirely different topology and
vertex counts, so vertices cannot be paired. Instead we sample N≈5000 surface
points from the source body and N from the target, then fly each point src→tgt
over ~1.5s with an upward arc + colour lerp. When the cloud lands, the store flips
`currentFormId` and the *stable rigged* model takes over.

## Lifecycle invariants (must hold or the scene breaks)

- Scene hides BOTH rigged bodies while `transformPhase === "morphing"`
  (`<group visible={!morphing}>`). Therefore **any path that enters "morphing"
  must also guarantee an exit**, or the scene is left with no visible body.
- The morph component (`TransformMorph`) drives the timeline and calls
  `finishTransform()` exactly once at t≥1. On async cloud-load failure it MUST
  call `cancelTransform()` (reverts to the FROM body) — otherwise a failed GLB
  load strands the viewer bodiless. **Why:** a `console.error`-only catch was the
  exact deadlock an architect review caught.
- `beginTransform` guards re-entry (ignores calls while already morphing) and
  no-ops when `to === currentFormId`.

## Form kits

- Each form is treated like a "weapon": 5 abilities (icon=lucide name string,
  hotkey 1-5, baked GLB clip key, distinct VFX effect tag, perk desc) + 3
  passives. The `icon` is a **string** so art PNGs can swap in later without code
  changes; `FormAbilityBar` maps string→lucide component.
- Bear's "Iron Hide" uses `effect: "armor"`, which `fireFormAbility` stacks
  (cap 5) in `armorStacks`; stacks clear on any non-bear `finishTransform` and on
  race change. Shown as live pips + a persistent gold aura ring in AnimalForm.
- VFX: AnimalForm has a per-effect `ARCH` table (colour/origin/spread/gravity/
  ring) driving a one-shot particle burst + ground-ring flash; goat/leap effects
  also physically hop the model root (parabolic lift).
