# Character Studio — Animation, Blend & Spar AI

Shared systems for **every era** (Warlords, Nexus/toon, Voxel, Armada) and every
character family (Grudge-6 races, Nexus squad, toon aliases, voxel band, armada
crew). There is **no** per-era AnimationDirector fork in the den.

Live lab: [character.grudge-studio.com/viewer?studio=1&era=warlords](https://character.grudge-studio.com/viewer?studio=1&era=warlords)

## Architecture

| Layer | Package | Module | Role |
|-------|---------|--------|------|
| Clip bank | `@workspace/game-content` | `studioAnimBank.ts` | Gameplay roles → baked paths (loco, combat, cast, reactions, emotes) |
| Blend graph | `@workspace/game-content` | `animBlendGraph.ts` | 1D/2D spaces, crossfade rules, additive layers, masks, state machine |
| Spar AI | `@workspace/game-content` | `sparAi.ts` | Utility AI profiles → intents for the blend graph |
| Era roster | `@workspace/game-content` | `eraCharacterRoster.ts` | Cross-era opponent ids (Spar picker) |
| Runtime | `@workspace/character-kit` | `animDirector.ts` + `blendLayer.ts` | Mixer gait + overlay + graph tick |
| Studio wire | `character-viewer` | `studioAnimDirector.ts`, Spar/Blend panels | Lab UI + SparOpponentRig |

```
conditions / Spar intent
        │
        ▼
  evaluateAnimState → roleForState → BlendLayer
        │                    │
        │                    ├─ setGaitTarget (loco)
        │                    └─ playOneShot / playLoop (combat/cast/…)
        ▼
  AnimationDirector.update → AnimationMixer
```

## Animation bank (more clips, shared)

`STUDIO_ANIM_BANK` covers:

- **Locomotion:** idle, walk, run, sprint, strafe L/R, jump, fall, land, dodge F/B/L/R
- **Combat:** light/heavy, block, parry
- **Reactions:** flinch, stagger, knockdown, getup, death
- **Casting / ki:** cast, channel, ki charge
- **Emotes / additive:** taunt, wave, dance, breathe

Studio surfaces these via `UNIVERSAL_BANK_ANIMS` + expanded `LOCOMOTION_ANIMS`.
Paths resolve through `clipFallback` aliases onto staged kebab bakes (no third-party ripped assets).

## Blend systems

Exposed in **Anim → Blend layer** drawer:

- **1D gait** — idle@0 / walk@0.34 / run@0.7 / sprint@1
- **2D direction** — speed × facing (strafe samples)
- **Crossfade rules** — per-state table (`CROSSFADE_RULES`) + optional override
- **Additive weights** — breathe / flinch / aim
- **Upper-body blend** — attack/cast while moving (`overlayBlend` &lt; 1)
- **Root motion flags** — dodge / knockdown / death
- **Force state** — preview any graph state

## Spar AI

**Combat → Spar mode** drawer:

| Profile | Behavior |
|---------|----------|
| Passive Dummy | Idle / flinch only |
| Sparring | Balanced spacing + light strings |
| Aggressive Rushdown | Close + pressure |
| Zoner / Caster | Kite + cast / ki |
| Defensive Counter | Block/dodge heavy |
| Boss | Mixed long combos |

Difficulty scales reaction time, block/dodge chance, and aggression.
Opponents are picked from `ERA_CHARACTER_ROSTER` (any era). The AI only emits
`SparIntent` → `AnimGraphConditions` — same BlendLayer as the hero.

## Nexus / toons

`normalizeGameEra("toon"|"toon_rts") → "nexus"`. Nexus roster entries use
`pipeline: "toon"` and `animProfile: "baked-bip001"` with the **same** bank.
`ERA_SHARED_ANIM_PIPELINE` in `eraCharacterContract.ts` documents the contract;
do not add a Nexus-only mixer/director.

## Studio UI map

- Anim tab → Blend layer drawer + clip catalog (incl. universal bank)
- Combat tab → training dummy + **Spar mode** drawer
- Scene → `SparOpponentRig` when Spar enabled

## Verify

```bash
pnpm run typecheck:libs
pnpm --filter @workspace/character-viewer run typecheck
pnpm --filter @workspace/character-viewer run build
pnpm --filter @workspace/scripts run test:studio-blend-spar
pnpm run validate   # needs baked tree present (CI / local sync)
```
