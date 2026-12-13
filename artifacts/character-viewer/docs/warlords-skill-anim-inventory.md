# Warlords skill ↔ animation inventory

Generated for the skill-anim mapping pass on `/viewer?era=warlords`.

## Counts

| Metric | Value |
|--------|------:|
| Baked clips on disk (staged) | 106 |
| Class skills in CLASS_SKILL_META | 179 |
| Weapon-tree skill nodes | 38 |
| Distinct animKeys referenced by skills | 33 |
| Skill animKeys resolving to on-disk bake | 33 |
| Skill animKeys still missing a bake | 0 |
| On-disk clips unused by any skill | 84 |

Before this change: several high-traffic keys (`crawl`, `unarmed_spin`, `throw_overhand`, `run_jump_attack`, `wall_grab`) pointed at **missing** `uploads/*` / `action/*` paths, so the viewer fell back to idle/default. After: **0 missing**.

## Catalog path fixes (`animations.ts`)

| animKey | Old baked path | New baked path |
|---------|----------------|----------------|
| \`crawl\` | \`uploads/locomotion/Crawling\` | \`locomotion/crawl\` |
| \`unarmed_spin\` | \`action/northern soul spin combo\` | \`combat/finisher\` |
| \`throw_overhand\` | \`action/throw object\` | \`rifle/toss-grenade\` |
| \`run_jump_attack\` | \`uploads_2026_06/combat/melee run jump attack\` | \`combat/finisher\` |
| \`wall_grab\` | \`uploads/locomotion/hard_landing\` | \`locomotion/climbup_1m\` |
| \`climbup_1m\` | \`uploads/locomotion/Climbing_To_Top\` | \`locomotion/climbup_1m\` |
| \`dodge\` | \`locomotion/dodging\` | \`locomotion/dodge_fwd\` |
| \`fishing_cast\` | \`uploads_2026_06/survival/fishing cast\` | \`rifle/toss-grenade\` |
| \`pistol_*\` | \`pistol/pistol idle (spaces)\` | \`pistol/pistol-idle (kebab)\` |
| \`bow_draw / bow_overdraw\` | \`(new keys)\` | \`longbow/draw, longbow/overdraw\` |

## Skill → animation changes (`classSkillMeta.ts` / `weaponSkills.ts`)

| Skill | Old animKey | New animKey | Reason |
|-------|-------------|-------------|--------|
| \`mage.mana-shield\` | \`sword_block\` | \`magic_cast_2h\` | Arcane ward should cast, not raise a physical shield |
| \`mage.magic-missile\` | \`magic_cast\` | \`staffattack\` | Quick bolt pose fits missile spam |
| \`mage.blink\` | \`magic_cast\` | \`aerial_evade\` | Teleport/blink needs evade motion, not cast plant |
| \`mage.portal\` | \`magic_cast\` | \`dodge_fwd\` | Portal exit uses dash body |
| \`warrior.taunt\` | \`sword_block\` | \`magic_cast\` | War cry / shout gesture |
| \`warrior.warbound\` | \`sword_block\` | \`magic_cast\` | Buff self-cast, not block |
| \`warrior.avatar-form\` | \`sword_block\` | \`magic_cast_2h\` | Transformation channel |
| \`warrior.execute\` | \`sword_combo_finisher\` | \`finisher\` | Use dedicated combat/finisher bake |
| \`warrior.demoralizing-shout\` | \`sword_attack_a\` | \`magic_cast\` | Shout is not a slash |
| \`raider.charge\` | \`crawl\` | \`torch_run\` | Charge dash — crawl was wrong motion |
| \`raider.bladestorm\` | \`sword_attack_a\` | \`unarmed_spin\` | Spinning AoE → finisher flourish |
| \`ranger.power-shot\` | \`bow_shot\` | \`bow_overdraw\` | Unused longbow/overdraw fits charged shot |
| \`ranger.precision\` | \`bow_shot\` | \`bow_draw\` | Unused longbow/draw for aimed shot |
| \`ranger.stealth-strike\` | \`crawl\` | \`sneak_l\` | Stealth approach, not belly crawl |
| \`ranger.shadow-step\` | \`crawl\` | \`dodge_fwd\` | Blink step |
| \`ranger.barbed-trap\` | \`bow_shot\` | \`throw_overhand\` | Trap placement → toss-grenade |
| \`thief.pistol-shot\` | \`bow_shot\` | \`pistol_gunplay\` | Bow recoil was wrong for pistol |
| \`thief.between-the-eyes\` | \`bow_shot\` | \`pistol_gunplay\` | Pistol shot |
| \`thief.vanish\` | \`crawl\` | \`aerial_evade\` | Vanish/fade |
| \`thief.smoke-bomb\` | \`throw_overhand→missing\` | \`throw_overhand→rifle/toss-grenade\` | Fixed missing throw bake |
| \`thief.grappling-hook\` | \`crawl\` | \`wall_grab\` | Pull/mantle proxy (climbup_1m) |
| \`verduror.plant-seed\` | \`magic_cast\` | \`plant_seed\` | Unused locomotion/plant_seed |
| \`verduror.slip-step\` | \`magic_cast\` | \`dodge_fwd\` | Step/dodge |
| \`verduror.barrel-trap\` | \`magic_cast\` | \`throw_overhand\` | Place/throw trap |
| \`bow.pierce\` | \`throw_overhand\` | \`bow_overdraw\` | Pierce is a bow shot, not a throw |
| \`staff.lance\` | \`run_jump_attack(missing)\` | \`staffattack\` | Broken jump-attack path → staff bolt |
| \`pick.mine\` | \`mine(missing)\` | \`sword_attack_c\` | Missing crafting mine bake |

Many additional mastery aliases were retargeted the same way (shouts→cast, traps→throw, pistols→gunplay, stealth→sneak/crouch/dodge, power shots→draw/overdraw). Full table lives in `CLASS_SKILL_META`.

## Used vs unused baked clips

### Used by at least one skill (baked path)

- \`combat/attack\`
- \`combat/finisher\`
- \`locomotion/aerial_evade\`
- \`locomotion/climbup_1m\`
- \`locomotion/crouch_idle\`
- \`locomotion/dodge_fwd\`
- \`locomotion/plant_seed\`
- \`locomotion/sneak_l\`
- \`locomotion/torch_run\`
- \`longbow/draw\`
- \`longbow/overdraw\`
- \`longbow/recoil\`
- \`magic/staffattack\`
- \`magic/standing-idle\`
- \`pistol/gunplay\`
- \`rifle/reloading\`
- \`rifle/toss-grenade\`
- \`sword_shield/sword-and-shield-attack\`
- \`sword_shield/sword-and-shield-block\`
- \`sword_shield/sword-and-shield-slash\`
- \`unarmed/hook_punch\`
- \`unarmed/punching\`

### Still unused by skills (available for future mapping)

These remain on disk for locomotion, packs, or future skills — **not deleted**:

- \`locomotion/cover_sneak_l\`
- \`locomotion/cover_sneak_r\`
- \`locomotion/cover_to_stand\`
- \`locomotion/crawl\`
- \`locomotion/dive_in\`
- \`locomotion/dodge_back\`
- \`locomotion/dodge_l\`
- \`locomotion/dodge_r\`
- \`locomotion/fall_in\`
- \`locomotion/idle\`
- \`locomotion/jump\`
- \`locomotion/left-strafe\`
- \`locomotion/left-strafe-walking\`
- \`locomotion/right-strafe\`
- \`locomotion/right-strafe-walking\`
- \`locomotion/run_to_dive_in\`
- \`locomotion/run_to_fall\`
- \`locomotion/running\`
- \`locomotion/sneak_r\`
- \`locomotion/stand_to_cover\`
- \`locomotion/swim\`
- \`locomotion/swim_fast\`
- \`locomotion/swim_to_edge\`
- \`locomotion/torch_run_stop\`
- \`locomotion/tread_water\`
- \`locomotion/walking\`
- \`longbow/aim-idle\`
- \`longbow/aim-walk-back\`
- \`longbow/aim-walk-forward\`
- \`longbow/aim-walk-left\`
- \`longbow/aim-walk-right\`
- \`longbow/disarm\`
- \`longbow/equip\`
- \`longbow/idle\`
- \`longbow/run-back\`
- \`longbow/run-forward\`
- \`longbow/run-left\`
- \`longbow/run-right\`
- \`longbow/walk-back\`
- \`longbow/walk-forward\`
- \`longbow/walk-left\`
- \`longbow/walk-right\`
- \`magic/standing-jump\`
- \`magic/standing-jump-running\`
- \`magic/standing-jump-running-landing\`
- \`magic/standing-land-to-standing-idle\`
- \`magic/standing-run-back\`
- \`magic/standing-run-forward\`
- \`magic/standing-run-left\`
- \`magic/standing-run-right\`
- \`magic/standing-sprint-forward\`
- \`magic/standing-turn-left-90\`
- \`magic/standing-turn-right-90\`
- \`magic/standing-walk-back\`
- \`magic/standing-walk-forward\`
- \`magic/standing-walk-left\`
- \`magic/standing-walk-right\`
- \`pistol/pistol-idle\`
- \`pistol/pistol-run\`
- \`pistol/pistol-walk\`
- \`rifle/downrange-aiming-idle\`
- \`rifle/firing\`
- \`rifle/firing-rifle\`
- \`rifle/hit-reaction\`
- \`rifle/idle\`
- \`rifle/rifle-aiming-idle\`
- \`rifle/rifle-jump\`
- \`rifle/rifle-run\`
- \`rifle/run-backwards\`
- \`rifle/run-forward\`
- \`rifle/strafe\`
- \`rifle/strafe-2\`
- \`rifle/strafe-left\`
- \`rifle/strafe-right\`
- \`rifle/turn-left\`
- \`rifle/turning-right-45-degrees\`
- \`rifle/walk-forward\`
- \`rifle/walking\`
- \`rifle/walking-backwards\`
- \`sword_shield/diagonal-wall-run\`
- \`sword_shield/sword-and-shield-idle\`
- \`sword_shield/sword-and-shield-run\`
- \`sword_shield/wall-run\`
- \`unarmed/fight_idle\`

## Skills / motions still lacking a *good* dedicated animation

| Gap | Notes |
|-----|-------|
| unarmed_spin / bladestorm / crane-kick | Uses combat/finisher — need a true spin/kick bake |
| worge.*.form / shapeshift | Still magic_cast_2h — need dedicated morph/roar poses |
| sword.spear_grab / wall_grab | climbup_1m proxy — need grab-throw bake |
| raider.charge / torch_run | torch_run is a forward bash proxy, not a dedicated charge |
| shield smash family | Intentionally torch_run until shield-bash bake |
| fishing_* | Proxied to toss/plant_seed/magic idle — need fishing pack |
| pick.mine / crafting | No crafting bakes staged; mine uses overhead smash |
| mage.blink | aerial_evade proxy — ideal would be short teleport dissolve |

## Data-driven sources (do not hardcode in viewer UI)

1. `lib/game-content/src/classSkillMeta.ts` — class skill → animKey
2. `lib/game-content/src/animations.ts` — animKey → baked path
3. `lib/game-content/src/weaponSkills.ts` — weapon tree nodes
4. `lib/game-content/src/weaponSkillPlacements.ts` — API archetype → animKey
5. `lib/character-kit/src/clipFallback.ts` — CDN name aliases only

## Deploy (owner — do not run from this PR)

```bash
cd artifacts/character-viewer
pnpm run build:production   # or: pnpm run build
wrangler pages deploy dist/public --project-name toon-rts-character-viewer
```

Animation JSON is served from R2 (`grudge-assets`); mapping-only changes need a Pages deploy of the viewer/game-content bundle, not a re-upload of clips.
