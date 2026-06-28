---
name: grudge-animation
description: GRUDGE project-specific animation runtime — baked Bip001 clip loading, anim packs, Mixamo→Bip001 retargeting, and the /world AnimationDirector (damped gait blend tree, overlay channel, predictive one-shot buffering, dodge, weapon-skill anims, async preview seam). Use when wiring animations into the lab viewer or the 3D world (/game/world), adding a new clip to the character, or changing locomotion/skill/dodge/preview behavior. For generic Three.js animation, use the threejs-animation skill instead.
---

# GRUDGE Animation Runtime

How baked clips actually drive the character in the lab and the game. This sits ON TOP of
generic Three.js animation (see `threejs-animation`) — read this for the project's wiring,
file paths, and gotchas.

## The clip flow

1. Art → baked rotation-only JSON via the **grudge-asset-pipeline** skill
   (`public/anims/baked/**`).
2. Code references those clips by stable key, never raw paths:
   - `lib/game-content/src/animations.ts` — `ANIM_LIBRARY` (clip↔key by `AnimCategory`,
     optional `baked?` path), `ANIM_BY_KEY`, `WEAPON_ATTACK_ANIM`.
   - `lib/character-kit/src/anims.ts` — `ANIM_PACK_CLIPS` (idle/walk/run/attack sets per
     `AnimPack`), `SPRINT_CLIP`, `bakedClipUrl(rel)`, `loadBakedClip(rel)`,
     `toRotationOnlyClip(clip)`.
3. Runtime loads the JSON (`fetch` → `THREE.AnimationClip.parse` / `loadBakedClip`) and
   plays it on an `AnimationMixer`.

**Why rotation-only:** one clip retargets onto every race/scale. `toRotationOnlyClip`
strips position/scale tracks so differing bone lengths never stretch the mesh.

## Retargeting (Mixamo → Bip001)

- Bake-time retargeting (bind-relative transfer) lives in
  `artifacts/character-viewer/tools/bake-anims.mjs`.
- Load-time, `artifacts/character-viewer/src/components/viewer/AnimationLoader.tsx`
  fetches baked JSON and applies `toRotationOnlyClip`.
- **Reserved keys:** Digit/Numpad 1-9 are owned by emotes — never bind new global anim
  hotkeys in that range. The /world animator therefore uses LETTER keys (see below).

## /world runtime: the AnimationDirector (the working solution)

The 3D world no longer hand-rolls per-frame crossfades. ALL animation on the live
character is delegated to one class:

`artifacts/grudge-game/src/pages/world/animDirector.ts` — `AnimationDirector`, pure
three.js (no React). `GameCharacter.tsx` builds it and drives it once per frame via
`update(delta)` (the director owns `mixer.update`).

**Public API** (stable — preserve it when editing):
- `new AnimationDirector(mixer, { idle, walk, run, sprint })` — four locomotion clips.
- `setGaitTarget(moving, sprinting)` — set each frame from move intent.
- `playOneShot(clip, { fade?, timeScale?, onEnd? })` — fire immediately.
- `requestOneShot(clip, opts)` — PREDICTIVE: queues if one-shot is mid-play, fires at the
  active one's blend-out window (combo feel).
- `playLoop(clip, fade)` / `clearOverlay(fade)` — looped overlay (HUD preview) + clear.
- `update(delta)` — advances gait + overlay influence + mixer.
- `dispose()` — removes the internal `finished` listener; call on teardown.
- getters `busy` (a one-shot is playing) / `loopActive` (a loop overlay is up).

**How it blends:**
- **Locomotion** = a damped `gait` scalar (0..1) cross-blends the four clips along bands
  `idle@0 / walk@0.34 / run@0.7 / sprint@1` (`GAIT_RATE=9` /s chase). Start/stop ramps
  through walk naturally; never a hard 2-clip switch. Do NOT fake sprint by scaling `run`
  timeScale (the old hack) or by manual `crossFadeTo` in `useFrame` (the old runtime) —
  feed `setGaitTarget` instead.
- **Overlay channel** = ONE one-shot OR loop, scaled by a single `overlayInfluence` that
  simultaneously scales the whole locomotion layer down by `(1 - influence)`, so the two
  layers never sum past weight 1 (the additive-overshoot bug).
- **Cloned clips:** overlay actions use a per-clip CLONE (cached by `clip.uuid` in
  `overlayClones`) so an overlay that reuses a locomotion clip (e.g. previewing "Run")
  gets its own action and can't fight the loco-layer weight on the shared action.
- The mixer `finished` listener is owned INSIDE the director — don't add a second one.

## /world overlays: preview, weapon skills, dodge

`GameCharacter.tsx` routes four overlay sources through the director, each guarded by its
OWN async-load request token so a slow/stale load can't preempt a newer action:

- **HUD anim preview** (`previewReqRef`) — `worldStore.requestPreview(rel, loop)` /
  `clearPreview()` bump `preview.token`; loop holds until movement, one-shot returns to
  locomotion.
- **Weapon skills** (`skillReqRef`) — `worldStore.requestSkill(rel)` bumps
  `skillCast.token`; plays the skill's baked clip as a one-shot.
- **Attack** — Space, the loadout's `WEAPON_ATTACK_ANIM` one-shot.
- **Dodge** (`dodgeReqRef`) — `worldStore.requestDodge(dir)` bumps `dodge.token`. Dodge is
  a physics burst (`DODGE_SPEED=7.6`, `DODGE_TIME=0.4s`) PLUS a directional clip
  (`DODGE_CLIPS` f/b/l/r) and a facing snap; during the burst it skips the normal facing
  lerp and applies the impulse.

**Two async-race gotchas — the most fragile part of the runtime:**
1. **Stale-load invalidation (all channels):** every request bumps a ref; on `await`
   resolve, drop the clip if the ref moved (death/clear/newer request). Without it a stale
   clip revives after death/clear. Tokens are also bumped by `resetWorldInput` and
   snapshotted on character reload so a pre-reload request can't fire post-reload.
2. **Physics-coupled window gate (dodge only):** the dodge clip is async; the request
   token alone only drops it when a NEWER dodge supersedes it. A first-use uncached/slow
   load can resolve AFTER the impulse window ended and play a stray roll while idle. So the
   dodge play callback ALSO bails if `dodgeTimerRef.current <= 0` (window elapsed). The
   cached path calls it synchronously while the timer is primed, so it always plays. Only
   add a window gate to overlays tied to a movement/physics burst — preview/skill are
   intentionally fire-whenever-loaded.

## Deriving the equipped skills — `worldSkills.ts`

`artifacts/grudge-game/src/pages/world/worldSkills.ts`:
- `skillsForPack(animPack)` → maps `AnimPack` to a `WeaponType`
  (`sword_shield→sword`+`shield`, `longbow→bow`, `magic→staff`, `unarmed`→curated unarmed
  set), pulls `WEAPON_SKILL_TREE_BY_TYPE`, keeps ONLY nodes whose `animKey` resolves to a
  real baked clip (`ANIM_BY_KEY[k].baked`), caps at the 6 hotkey slots, attaches a hotkey
  label. Returns `WorldSkill[]`.
- Exports the keybind constants: `SKILL_KEY_CODES`/`SKILL_KEY_LABELS` =
  Q/E/R/F/G/T, `DODGE_KEY_CODE`/`LABEL` = C, `STOP_KEY_CODE`/`LABEL` = X — all clear of the
  reserved Digit/Numpad 1-9 emote range and the WASD cluster.

## Input + HUD

- `useWorldInput.ts` takes the derived `skills` (via ref): C = dodge (direction from
  current move intent), Q/E/R/F/G/T = `requestSkill(skills[n].baked)`, X = `clearPreview`.
- `WorldPage.tsx` renders the collapsible **Animator** panel: hotkey legend, weapon-skill
  buttons (play + show assigned clip), 4-direction dodge buttons. **lucide icons only —
  NEVER emoji in rendered UI.**

## Codex Animations page

`artifacts/grudge-game/src/pages/Animations.tsx` fetches
`/anims/baked/anim-manifest.json` at runtime and flags each clip wired / baked /
catalog-only / missing. lucide icons only.

## Checklist for adding a new playable clip

1. Bake + manifest + validate (grudge-asset-pipeline skill).
2. Add the key to `ANIM_LIBRARY` (game-content, with its `baked` path) and/or
   `ANIM_PACK_CLIPS` (character-kit).
3. If it's a weapon attack, map it in `WEAPON_ATTACK_ANIM`.
4. To make it a /world weapon skill, it just needs a baked `ANIM_LIBRARY` entry on a node
   in `WEAPON_SKILL_TREE_BY_TYPE` for the relevant weapon — `skillsForPack` auto-surfaces
   it (baked-only, capped at 6).
5. `pnpm run validate` (the anim validator catches a dangling key).
6. Optionally surface it in the Animator panel via `requestPreview` / `requestSkill`.

## Universal character coverage (design constraint)

**Every animation system change must work for ALL playable character families — not just
Heavy or one race:**

| Family | Skeleton | Loader / profile | Who |
|--------|----------|------------------|-----|
| **Grudge-6 races** | Bip001 | `baked-bip001` — rotation-only JSON | Barbarians, Dwarves, Elves, Orcs, Undead, Western Kingdoms |
| **Nexus characters** | Bip001 or mixamorig | Per-roster entry in `gameCharacters.ts` / forms | Champions, legends, Grudge R2 models |
| **NPCs** | Same as their archetype | Shared `AnimationDirector` + defaults | Soldiers, enemies, ambient NPCs — no one-off clip paths |

**Rules when adding clips, defaults, AI bindings, or editor UX:**

1. **Stable gameplay keys first** — `ANIM_LIBRARY.key`, `MARVEL.*`, `LOCO.*`, harvest/traversal
   keys. Never bind UI or AI to raw FBX paths or pack-specific filenames.
2. **Bake to the canonical skeleton** — Bip001 rotation-only JSON for races/Nexus Bip001;
   mixamorig JSON/FBX for mixamorig rigs. Source art (Mixamo, Marvel Rivals, etc.) is
   input only; runtime always sees the target skeleton.
3. **One defaults table** — locomotion, skills, harvest, swim, climb defaults live in
   `game-content` (or a shared facade), keyed by `GameplayMode` / `AnimPack` / tool id,
   not per-artifact. `animBindings`, AI assistant, viewer gear presets, and arpg stance
   packs all read the same source.
4. **Profile-aware loader** — `CharacterAnimProfile` (`mixamorig-fbx` | `baked-bip001` |
   `gltf-native`) picks the clip resolver; `AnimationDirector` stays identical on top.
5. **NPC parity** — if a clip is valid for the player, an NPC with the same skeleton +
   anim pack must be able to play it without a separate catalog.

Heavy/arpg-only packs (e.g. `HEAVY_CLIPS`) are **staging labs** until baked or mirrored
into the universal `ANIM_LIBRARY` + defaults — do not treat them as the long-term source
of truth for Grudge-6 or Nexus.

## Constraints (additive)

Only touch `grudge-game/src/pages/world/*` + `lib/*` READS. NEVER mutate the
`character-viewer` lab runtime — it's the stable reference. WebGL is unverifiable in the
headless sandbox (no GPU); the HUD renders but the canvas needs a real GPU browser, so
blend/dodge timing can only be eyeballed in a real browser.
