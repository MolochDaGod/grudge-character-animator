# Warlords item combat profiles

Data SSOT: `lib/game-content/src/itemCombatProfile.ts`.

## Item type → clips, grip, hit volume, impact window

| Id | Label | Idle key | Primary attack (baked) | Work key | Grip pos / rot | Hit volume | Impact window |
|----|-------|----------|------------------------|----------|----------------|------------|---------------|
| `weapon.dagger` | Dagger | `idle` | `unarmed_hook` → `unarmed/hook_punch` | — | [0,0.02,0.01] / [0,0,-8]° | capsule L=0.28 r=0.04 | 28–55% |
| `weapon.sword` | Sword | `idle_shield` | `sword_combo_finisher` → `sword_shield/sword-and-shield-slash` | — | [0.01,0.04,0.02] / [-5,0,-12]° | capsule L=0.55 r=0.06 | 30–58% |
| `weapon.axe` | Axe | `idle` | `sword_attack_c` → `combat/attack` | — | [0.02,0.05,0.01] / [-8,5,-15]° | capsule L=0.48 r=0.07 | 35–62% |
| `weapon.hammer` | War Hammer | `idle` | `sword_attack_c` → `combat/attack` | — | [0.02,0.06,0] / [-10,0,-10]° | capsule L=0.22 r=0.11 | 40–65% |
| `weapon.mace` | Mace | `idle` | `sword_attack_c` → `combat/attack` | — | [0.02,0.05,0] / [-8,0,-10]° | capsule L=0.26 r=0.10 | 38–62% |
| `weapon.spear` | Spear / Polearm | `idle` | `sword_attack_b` → `sword_shield/sword-and-shield-attack` | — | [0.02,0.08,0.04] / [-15,0,0]° | capsule L=0.95 r=0.04 | 32–55% |
| `weapon.staff` | Staff / Wand | `magic_idle` | `staffattack` → `magic/staffattack` | — | [0.02,0.1,0.02] / [-20,0,0]° | spawn L=0.00 r=0.06 | 28–50% |
| `weapon.bow` | Bow | `bow_idle` | `bow_shot` → `longbow/recoil` | — | [0.02,0.06,0.04] / [0,90,0]° | spawn L=0.00 r=0.05 | 45–70% |
| `weapon.shield` | Shield | `idle_shield` | `torch_run` → `locomotion/torch_run` | — | [-0.04,0.05,0.06] / [0,0,15]° | box 0.28×0.36×0.08 | 25–55% |
| `weapon.pick` | Pick | `idle` | `sword_attack_c` → `combat/attack` | `sword_attack_c` | [0.02,0.05,0.01] / [-12,5,-12]° | capsule L=0.35 r=0.06 | 35–60% |
| `weapon.fishing` | Fishing Rod | `fishing_idle` | `fishing_cast` → `rifle/toss-grenade` | `fishing_cast` | [0.02,0.08,0.02] / [-25,0,0]° | spawn L=0.00 r=0.05 | 40–70% |
| `weapon.other` | Other / Unarmed | `idle` | `unarmed_punch` → `unarmed/punching` | `plant_seed` | [0,0,0] / [0,0,0]° | capsule L=0.20 r=0.06 | 30–55% |
| `weapon.greatsword` | Greatsword | `idle` | `finisher` → `combat/finisher` | — | [0.02,0.06,0.03] / [-8,0,-15]° | capsule L=0.85 r=0.06 | 32–60% |
| `tool.build_hammer` | Build Hammer | `idle` | `sword_attack_c` → `combat/attack` | `sword_attack_c` | [0.02,0.05,0] / [-10,0,-8]° | capsule L=0.20 r=0.10 | 38–62% |
| `tool.pickaxe` | Pickaxe | `idle` | `sword_attack_c` → `combat/attack` | `sword_attack_c` | [0.02,0.05,0.01] / [-12,5,-12]° | capsule L=0.35 r=0.06 | 35–60% |
| `tool.axe` | Felling Axe | `idle` | `sword_attack_c` → `combat/attack` | `sword_attack_c` | [0.02,0.05,0.01] / [-8,5,-15]° | capsule L=0.48 r=0.07 | 35–62% |
| `tool.sickle` | Sickle | `idle` | `sword_attack_a` → `sword_shield/sword-and-shield-slash` | `sword_attack_a` | [0,0,0] / [0,0,0]° | capsule L=0.32 r=0.04 | 30–55% |
| `tool.hoe` | Hoe | `idle` | `plant_seed` → `locomotion/plant_seed` | `plant_seed` | [0,0,0] / [0,0,0]° | capsule L=0.30 r=0.05 | 35–70% |
| `tool.watering_can` | Watering Can | `idle` | `plant_seed` → `locomotion/plant_seed` | `plant_seed` | [0,0,0] / [0,0,0]° | spawn L=0.00 r=0.08 | 30–80% |
| `tool.fishingrod` | Fishing Rod | `fishing_idle` | `fishing_cast` → `rifle/toss-grenade` | `fishing_cast` | [0.02,0.08,0.02] / [-25,0,0]° | spawn L=0.00 r=0.05 | 40–70% |
| `tool.bandage` | Bandage | `idle` | `apply_bandage` → `locomotion/plant_seed` | `apply_bandage` | [0,0,0] / [0,0,0]° | sphere L=0.00 r=0.08 | 20–90% |

## Gaps (still need dedicated art)

| Gap | Current proxy |
|-----|---------------|
| True greatsword / greataxe packs | Shares sword/axe overhead + finisher |
| Dedicated spear thrust pack | `sword_attack_b` / dash attack |
| Harvest mine / chop FBX | `sword_attack_c` (combat/attack) |
| Build hammer mesh | `awaitingAsset: true` — uses combat hammer grip + overhead |
| Fishing cast body | `rifle/toss-grenade` proxy |
| Bow projectile trail | Spawn point only (no arrow mesh yet) |
| Sickle / scythe unique swing | Slash / cleave proxies |

## How to tune in the viewer

1. Open `/viewer?era=warlords`, equip a weapon.
2. Weapon panel → enable **Combat** (training dummy) + **Show debug gizmos**.
3. Play an attack clip — capsule turns **red** inside the impact window; hits flash the dummy.
4. Persist grip overrides via Weapon panel sliders (localStorage); commit good values back into `itemCombatProfile.ts`.
