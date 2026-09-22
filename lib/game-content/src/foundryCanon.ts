// Canonical Foundry create kit + class trees.
// Trees: ObjectStore master-skillTrees.json 3.0.0
// L0 / class items / unique weapons / T0: class-kit + master-items 2.1.0
// Do not invent skills or items — only rows that exist in those catalogs.

type ClassId =
  | "warrior"
  | "raider"
  | "mage"
  | "priest"
  | "ranger"
  | "thief"
  | "worge"
  | "verduror";

export interface FoundryKitSkill {
  id: string;
  name: string;
  description: string;
  iconUrl: string;
}

export interface FoundryStarterItem {
  id: string;
  name: string;
  weaponType: string;
  slot: "main_hand" | "off_hand";
  iconUrl: string;
  tier: 0;
  stats?: Record<string, number>;
  description?: string;
}

export interface FoundryClassKit {
  level0: {
    id: string;
    name: string;
    effect: string;
    slot: "F";
    kind: "passive" | "form";
    description: string;
    iconUrl: string;
  };
  classItem: {
    id: string;
    label: string;
    weaponType: string;
    hotkey: "R";
    hint: string;
    skills: FoundryKitSkill[];
  };
  uniqueWeapon: {
    id: string;
    label: string;
    weaponType: string;
    hotkey: "1–5";
    hint: string;
    skills: FoundryKitSkill[];
  };
  startingKit: FoundryStarterItem[];
}

export interface RawSkill {
  n: string;
  i: string;
  d: string;
  stats: Record<string, string | number>;
  iconPath?: string;
  canonicalId?: string;
}
export interface RawTier {
  lvl: number;
  label: string;
  hint: string;
  auto?: boolean;
  picks?: number;
  skills: RawSkill[];
}
export interface RawClass {
  id: ClassId;
  name: string;
  role: string;
  color: string;
  presetId: string;
  description: string;
  tiers: RawTier[];
}

export const CLASS_FOUNDRY_KIT: Record<ClassId, FoundryClassKit> = {
  mage: {
    level0: {
      id: "m_l0_leyline",
      name: "Leyline",
      effect: "+6 Mana",
      slot: "F",
      kind: "passive",
      description: "Staff starter. Open a leyline for mana. F on the avatar.",
      iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/firemage/firemage_01.png"
    },
    classItem: {
      id: "tome",
      label: "Tome",
      weaponType: "TOME",
      hotkey: "R",
      hint: "Off-hand relic surge. Wand is the ley unique weapon.",
      skills: [
        {
          id: "tome_flame_wave_fireball_inferno_shield_crimson_surge_inferno_page",
          name: "Inferno Page",
          description: "Flame Wave, Fireball, Inferno Shield, Crimson Surge. Dash burn.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/firemage/firemage_20.png"
        },
        {
          id: "tome_ice_nova_frost_lance_glacial_shield_frozen_surge_glacier_page",
          name: "Glacier Page",
          description: "Ice Nova, Frost Lance, Glacial Shield, Frozen Surge. Dash chill.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/firemage/firemage_21.png"
        },
        {
          id: "tome_thorn_burst_healing_bloom_natures_shield_ancient_surge_verdant_page",
          name: "Verdant Page",
          description: "Thorn Burst, Healing Bloom, Nature's Shield, Ancient Surge. Dash growth.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/firemage/firemage_22.png"
        },
        {
          id: "tome_divine_wave_sacred_shield_smite_radiant_surge_dawn_page",
          name: "Dawn Page",
          description: "Divine Wave, Sacred Shield, Smite, Radiant Surge. Dash grace.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/bloodmage/bloodmage_20.png"
        },
        {
          id: "tome_energy_wave_time_stasis_mana_shield_ethereal_surge_void_page",
          name: "Void Page",
          description: "Energy Wave, Time Stasis, Mana Shield, Ethereal Surge. Dash mark.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/firemage/firemage_24.png"
        },
        {
          id: "tome_lightning_strike_chain_shock_storm_shield_voltaic_surge_storm_page",
          name: "Storm Page",
          description: "Lightning Strike, Chain Shock, Storm Shield, Voltaic Surge. Dash shock.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/firemage/firemage_25.png"
        }
      ]
    },
    uniqueWeapon: {
      id: "wand",
      label: "Wand",
      weaponType: "WAND",
      hotkey: "1–5",
      hint: "Mage and Priest bind the wand. Tome stays the class item on R.",
      skills: [
        {
          id: "wand_missile",
          name: "Magic Missile",
          description: "3 homing arcane bolts.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/abilities/ability_arcane_focus.png"
        },
        {
          id: "wand_blink",
          name: "Blink",
          description: "Instant teleport to the target location.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/firemage/firemage_03.png"
        },
        {
          id: "wand_chain",
          name: "Chain Lightning",
          description: "Lightning bouncing between enemies.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/firemage/firemage_06.png"
        },
        {
          id: "wand_meteor_shower",
          name: "Meteor Shower",
          description: "Rain meteors on a large area.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/firemage/firemage_10.png"
        }
      ]
    },
    startingKit: [
      {
        id: "t0-wand",
        name: "Apprentice Wand",
        weaponType: "WAND",
        slot: "main_hand",
        iconUrl: "https://assets.grudge-studio.com/game-assets/icons/pack/weapons/staff_1.png",
        tier: 0,
        stats: {
          damage: 14,
          speed: 70,
          combo: 50,
          crit: 1,
          block: 0,
          defense: 3
        },
        description: "Starter"
      },
      {
        id: "t0-offhand-tome",
        name: "Novice Tome",
        weaponType: "TOME",
        slot: "off_hand",
        iconUrl: "https://assets.grudge-studio.com/game-assets/icons/pack/weapons/Book_1.png",
        tier: 0,
        stats: {
          damage: 0,
          speed: 0,
          combo: 30,
          crit: 0,
          block: 2,
          defense: 4
        },
        description: "Starter"
      }
    ]
  },
  warrior: {
    level0: {
      id: "w_l0_warbound",
      name: "Warbound",
      effect: "+4 Defense",
      slot: "F",
      kind: "passive",
      description: "Knight-line starter. Plate discipline and threat. F on the avatar.",
      iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/paladin/paladin_01.png"
    },
    classItem: {
      id: "shield",
      label: "Shield",
      weaponType: "SHIELD",
      hotkey: "R",
      hint: "Off-hand aegis. Tap R the selected art · hold R the radial.",
      skills: [
        {
          id: "shield_immovable_grudge",
          name: "Immovable Grudge",
          description: "Plant the shield, impassable barrier wall for 5s.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/paladin/paladin_08.png"
        },
        {
          id: "shield_aegis_of_carnage",
          name: "Aegis of Carnage",
          description: "Shield erupts in crimson energy, AoE damage + self-heal.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/paladin/paladin_09.png"
        },
        {
          id: "shield_wraith_barrage",
          name: "Wraith Barrage",
          description: "Unleash stored parry-energy as rapid spectral strikes.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/paladin/paladin_10.png"
        },
        {
          id: "shield_broken_covenant",
          name: "Broken Covenant",
          description: "Anti-magic zone — enemy spells fail for 4s.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/paladin/paladin_11.png"
        },
        {
          id: "shield_last_of_the_line",
          name: "Last of the Line",
          description: "Invulnerable 3s. Heal to full on expiry if below 10% HP.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/paladin/paladin_12.png"
        },
        {
          id: "shield_dragon_barrier",
          name: "Dragon Barrier",
          description: "Shield becomes a fire-dragon head, breathe fire cone.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/paladin/paladin_13.png"
        }
      ]
    },
    uniqueWeapon: {
      id: "hands",
      label: "Hands",
      weaponType: "CLAW",
      hotkey: "1–5",
      hint: "Steel pair crafts Hands at the anvil — claw combat, not Worge forms.",
      skills: [
        {
          id: "claw_rending_slash",
          name: "Rending Slash",
          description: "Slashing strike. Hands primary.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills_rpg/skill_feral_instinct.png"
        },
        {
          id: "claw_blood_frenzy",
          name: "Blood Frenzy",
          description: "Attacks stack bleed on the target.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/barbarian/barbarian_22.png"
        },
        {
          id: "claw_instinct",
          name: "Instinct",
          description: "Slight health and a larger stamina buff / self-heal.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/abilities/ability_feral_instinct.png"
        },
        {
          id: "claw_beast_stomp",
          name: "Beast Stomp",
          description: "AoE stomp — damage and slow.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/abilities/ability_avatar_form.png"
        }
      ]
    },
    startingKit: [
      {
        id: "t0-sword",
        name: "Training Sword",
        weaponType: "SWORD",
        slot: "main_hand",
        iconUrl: "https://assets.grudge-studio.com/game-assets/icons/pack/weapons/Sword_01.png",
        tier: 0,
        stats: {
          damage: 18,
          speed: 95,
          combo: 0,
          crit: 1,
          block: 2,
          defense: 6
        },
        description: "Starter"
      },
      {
        id: "t0_shield",
        name: "Training Shield",
        weaponType: "SHIELD",
        slot: "off_hand",
        iconUrl: "https://assets.grudge-studio.com/game-assets/icons/pack/weapons/shield_01.png",
        tier: 0,
        stats: {
          damage: 0,
          speed: 0,
          crit: 0,
          block: 18,
          defense: 12
        },
        description: "Wooden training shield."
      }
    ]
  },
  ranger: {
    level0: {
      id: "r_l0_log",
      name: "Trail Log",
      effect: "+3 Dexterity",
      slot: "F",
      kind: "passive",
      description: "Bow starter. Mark the trail. F on the avatar.",
      iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/hunter/hunter_01.png"
    },
    classItem: {
      id: "scythe",
      label: "Scythe",
      weaponType: "SCYTHE",
      hotkey: "R",
      hint: "Combat scythe arts on R. Harvest R still picks the flower tool.",
      skills: [
        {
          id: "scythe_reap",
          name: "Reaping Slash",
          description: "Wide sweeping arc, builds Soul stacks.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/spells/slice-spirit-1.png"
        },
        {
          id: "scythe_shadow_step",
          name: "Shadow Step",
          description: "Teleport behind the target.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/necromancer/necromancer_02.png"
        },
        {
          id: "scythe_spiral",
          name: "Death Spiral",
          description: "Spinning scythe AoE channel.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/necromancer/necromancer_04.png"
        },
        {
          id: "scythe_grim_reaper",
          name: "Grim Reaper",
          description: "Transform into Death, AoE execute.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/necromancer/necromancer_07.png"
        }
      ]
    },
    uniqueWeapon: {
      id: "scythe",
      label: "Scythe",
      weaponType: "SCYTHE",
      hotkey: "1–5",
      hint: "Ranger and Thief craft the combat scythe at the engineer bench.",
      skills: [
        {
          id: "scythe_reap",
          name: "Reaping Slash",
          description: "Wide sweeping arc, builds Soul stacks.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/spells/slice-spirit-1.png"
        },
        {
          id: "scythe_shadow_step",
          name: "Shadow Step",
          description: "Teleport behind the target.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/necromancer/necromancer_02.png"
        },
        {
          id: "scythe_spiral",
          name: "Death Spiral",
          description: "Spinning scythe AoE channel.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/necromancer/necromancer_04.png"
        },
        {
          id: "scythe_grim_reaper",
          name: "Grim Reaper",
          description: "Transform into Death, AoE execute.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/necromancer/necromancer_07.png"
        }
      ]
    },
    startingKit: [
      {
        id: "t0-bow",
        name: "Short Bow",
        weaponType: "BOW",
        slot: "main_hand",
        iconUrl: "https://assets.grudge-studio.com/game-assets/icons/pack/weapons/Bow_01.png",
        tier: 0,
        stats: {
          damage: 20,
          speed: 85,
          combo: 15,
          crit: 2,
          block: 0,
          defense: 4
        },
        description: "Starter"
      }
    ]
  },
  worge: {
    level0: {
      id: "wr_l0_bear",
      name: "Bear Form",
      effect: "+4 Vitality",
      slot: "F",
      kind: "form",
      description: "Worge starter. 1H+tome or nature/arcane staff. F on the avatar.",
      iconUrl: "https://assets.grudge-studio.com/game-assets/icons/abilities/ability_bear_form.png"
    },
    classItem: {
      id: "claw-form",
      label: "Claw form",
      weaponType: "CLAW",
      hotkey: "R",
      hint: "Animal forms crafted onto the claw. Grove mace is the unique weapon.",
      skills: [
        {
          id: "bear_form",
          name: "Bear Form",
          description: "Worge Nature Grimoire form (bear) crafted onto the claw.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/abilities/ability_bear_form.png"
        },
        {
          id: "raptor_form",
          name: "Raptor Form",
          description: "Worge Nature Grimoire form (raptor) crafted onto the claw.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/abilities/ability_raptor_form.png"
        },
        {
          id: "bird_form",
          name: "Bird Form",
          description: "Worge Nature Grimoire form (bird) crafted onto the claw.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/abilities/ability_bird_form.png"
        },
        {
          id: "wolf_form",
          name: "Wolf Form",
          description: "Worge Nature Grimoire form (wolf) crafted onto the claw.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/abilities/ability_wolf_form.png"
        },
        {
          id: "cheetah_form",
          name: "Cheetah Form",
          description: "Worge Nature Grimoire form (cheetah) crafted onto the claw.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/abilities/ability_cheetah_form.png"
        },
        {
          id: "spider_form",
          name: "Spider Form",
          description: "Worge Nature Grimoire form (spider) crafted onto the claw.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/abilities/ability_spider_form.png"
        }
      ]
    },
    uniqueWeapon: {
      id: "mace",
      label: "Mace",
      weaponType: "MACE",
      hotkey: "1–5",
      hint: "Worge and Verduror craft the grove mace at the alchemy bowl.",
      skills: [
        {
          id: "mace_holy_strike",
          name: "Holy Strike",
          description: "Mace hit infused with holy energy.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/bloodmage/bloodmage_01.png"
        },
        {
          id: "mace_sanctify",
          name: "Sanctify",
          description: "Bless ground, heal allies in zone.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/bloodmage/bloodmage_03.png"
        },
        {
          id: "mace_smite",
          name: "Smite",
          description: "Call down a holy bolt on the target.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/bloodmage/bloodmage_06.png"
        },
        {
          id: "mace_divine_wrath",
          name: "Divine Wrath",
          description: "Massive holy explosion.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/bloodmage/bloodmage_08.png"
        }
      ]
    },
    startingKit: [
      {
        id: "t0-hammer1h",
        name: "Training Hammer",
        weaponType: "HAMMER",
        slot: "main_hand",
        iconUrl: "https://assets.grudge-studio.com/game-assets/icons/pack/weapons/Hammer_01.png",
        tier: 0,
        stats: {
          damage: 22,
          speed: 115,
          combo: 0,
          crit: 0,
          block: 3,
          defense: 7
        },
        description: "Starter"
      }
    ]
  },
  priest: {
    level0: {
      id: "p_l0_dawnvow",
      name: "Dawn Vow",
      effect: "+6 Wisdom",
      slot: "F",
      kind: "passive",
      description: "Canticle starter. Faith on the avatar (F).",
      iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/bloodmage/bloodmage_01.png"
    },
    classItem: {
      id: "tome",
      label: "Tome",
      weaponType: "TOME",
      hotkey: "R",
      hint: "Off-hand relic surge. Wand is the ley unique weapon.",
      skills: [
        {
          id: "tome_divine_wave_sacred_shield_smite_radiant_surge_dawn_page",
          name: "Dawn Page",
          description: "Divine Wave, Sacred Shield, Smite, Radiant Surge. Dash grace.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/bloodmage/bloodmage_20.png"
        },
        {
          id: "tome_divine_wave_sacred_shield_smite_grace_fury_wrath_page",
          name: "Wrath Page",
          description: "Divine Wave, Sacred Shield, Smite, Grace Fury. Frenzy cast speed.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/bloodmage/bloodmage_21.png"
        },
        {
          id: "tome_thorn_burst_healing_bloom_natures_shield_ancient_surge_verdant_page",
          name: "Verdant Page",
          description: "Thorn Burst, Healing Bloom, Nature's Shield, Ancient Surge. Dash growth.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/firemage/firemage_22.png"
        },
        {
          id: "tome_energy_wave_time_stasis_mana_shield_ethereal_surge_void_page",
          name: "Void Page",
          description: "Energy Wave, Time Stasis, Mana Shield, Ethereal Surge. Dash mark.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/firemage/firemage_24.png"
        }
      ]
    },
    uniqueWeapon: {
      id: "wand",
      label: "Wand",
      weaponType: "WAND",
      hotkey: "1–5",
      hint: "Mage and Priest bind the wand. Tome stays the class item on R.",
      skills: [
        {
          id: "wand_missile",
          name: "Magic Missile",
          description: "3 homing arcane bolts.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/abilities/ability_arcane_focus.png"
        },
        {
          id: "wand_blink",
          name: "Blink",
          description: "Instant teleport to the target location.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/firemage/firemage_03.png"
        },
        {
          id: "wand_chain",
          name: "Chain Lightning",
          description: "Lightning bouncing between enemies.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/firemage/firemage_06.png"
        },
        {
          id: "wand_meteor_shower",
          name: "Meteor Shower",
          description: "Rain meteors on a large area.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/firemage/firemage_10.png"
        }
      ]
    },
    startingKit: [
      {
        id: "t0_staff",
        name: "Gnarled Staff",
        weaponType: "STAFF",
        slot: "main_hand",
        iconUrl: "https://assets.grudge-studio.com/game-assets/icons/pack/weapons/staff_1.png",
        tier: 0,
        stats: {
          damage: 12,
          speed: 80,
          crit: 1,
          block: 2,
          defense: 3
        },
        description: "Starter staff — race kit staff_A. Use T1 race-element staffs for spell tests."
      },
      {
        id: "t0-offhand-tome",
        name: "Novice Tome",
        weaponType: "TOME",
        slot: "off_hand",
        iconUrl: "https://assets.grudge-studio.com/game-assets/icons/pack/weapons/Book_1.png",
        tier: 0,
        stats: {
          damage: 0,
          speed: 0,
          combo: 30,
          crit: 0,
          block: 2,
          defense: 4
        },
        description: "Starter"
      }
    ]
  },
  raider: {
    level0: {
      id: "rd_l0_bloodbound",
      name: "Bloodbound",
      effect: "+4 Strength",
      slot: "F",
      kind: "passive",
      description: "Cleaver-line starter. Fury on the avatar (F).",
      iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/barbarian/barbarian_01.png"
    },
    classItem: {
      id: "hands",
      label: "Hands",
      weaponType: "CLAW",
      hotkey: "R",
      hint: "Fist arts on R. Same unique weapon the steel pair crafts at the anvil.",
      skills: [
        {
          id: "claw_rending_slash",
          name: "Rending Slash",
          description: "Slashing strike. Hands primary.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills_rpg/skill_feral_instinct.png"
        },
        {
          id: "claw_blood_frenzy",
          name: "Blood Frenzy",
          description: "Attacks stack bleed on the target.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/barbarian/barbarian_22.png"
        },
        {
          id: "claw_instinct",
          name: "Instinct",
          description: "Slight health and a larger stamina buff / self-heal.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/abilities/ability_feral_instinct.png"
        },
        {
          id: "claw_beast_stomp",
          name: "Beast Stomp",
          description: "AoE stomp — damage and slow.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/abilities/ability_avatar_form.png"
        }
      ]
    },
    uniqueWeapon: {
      id: "hands",
      label: "Hands",
      weaponType: "CLAW",
      hotkey: "1–5",
      hint: "Steel pair crafts Hands at the anvil — claw combat, not Worge forms.",
      skills: [
        {
          id: "claw_rending_slash",
          name: "Rending Slash",
          description: "Slashing strike. Hands primary.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills_rpg/skill_feral_instinct.png"
        },
        {
          id: "claw_blood_frenzy",
          name: "Blood Frenzy",
          description: "Attacks stack bleed on the target.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/barbarian/barbarian_22.png"
        },
        {
          id: "claw_instinct",
          name: "Instinct",
          description: "Slight health and a larger stamina buff / self-heal.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/abilities/ability_feral_instinct.png"
        },
        {
          id: "claw_beast_stomp",
          name: "Beast Stomp",
          description: "AoE stomp — damage and slow.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/abilities/ability_avatar_form.png"
        }
      ]
    },
    startingKit: [
      {
        id: "t0-greataxe",
        name: "Training Greataxe",
        weaponType: "GREATAXE",
        slot: "main_hand",
        iconUrl: "https://assets.grudge-studio.com/game-assets/icons/pack/weapons/Axe_20.png",
        tier: 0,
        stats: {
          damage: 30,
          speed: 135,
          combo: 0,
          crit: 1,
          block: 3,
          defense: 11
        },
        description: "Starter"
      }
    ]
  },
  thief: {
    level0: {
      id: "t_l0_nightlog",
      name: "Night Log",
      effect: "+3 Agility",
      slot: "F",
      kind: "passive",
      description: "Knife-line starter. Edge on the avatar (F).",
      iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/thief/thief_01.png"
    },
    classItem: {
      id: "scythe",
      label: "Scythe",
      weaponType: "SCYTHE",
      hotkey: "R",
      hint: "Combat scythe arts on R. Harvest R still picks the flower tool.",
      skills: [
        {
          id: "scythe_reap",
          name: "Reaping Slash",
          description: "Wide sweeping arc, builds Soul stacks.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/spells/slice-spirit-1.png"
        },
        {
          id: "scythe_shadow_step",
          name: "Shadow Step",
          description: "Teleport behind the target.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/necromancer/necromancer_02.png"
        },
        {
          id: "scythe_spiral",
          name: "Death Spiral",
          description: "Spinning scythe AoE channel.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/necromancer/necromancer_04.png"
        },
        {
          id: "scythe_grim_reaper",
          name: "Grim Reaper",
          description: "Transform into Death, AoE execute.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/necromancer/necromancer_07.png"
        }
      ]
    },
    uniqueWeapon: {
      id: "scythe",
      label: "Scythe",
      weaponType: "SCYTHE",
      hotkey: "1–5",
      hint: "Ranger and Thief craft the combat scythe at the engineer bench.",
      skills: [
        {
          id: "scythe_reap",
          name: "Reaping Slash",
          description: "Wide sweeping arc, builds Soul stacks.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/spells/slice-spirit-1.png"
        },
        {
          id: "scythe_shadow_step",
          name: "Shadow Step",
          description: "Teleport behind the target.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/necromancer/necromancer_02.png"
        },
        {
          id: "scythe_spiral",
          name: "Death Spiral",
          description: "Spinning scythe AoE channel.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/necromancer/necromancer_04.png"
        },
        {
          id: "scythe_grim_reaper",
          name: "Grim Reaper",
          description: "Transform into Death, AoE execute.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/necromancer/necromancer_07.png"
        }
      ]
    },
    startingKit: [
      {
        id: "t0-dagger",
        name: "Training Dagger",
        weaponType: "DAGGER",
        slot: "main_hand",
        iconUrl: "https://assets.grudge-studio.com/game-assets/icons/pack/weapons/Dagger_01.png",
        tier: 0,
        stats: {
          damage: 14,
          speed: 70,
          combo: 10,
          crit: 2,
          block: 0,
          defense: 3
        },
        description: "Starter"
      }
    ]
  },
  verduror: {
    level0: {
      id: "v_l0_groveroot",
      name: "Grove Root",
      effect: "+4 Wisdom",
      slot: "F",
      kind: "passive",
      description: "Grove starter. Mist on the avatar (F).",
      iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/necromancer/necromancer_01.png"
    },
    classItem: {
      id: "mace",
      label: "Mace",
      weaponType: "MACE",
      hotkey: "R",
      hint: "Grove mace arts on R. Same unique weapon the grove pair crafts at alchemy.",
      skills: [
        {
          id: "mace_holy_strike",
          name: "Holy Strike",
          description: "Mace hit infused with holy energy.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/bloodmage/bloodmage_01.png"
        },
        {
          id: "mace_sanctify",
          name: "Sanctify",
          description: "Bless ground, heal allies in zone.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/bloodmage/bloodmage_03.png"
        },
        {
          id: "mace_smite",
          name: "Smite",
          description: "Call down a holy bolt on the target.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/bloodmage/bloodmage_06.png"
        },
        {
          id: "mace_divine_wrath",
          name: "Divine Wrath",
          description: "Massive holy explosion.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/bloodmage/bloodmage_08.png"
        }
      ]
    },
    uniqueWeapon: {
      id: "mace",
      label: "Mace",
      weaponType: "MACE",
      hotkey: "1–5",
      hint: "Worge and Verduror craft the grove mace at the alchemy bowl.",
      skills: [
        {
          id: "mace_holy_strike",
          name: "Holy Strike",
          description: "Mace hit infused with holy energy.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/bloodmage/bloodmage_01.png"
        },
        {
          id: "mace_sanctify",
          name: "Sanctify",
          description: "Bless ground, heal allies in zone.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/bloodmage/bloodmage_03.png"
        },
        {
          id: "mace_smite",
          name: "Smite",
          description: "Call down a holy bolt on the target.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/bloodmage/bloodmage_06.png"
        },
        {
          id: "mace_divine_wrath",
          name: "Divine Wrath",
          description: "Massive holy explosion.",
          iconUrl: "https://assets.grudge-studio.com/game-assets/icons/skills/class/bloodmage/bloodmage_08.png"
        }
      ]
    },
    startingKit: [
      {
        id: "t0-hammer1h",
        name: "Training Hammer",
        weaponType: "HAMMER",
        slot: "main_hand",
        iconUrl: "https://assets.grudge-studio.com/game-assets/icons/pack/weapons/Hammer_01.png",
        tier: 0,
        stats: {
          damage: 22,
          speed: 115,
          combo: 0,
          crit: 0,
          block: 3,
          defense: 7
        },
        description: "Starter"
      }
    ]
  },
};

export const RAW_CLASSES: RawClass[] = [
  {
    id: "mage",
    name: "Mage",
    role: "Primary Healer · Magic DPS · Utility",
    color: "#8b5cf6",
    presetId: "mage",
    description: "Ley unique: Wand on 1–5. Tome class item on R. L0 Leyline on F. T0 apprentice wand + novice tome.",
    tiers: [
      {
        lvl: 0,
        label: "Leyline",
        hint: "Automatic · F on avatar",
        auto: true,
        skills: [
          {
            n: "Leyline",
            i: "✶",
            d: "Staff starter. Open a leyline for mana. F on the avatar.",
            stats: {
              Slot: "F",
              Passive: "Yes",
              Mana: 6
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skills/class/firemage/firemage_01.png",
            canonicalId: "m_l0_leyline"
          }
        ]
      },
      {
        lvl: 1,
        label: "Arcane Basics",
        hint: "Pick 1 of 3",
        auto: false,
        picks: 1,
        skills: [
          {
            n: "Mana Flow",
            i: "✶",
            d: "Faster mana regeneration",
            stats: {
              Effect: "+20% Mana Regen",
              ManaRegen: 0.5,
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Mageskill_01_nobg.png",
            canonicalId: "m_mana_flow"
          },
          {
            n: "Arcane Focus",
            i: "✶",
            d: "Increased spell damage",
            stats: {
              Effect: "+10% Spell Damage",
              Damage: 3,
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Mageskill_02_nobg.png",
            canonicalId: "m_arcane_focus"
          },
          {
            n: "Enfeeble",
            i: "✶",
            d: "Spells sap enemy strength",
            stats: {
              Effect: "-8% Enemy Attack on Hit",
              Defense: 2,
              Passive: "Yes",
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Mageskill_03_nobg.png",
            canonicalId: "m_enfeeble"
          }
        ]
      },
      {
        lvl: 5,
        label: "Elemental Arts",
        hint: "Pick 1 of 4",
        auto: false,
        picks: 1,
        skills: [
          {
            n: "Fire Mastery",
            i: "✶",
            d: "Fire spell bonus",
            stats: {
              Effect: "+25% Fire Damage",
              Damage: 5,
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Mageskill_04_nobg.png",
            canonicalId: "m_fire_mastery"
          },
          {
            n: "Ice Mastery",
            i: "✶",
            d: "Ice spell bonus",
            stats: {
              Effect: "+15% Slow Effect",
              Defense: 4,
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Mageskill_05_nobg.png",
            canonicalId: "m_ice_mastery"
          },
          {
            n: "Flame Brand",
            i: "✶",
            d: "Ignite the target in searing flames",
            stats: {
              Effect: "Burn DOT",
              Damage: 3,
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Mageskill_06_nobg.png",
            canonicalId: "m_flame_brand"
          },
          {
            n: "Blessing",
            i: "✶",
            d: "Divine light heals over time",
            stats: {
              Effect: "Heal Over Time",
              Health: 10,
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Priestskill_01_nobg.png",
            canonicalId: "m_blessing"
          }
        ]
      },
      {
        lvl: 10,
        label: "Divine Power",
        hint: "Pick 1 of 5",
        auto: false,
        picks: 1,
        skills: [
          {
            n: "Meteor Strike",
            i: "✶",
            d: "Call down a meteor",
            stats: {
              Effect: "Massive AoE",
              Damage: 12,
              Ranks: 1
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Mageskill_07_nobg.png",
            canonicalId: "m_meteor"
          },
          {
            n: "Divine Shield",
            i: "✶",
            d: "Holy protection",
            stats: {
              Effect: "Absorb Damage",
              Defense: 6,
              Resistance: 3,
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Priestskill_02_nobg.png",
            canonicalId: "m_divine_shield"
          },
          {
            n: "Chain Lightning",
            i: "✶",
            d: "Lightning bounces between foes",
            stats: {
              Effect: "Hit 5 Targets",
              Damage: 6,
              CriticalChance: 3,
              Ranks: 2
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Mageskill_08_nobg.png",
            canonicalId: "m_chain_lightning"
          },
          {
            n: "Slumber",
            i: "✶",
            d: "Put the target into a magical sleep",
            stats: {
              Effect: "Sleep 2 Turns",
              Mana: 15,
              Ranks: 2
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Mageskill_09_nobg.png",
            canonicalId: "m_sleep"
          },
          {
            n: "Mind Break",
            i: "✶",
            d: "Shatter mental defenses, lowering magic resistance",
            stats: {
              Effect: "-20% Enemy Defense",
              Damage: 4,
              Ranks: 2
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Mageskill_10_nobg.png",
            canonicalId: "m_mind_break"
          }
        ]
      },
      {
        lvl: 15,
        label: "Grand Magus",
        hint: "Pick 1 of 4",
        auto: false,
        picks: 1,
        skills: [
          {
            n: "Spell Echo",
            i: "✶",
            d: "Chance to double cast",
            stats: {
              Effect: "20% Echo Chance",
              Damage: 8,
              Mana: 20,
              Ranks: 2
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Mageskill_11_nobg.png",
            canonicalId: "m_spell_echo"
          },
          {
            n: "Holy Nova",
            i: "✶",
            d: "AoE heal and damage",
            stats: {
              Effect: "Burst Heal + Damage",
              Health: 30,
              Damage: 5,
              Ranks: 2
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Priestskill_03_nobg.png",
            canonicalId: "m_holy_nova"
          },
          {
            n: "Bewilderment",
            i: "✶",
            d: "Confuse the target, making them attack randomly",
            stats: {
              Effect: "Confuse 2 Turns",
              Mana: 15,
              Ranks: 2
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Mageskill_12_nobg.png",
            canonicalId: "m_confuse"
          },
          {
            n: "Purify",
            i: "✶",
            d: "Cleanse all debuffs and heal",
            stats: {
              Effect: "Remove Debuffs",
              Health: 20,
              Ranks: 1
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Priestskill_04_nobg.png",
            canonicalId: "m_purify"
          }
        ]
      },
      {
        lvl: 20,
        label: "Legendary",
        hint: "Pick 1 of 2",
        auto: false,
        picks: 1,
        skills: [
          {
            n: "Arcane Cataclysm",
            i: "✶",
            d: "Devastating magic storm",
            stats: {
              Effect: "Ultimate: Pure Magic",
              Damage: 20,
              Mana: 50,
              CriticalChance: 10,
              Ranks: 1
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Mageskill_13_nobg.png",
            canonicalId: "m_arcane_cataclysm"
          },
          {
            n: "Spellweave",
            i: "✶",
            d: "Spells have a chance to apply a random debuff (burn, sleep, confuse, lower defense)",
            stats: {
              Effect: "Random Debuff Proc",
              Damage: 10,
              Mana: 25,
              Passive: "Yes",
              Ranks: 1
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Mageskill_14_nobg.png",
            canonicalId: "m_spellweave"
          }
        ]
      }
    ]
  },
  {
    id: "warrior",
    name: "Warrior",
    role: "Tank · DPS · Paladin",
    color: "#ef4444",
    presetId: "warrior",
    description: "Steel unique: Hands on 1–5. Shield class item on R. L0 Warbound on F. T0 sword + training shield.",
    tiers: [
      {
        lvl: 0,
        label: "Warbound",
        hint: "Automatic · F on avatar",
        auto: true,
        skills: [
          {
            n: "Warbound",
            i: "⚔",
            d: "Knight-line starter. Plate discipline and threat. F on the avatar.",
            stats: {
              Slot: "F",
              Passive: "Yes",
              Defense: 4
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skills/class/paladin/paladin_01.png",
            canonicalId: "w_l0_warbound"
          }
        ]
      },
      {
        lvl: 1,
        label: "Combat Basics",
        hint: "Pick 1 of 3",
        auto: false,
        picks: 1,
        skills: [
          {
            n: "Taunt",
            i: "⚔",
            d: "Force enemies to target you",
            stats: {
              Effect: "+15% Threat",
              Defense: 5,
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Warriorskill_01_nobg.png",
            canonicalId: "w_taunt"
          },
          {
            n: "Quick Strike",
            i: "⚔",
            d: "Fast attack with speed bonus",
            stats: {
              Effect: "+15% Attack Speed",
              AttackSpeed: 5,
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Warriorskill_02_nobg.png",
            canonicalId: "w_quick_strike"
          },
          {
            n: "Rending Strikes",
            i: "⚔",
            d: "Attacks have a chance to cause bleeding",
            stats: {
              Effect: "+10% Bleed Proc",
              ProcChance: 3,
              Passive: "Yes",
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Warriorskill_03_nobg.png",
            canonicalId: "w_rending_strikes"
          }
        ]
      },
      {
        lvl: 5,
        label: "Specialization",
        hint: "Pick 1 of 3",
        auto: false,
        picks: 1,
        skills: [
          {
            n: "Damage Surge",
            i: "⚔",
            d: "Temporary damage boost",
            stats: {
              Effect: "+25% Damage for 3 turns",
              Damage: 3,
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Warriorskill_04_nobg.png",
            canonicalId: "w_damage_surge"
          },
          {
            n: "Guardian's Aura",
            i: "⚔",
            d: "Defense buff",
            stats: {
              Effect: "+15% Party Defense",
              Defense: 8,
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skills/class/barbarian/barbarian_05.png",
            canonicalId: "w_guardian_aura"
          },
          {
            n: "Demoralizing Shout",
            i: "⚔",
            d: "A fearsome shout that weakens enemy attacks",
            stats: {
              Effect: "-20% Enemy Attack",
              Defense: 3,
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Warriorskill_06_nobg.png",
            canonicalId: "w_demoralizing_shout"
          }
        ]
      },
      {
        lvl: 10,
        label: "Advanced",
        hint: "Pick 1 of 5",
        auto: false,
        picks: 1,
        skills: [
          {
            n: "Dual Wield",
            i: "⚔",
            d: "Attack speed and multi-hit",
            stats: {
              Effect: "+30% Attack Speed",
              AttackSpeed: 15,
              Ranks: 1
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Warriorskill_07_nobg.png",
            canonicalId: "w_dual_wield"
          },
          {
            n: "Shield Specialist",
            i: "⚔",
            d: "Block chance and defense",
            stats: {
              Effect: "+20% Block Chance",
              Block: 7,
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Warriorskill_08_nobg.png",
            canonicalId: "w_shield_spec"
          },
          {
            n: "Life Drain",
            i: "⚔",
            d: "Damage that heals you",
            stats: {
              Effect: "Heal 10% of Damage",
              DrainHealth: 5,
              Ranks: 2
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Warriorskill_09_nobg.png",
            canonicalId: "w_life_drain"
          },
          {
            n: "Concussive Blow",
            i: "⚔",
            d: "A stunning strike that dazes the target",
            stats: {
              Effect: "Stun 1 Turn",
              Damage: 4,
              Ranks: 2
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Warriorskill_10_nobg.png",
            canonicalId: "w_concussive_blow"
          },
          {
            n: "Sunder Armor",
            i: "⚔",
            d: "Shatter enemy defenses",
            stats: {
              Effect: "-25% Enemy Defense",
              Damage: 3,
              Ranks: 2
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Warriorskill_11_nobg.png",
            canonicalId: "w_sunder_armor"
          }
        ]
      },
      {
        lvl: 15,
        label: "Master",
        hint: "Pick 1 of 4",
        auto: false,
        picks: 1,
        skills: [
          {
            n: "Execute",
            i: "⚔",
            d: "Bonus damage vs low health",
            stats: {
              Effect: "+50% Damage below 30% HP",
              Damage: 10,
              Ranks: 1
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Warriorskill_12_nobg.png",
            canonicalId: "w_execute"
          },
          {
            n: "Double Strike",
            i: "⚔",
            d: "Two consecutive attacks",
            stats: {
              Effect: "Double Hit Combo",
              CriticalChance: 5,
              Ranks: 2
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Warriorskill_13_nobg.png",
            canonicalId: "w_double_strike"
          },
          {
            n: "Ignite Weapon",
            i: "⚔",
            d: "Enflame your weapon, burning enemies on hit",
            stats: {
              Effect: "Burn on Hit",
              Damage: 5,
              Passive: "Yes",
              Ranks: 2
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Warriorskill_14_nobg.png",
            canonicalId: "w_ignite_weapon"
          },
          {
            n: "Bloodlust",
            i: "⚔",
            d: "Each bleed on target increases your damage",
            stats: {
              Effect: "+8% Damage per Bleed",
              Damage: 4,
              AttackSpeed: 5,
              Passive: "Yes",
              Ranks: 2
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Warriorskill_15_nobg.png",
            canonicalId: "w_bloodlust"
          }
        ]
      },
      {
        lvl: 20,
        label: "Legendary",
        hint: "Pick 1 of 2",
        auto: false,
        picks: 1,
        skills: [
          {
            n: "Avatar Form",
            i: "⚔",
            d: "All stats boost",
            stats: {
              Effect: "Ultimate Transformation",
              Damage: 15,
              Defense: 15,
              Health: 50,
              Ranks: 1
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Warriorskill_16_nobg.png",
            canonicalId: "w_avatar"
          },
          {
            n: "Relentless",
            i: "⚔",
            d: "Killing blows restore stamina and reset cooldowns",
            stats: {
              Effect: "Kill Reset",
              StaminaRegen: 10,
              AttackSpeed: 8,
              Passive: "Yes",
              Ranks: 1
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Warriorskill_17_nobg.png",
            canonicalId: "w_relentless"
          }
        ]
      }
    ]
  },
  {
    id: "ranger",
    name: "Ranger",
    role: "Primary DPS · Utility · Off-Tank",
    color: "#22c55e",
    presetId: "ranger",
    description: "Trail unique: combat Scythe on R / 1–5. L0 Trail Log on F. T0 short bow.",
    tiers: [
      {
        lvl: 0,
        label: "Trail Log",
        hint: "Automatic · F on avatar",
        auto: true,
        skills: [
          {
            n: "Trail Log",
            i: "➤",
            d: "Bow starter. Mark the trail. F on the avatar.",
            stats: {
              Slot: "F",
              Passive: "Yes",
              Dexterity: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skills/class/hunter/hunter_01.png",
            canonicalId: "r_l0_log"
          }
        ]
      },
      {
        lvl: 1,
        label: "Marksmanship",
        hint: "Pick 1 of 3",
        auto: false,
        picks: 1,
        skills: [
          {
            n: "Precision",
            i: "➤",
            d: "Better accuracy",
            stats: {
              Effect: "+15% Accuracy",
              Accuracy: 5,
              CriticalChance: 2,
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Archerskill_01_nobg.png",
            canonicalId: "r_precision"
          },
          {
            n: "Swift Draw",
            i: "➤",
            d: "Faster arrow nocking",
            stats: {
              Effect: "+10% Attack Speed",
              AttackSpeed: 4,
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Archerskill_02_nobg.png",
            canonicalId: "r_swift_draw"
          },
          {
            n: "Crippling Shot",
            i: "➤",
            d: "Arrows weaken enemy defenses",
            stats: {
              Effect: "-8% Enemy Defense on Hit",
              Damage: 2,
              Passive: "Yes",
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Archerskill_03_nobg.png",
            canonicalId: "r_crippling_shot"
          }
        ]
      },
      {
        lvl: 5,
        label: "Hunter",
        hint: "Pick 1 of 4",
        auto: false,
        picks: 1,
        skills: [
          {
            n: "Headshot",
            i: "➤",
            d: "Critical damage bonus",
            stats: {
              Effect: "+50% Crit Damage",
              CriticalDamage: 15,
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Archerskill_04_nobg.png",
            canonicalId: "r_headshot"
          },
          {
            n: "Nature's Grace",
            i: "➤",
            d: "Dodge chance up",
            stats: {
              Effect: "+15% Evasion",
              Evasion: 5,
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skills/class/hunter/hunter_05.png",
            canonicalId: "r_evasion"
          },
          {
            n: "Venom Arrow",
            i: "➤",
            d: "Tip arrows with deadly poison",
            stats: {
              Effect: "Poison DOT",
              Damage: 3,
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Archerskill_05_nobg.png",
            canonicalId: "r_venom_arrow"
          },
          {
            n: "Hunter's Mark",
            i: "➤",
            d: "Mark the target, lowering its defense",
            stats: {
              Effect: "-15% Enemy Defense",
              Damage: 2,
              CriticalChance: 2,
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skills/class/hunter/hunter_07.png",
            canonicalId: "r_hunters_mark"
          }
        ]
      },
      {
        lvl: 10,
        label: "Sharpshooter",
        hint: "Pick 1 of 4",
        auto: false,
        picks: 1,
        skills: [
          {
            n: "Piercing Shot",
            i: "➤",
            d: "Arrows pierce armor",
            stats: {
              Effect: "25% Armor Pen",
              ArmorPenetration: 10,
              Damage: 5,
              Ranks: 1
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Archerskill_07_nobg.png",
            canonicalId: "r_piercing"
          },
          {
            n: "Multishot",
            i: "➤",
            d: "Fire multiple arrows",
            stats: {
              Effect: "3 Arrow Spread",
              Damage: 4,
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Archerskill_08_nobg.png",
            canonicalId: "r_multishot"
          },
          {
            n: "Bear Trap",
            i: "➤",
            d: "Place traps that root",
            stats: {
              Effect: "1 Turn Stun",
              Defense: 5,
              Ranks: 2
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Archerskill_09_nobg.png",
            canonicalId: "r_trap"
          },
          {
            n: "Barbed Arrow",
            i: "➤",
            d: "Barbed tips cause heavy bleeding",
            stats: {
              Effect: "Bleed DOT",
              Damage: 4,
              Ranks: 2
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Archerskill_10_nobg.png",
            canonicalId: "r_bleed_arrow"
          }
        ]
      },
      {
        lvl: 15,
        label: "Elite",
        hint: "Pick 1 of 4",
        auto: false,
        picks: 1,
        skills: [
          {
            n: "Sniper",
            i: "➤",
            d: "Massive long range damage",
            stats: {
              Effect: "+100% Range Damage",
              Damage: 12,
              CriticalChance: 8,
              Ranks: 1
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Archerskill_11_nobg.png",
            canonicalId: "r_sniper"
          },
          {
            n: "Wind Walk",
            i: "➤",
            d: "Become invisible briefly",
            stats: {
              Effect: "Stealth + Speed",
              Evasion: 8,
              MovementSpeed: 5,
              Ranks: 2
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Archerskill_12_nobg.png",
            canonicalId: "r_wind_walk"
          },
          {
            n: "Sleep Dart",
            i: "➤",
            d: "A tranquilizer dart that puts the enemy to sleep",
            stats: {
              Effect: "Sleep 2 Turns",
              Damage: 3,
              Ranks: 2
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Archerskill_13_nobg.png",
            canonicalId: "r_sleep_dart"
          },
          {
            n: "Expose Weakness",
            i: "➤",
            d: "Crits reduce enemy attack power",
            stats: {
              Effect: "Crit Debuff",
              CriticalChance: 5,
              Damage: 3,
              Passive: "Yes",
              Ranks: 2
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Archerskill_14_nobg.png",
            canonicalId: "r_expose_weakness"
          }
        ]
      },
      {
        lvl: 20,
        label: "Legendary",
        hint: "Pick 1 of 2",
        auto: false,
        picks: 1,
        skills: [
          {
            n: "Arrow Storm",
            i: "➤",
            d: "Rain arrows from the sky",
            stats: {
              Effect: "Ultimate: Arrow Rain",
              Damage: 18,
              CriticalChance: 10,
              AttackSpeed: 10,
              Ranks: 1
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Archerskill_15_nobg.png",
            canonicalId: "r_arrow_storm"
          },
          {
            n: "Death Blossom",
            i: "➤",
            d: "Attacks apply all DOTs at once (poison, bleed, lower defense)",
            stats: {
              Effect: "Multi-DOT Proc",
              Damage: 12,
              CriticalChance: 8,
              Passive: "Yes",
              Ranks: 1
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Archerskill_16_nobg.png",
            canonicalId: "r_death_blossom"
          }
        ]
      }
    ]
  },
  {
    id: "worge",
    name: "Worge",
    role: "Primary Tank · Burst DPS · Utility",
    color: "#f59e0b",
    presetId: "worge",
    description: "Grove unique: Mace on 1–5. Claw-form class item on R. L0 Bear Form on F. T0 training hammer.",
    tiers: [
      {
        lvl: 0,
        label: "Bear Form",
        hint: "Automatic · F on avatar",
        auto: true,
        skills: [
          {
            n: "Bear Form",
            i: "◉",
            d: "Worge starter. 1H+tome or nature/arcane staff. F on the avatar.",
            stats: {
              Slot: "F",
              Passive: "Yes",
              Vitality: 4,
              Form: "bear",
              Health: 20
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/abilities/ability_bear_form.png",
            canonicalId: "wr_l0_bear"
          }
        ]
      },
      {
        lvl: 1,
        label: "Primal Roots",
        hint: "Pick 1 of 3",
        auto: false,
        picks: 1,
        skills: [
          {
            n: "Storm Touch",
            i: "◉",
            d: "Lightning spells hit harder",
            stats: {
              Effect: "+15% Storm Damage",
              Damage: 3,
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Druideskill_01_nobg.png",
            canonicalId: "wr_storm_touch"
          },
          {
            n: "Bark Skin",
            i: "◉",
            d: "Nature hardens your skin",
            stats: {
              Effect: "+10% Defense",
              Defense: 4,
              Health: 10,
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Druideskill_02_nobg.png",
            canonicalId: "wr_bark_skin"
          },
          {
            n: "Feral Instinct",
            i: "◉",
            d: "Chance for a bonus follow-up attack on hit",
            stats: {
              Effect: "+8% Proc Chance",
              ProcChance: 3,
              AttackSpeed: 2,
              Passive: "Yes",
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Druideskill_03_nobg.png",
            canonicalId: "wr_feral_instinct"
          }
        ]
      },
      {
        lvl: 5,
        label: "Dual Nature",
        hint: "Pick 1 of 4",
        auto: false,
        picks: 1,
        skills: [
          {
            n: "Weapon Mastery",
            i: "◉",
            d: "Mace and dagger expertise",
            stats: {
              Effect: "+20% Weapon Damage",
              Damage: 4,
              CriticalChance: 3,
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Druideskill_04_nobg.png",
            canonicalId: "wr_weapon_mastery"
          },
          {
            n: "Wild Growth",
            i: "◉",
            d: "Nature heals strengthen",
            stats: {
              Effect: "+25% Heal Power",
              Health: 15,
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Druideskill_05_nobg.png",
            canonicalId: "wr_wild_growth"
          },
          {
            n: "Lacerate",
            i: "◉",
            d: "Claw attack that causes deep bleeding",
            stats: {
              Effect: "Bleed DOT",
              Damage: 3,
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Druideskill_06_nobg.png",
            canonicalId: "wr_lacerate"
          },
          {
            n: "Soothing Rain",
            i: "◉",
            d: "Call rain that heals over time",
            stats: {
              Effect: "Heal Over Time",
              Health: 10,
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Druideskill_07_nobg.png",
            canonicalId: "wr_soothing_rain"
          }
        ]
      },
      {
        lvl: 10,
        label: "Shapeshifter",
        hint: "Pick 1 of 4",
        auto: false,
        picks: 1,
        skills: [
          {
            n: "Thunderclap",
            i: "◉",
            d: "Storm spells stun briefly",
            stats: {
              Effect: "Spell Stun Chance",
              Damage: 10,
              Ranks: 1
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Druideskill_08_nobg.png",
            canonicalId: "wr_thunderclap"
          },
          {
            n: "Iron Hide",
            i: "◉",
            d: "Bear form is tougher",
            stats: {
              Effect: "+30% Bear Defense",
              Defense: 6,
              Health: 15,
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Druideskill_09_nobg.png",
            canonicalId: "wr_iron_hide"
          },
          {
            n: "Venom Edge",
            i: "◉",
            d: "Dagger poison is deadlier",
            stats: {
              Effect: "+20% Poison Damage",
              Damage: 5,
              Ranks: 2
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Druideskill_10_nobg.png",
            canonicalId: "wr_venom_edge"
          },
          {
            n: "Entangle",
            i: "◉",
            d: "Vines root and damage the target",
            stats: {
              Effect: "Root + DOT",
              Defense: 4,
              Ranks: 2
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Druideskill_11_nobg.png",
            canonicalId: "wr_entangle"
          }
        ]
      },
      {
        lvl: 15,
        label: "Warden",
        hint: "Pick 1 of 4",
        auto: false,
        picks: 1,
        skills: [
          {
            n: "Tempest",
            i: "◉",
            d: "Storm mastery unleashed",
            stats: {
              Effect: "+40% Storm Power",
              Damage: 8,
              AttackSpeed: 10,
              Ranks: 1
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Druideskill_12_nobg.png",
            canonicalId: "wr_tempest"
          },
          {
            n: "Rejuvenate",
            i: "◉",
            d: "Nature mends all wounds",
            stats: {
              Effect: "Passive Regen",
              DrainHealth: 5,
              Health: 20,
              Ranks: 2
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Druideskill_13_nobg.png",
            canonicalId: "wr_rejuvenate"
          },
          {
            n: "Primal Roar",
            i: "◉",
            d: "A terrifying roar that confuses and weakens",
            stats: {
              Effect: "Confuse + Lower Attack",
              Defense: 5,
              Ranks: 2
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Druideskill_14_nobg.png",
            canonicalId: "wr_primal_roar"
          },
          {
            n: "Savage Rend",
            i: "◉",
            d: "Bear form attacks cause deep wounds",
            stats: {
              Effect: "Bear Bleed Proc",
              Damage: 6,
              Passive: "Yes",
              Ranks: 2
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Druideskill_15_nobg.png",
            canonicalId: "wr_savage_bleed"
          }
        ]
      },
      {
        lvl: 20,
        label: "Legendary",
        hint: "Pick 1 of 2",
        auto: false,
        picks: 1,
        skills: [
          {
            n: "Nature's Wrath",
            i: "◉",
            d: "Command storm and wild as one",
            stats: {
              Effect: "Ultimate: Primal Storm",
              Damage: 15,
              AttackSpeed: 15,
              Health: 40,
              Ranks: 1
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skills/class/necromancer/necromancer_16.png",
            canonicalId: "wr_natures_wrath"
          },
          {
            n: "Alpha Predator",
            i: "◉",
            d: "Each kill in bear form extends duration and heals",
            stats: {
              Effect: "Kill Sustain",
              Damage: 10,
              Health: 30,
              DrainHealth: 8,
              Passive: "Yes",
              Ranks: 1
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Druideskill_16_nobg.png",
            canonicalId: "wr_alpha_predator"
          }
        ]
      }
    ]
  },
  {
    id: "priest",
    name: "Priest",
    role: "Healer · Absorb · Shadow",
    color: "#fde68a",
    presetId: "mage",
    description: "Ley unique: Wand on 1–5. Tome class item on R. L0 Dawn Vow on F. T0 gnarled staff + novice tome.",
    tiers: [
      {
        lvl: 0,
        label: "Dawn Vow",
        hint: "Automatic · F on avatar",
        auto: true,
        skills: [
          {
            n: "Dawn Vow",
            i: "✚",
            d: "Canticle starter. Faith on the avatar (F).",
            stats: {
              Slot: "F",
              Passive: "Yes",
              Wisdom: 6
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skills/class/bloodmage/bloodmage_01.png",
            canonicalId: "p_l0_dawnvow"
          }
        ]
      },
      {
        lvl: 1,
        label: "Rites",
        hint: "Pick 1 of 3",
        auto: false,
        picks: 1,
        skills: [
          {
            n: "Atonement",
            i: "✚",
            d: "Damage you deal heals the bonded ally",
            stats: {
              Effect: "40% of damage as heal",
              Passive: "Yes",
              Ranks: 1
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Paladinskill_01_nobg.png",
            canonicalId: "p_atonement"
          },
          {
            n: "Smite",
            i: "✚",
            d: "Holy bolt. Feeds Atonement",
            stats: {
              Effect: "Holy damage",
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Paladinskill_02_nobg.png",
            canonicalId: "p_smite"
          },
          {
            n: "Flash Mend",
            i: "✚",
            d: "Instant emergency heal",
            stats: {
              Effect: "28% HP",
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Paladinskill_03_nobg.png",
            canonicalId: "p_flash_mend"
          }
        ]
      },
      {
        lvl: 5,
        label: "Wards",
        hint: "Pick 1 of 2",
        auto: false,
        picks: 1,
        skills: [
          {
            n: "Word Shield",
            i: "✚",
            d: "Absorb shield. Atonement ticks through it",
            stats: {
              Effect: "22% absorb 8s",
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Paladinskill_23_nobg.png",
            canonicalId: "p_pw_shield"
          },
          {
            n: "Purify",
            i: "✚",
            d: "Dispel 2 magic, poison, or curse",
            stats: {
              Effect: "2 dispels",
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Paladinskill_05_nobg.png",
            canonicalId: "p_purify"
          }
        ]
      },
      {
        lvl: 10,
        label: "Discipline",
        hint: "Pick 1 of 3",
        auto: false,
        picks: 1,
        skills: [
          {
            n: "Pain Reflect",
            i: "✚",
            d: "Ally takes less. Damage returns as heal and thorns",
            stats: {
              Effect: "30% taken down, 40% reflect",
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Paladinskill_08_nobg.png",
            canonicalId: "p_pain_reflect"
          },
          {
            n: "Mass Dispel",
            i: "✚",
            d: "AoE purge allies and enemies",
            stats: {
              Effect: "Strip 1 magic each",
              Ranks: 2
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Paladinskill_09_nobg.png",
            canonicalId: "p_mass_dispel"
          },
          {
            n: "Barrier Dome",
            i: "✚",
            d: "Party bubble before a slam",
            stats: {
              Effect: "35% absorb 8s",
              Ranks: 2
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Paladinskill_10_nobg.png",
            canonicalId: "p_barrier"
          }
        ]
      },
      {
        lvl: 15,
        label: "Mastery",
        hint: "Pick 1 of 2",
        auto: false,
        picks: 1,
        skills: [
          {
            n: "Evangelism",
            i: "✚",
            d: "Extend Atonement. Healing from damage up",
            stats: {
              Effect: "+25% heal 8s",
              Ranks: 2
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Paladinskill_12_nobg.png",
            canonicalId: "p_evangelism"
          },
          {
            n: "Spirit Shell",
            i: "✚",
            d: "Heals become absorbs",
            stats: {
              Effect: "10s",
              Ranks: 2
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Paladinskill_13_nobg.png",
            canonicalId: "p_spirit_shell"
          }
        ]
      },
      {
        lvl: 20,
        label: "Legendary Faith",
        hint: "Pick 1 of 2",
        auto: false,
        picks: 1,
        skills: [
          {
            n: "Rapture",
            i: "✚",
            d: "Shields bloom. Party immune 3s",
            stats: {
              Effect: "Ultimate",
              Ranks: 1
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Paladinskill_16_nobg.png",
            canonicalId: "p_rapture"
          },
          {
            n: "Penance",
            i: "✚",
            d: "3 holy ticks damage or heal, each feeding Atonement",
            stats: {
              Effect: "Channel 3 ticks",
              Ranks: 1
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Paladinskill_17_nobg.png",
            canonicalId: "p_penance"
          }
        ]
      }
    ]
  },
  {
    id: "raider",
    name: "Raider",
    role: "Melee DPS · Execute",
    color: "#f97316",
    presetId: "warrior",
    description: "Steel unique: Hands on R / 1–5. L0 Bloodbound on F. T0 training greataxe.",
    tiers: [
      {
        lvl: 0,
        label: "Bloodbound",
        hint: "Automatic · F on avatar",
        auto: true,
        skills: [
          {
            n: "Bloodbound",
            i: "⚒",
            d: "Cleaver-line starter. Fury on the avatar (F).",
            stats: {
              Slot: "F",
              Passive: "Yes",
              Strength: 4
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skills/class/barbarian/barbarian_01.png",
            canonicalId: "rd_l0_bloodbound"
          }
        ]
      },
      {
        lvl: 1,
        label: "Two-Hand School",
        hint: "Pick 1 of 3",
        auto: false,
        picks: 1,
        skills: [
          {
            n: "Riposte Stance",
            i: "⚒",
            d: "Every 2H swing opens a parry window",
            stats: {
              Effect: "Parry 0.35s",
              Passive: "Yes",
              Ranks: 1
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Warriorskill_01_nobg.png",
            canonicalId: "rd_riposte"
          },
          {
            n: "Overpower",
            i: "⚒",
            d: "Cannot miss after a parry",
            stats: {
              Effect: "2H follow-up",
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Warriorskill_02_nobg.png",
            canonicalId: "rd_overpower"
          },
          {
            n: "Rend",
            i: "⚒",
            d: "2H bleed DoT",
            stats: {
              Effect: "Bleed 8s",
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Warriorskill_03_nobg.png",
            canonicalId: "rd_rend"
          }
        ]
      },
      {
        lvl: 5,
        label: "Specialization",
        hint: "Pick 1 of 2",
        auto: false,
        picks: 1,
        skills: [
          {
            n: "Sweeping Strikes",
            i: "⚒",
            d: "Next 5 hits cleave",
            stats: {
              Effect: "Pack tank",
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Warriorskill_04_nobg.png",
            canonicalId: "rd_sweeping"
          },
          {
            n: "Iron Parry",
            i: "⚒",
            d: "Parry chance up. Absorb per parry",
            stats: {
              Effect: "+12% parry",
              Passive: "Yes",
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Warriorskill_05_nobg.png",
            canonicalId: "rd_iron_parry"
          }
        ]
      },
      {
        lvl: 10,
        label: "Advanced Combat",
        hint: "Pick 1 of 3",
        auto: false,
        picks: 1,
        skills: [
          {
            n: "Mortal Strike",
            i: "⚒",
            d: "Healing received cut 50%",
            stats: {
              Effect: "PvP pressure",
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Warriorskill_06_nobg.png",
            canonicalId: "rd_mortal"
          },
          {
            n: "Die by the Sword",
            i: "⚒",
            d: "Parry and dodge doubled 8s",
            stats: {
              Effect: "Last stand window",
              Ranks: 2
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Warriorskill_07_nobg.png",
            canonicalId: "rd_die_by_sword"
          },
          {
            n: "Charge",
            i: "⚒",
            d: "Gap close. Opens Riposte",
            stats: {
              Effect: "12y root 1s",
              Ranks: 2
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Warriorskill_08_nobg.png",
            canonicalId: "rd_charge"
          }
        ]
      },
      {
        lvl: 15,
        label: "Master Raider",
        hint: "Pick 1 of 2",
        auto: false,
        picks: 1,
        skills: [
          {
            n: "Colossus Smash",
            i: "⚒",
            d: "Armor break 8s",
            stats: {
              Effect: "-30% armor",
              Ranks: 2
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Warriorskill_09_nobg.png",
            canonicalId: "rd_colossus"
          },
          {
            n: "Bladestorm",
            i: "⚒",
            d: "Spin 4s. Parry still works",
            stats: {
              Effect: "4m AoE",
              Ranks: 2
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Warriorskill_10_nobg.png",
            canonicalId: "rd_bladestorm"
          }
        ]
      },
      {
        lvl: 20,
        label: "Legendary Raider",
        hint: "Pick 1 of 2",
        auto: false,
        picks: 1,
        skills: [
          {
            n: "Recklessness",
            i: "⚒",
            d: "All 2H hits crit. Parry stays open",
            stats: {
              Effect: "12s",
              Ranks: 1
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Warriorskill_11_nobg.png",
            canonicalId: "rd_recklessness"
          },
          {
            n: "Last Stand",
            i: "⚒",
            d: "+30% HP. Parry refunds heal",
            stats: {
              Effect: "2H tank ult",
              Ranks: 1
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Warriorskill_12_nobg.png",
            canonicalId: "rd_last_stand"
          }
        ]
      }
    ]
  },
  {
    id: "thief",
    name: "Thief",
    role: "Melee · Pistol · Stealth",
    color: "#64748b",
    presetId: "ranger",
    description: "Trail unique: combat Scythe on R / 1–5. L0 Night Log on F. T0 training dagger.",
    tiers: [
      {
        lvl: 0,
        label: "Night Log",
        hint: "Automatic · F on avatar",
        auto: true,
        skills: [
          {
            n: "Night Log",
            i: "◇",
            d: "Knife-line starter. Edge on the avatar (F).",
            stats: {
              Slot: "F",
              Passive: "Yes",
              Agility: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skills/class/thief/thief_01.png",
            canonicalId: "t_l0_nightlog"
          }
        ]
      },
      {
        lvl: 1,
        label: "Outlaw Basics",
        hint: "Pick 1 of 3",
        auto: false,
        picks: 1,
        skills: [
          {
            n: "Between the Eyes",
            i: "◇",
            d: "Combo finisher stun + crit",
            stats: {
              Effect: "Spend combo",
              Ranks: 1
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Archerskill_01_nobg.png",
            canonicalId: "t_between"
          },
          {
            n: "Sinister Strike",
            i: "◇",
            d: "Combo builder",
            stats: {
              Effect: "+1 combo",
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Archerskill_02_nobg.png",
            canonicalId: "t_sinister"
          },
          {
            n: "Pistol Shot",
            i: "◇",
            d: "Ranged interrupt",
            stats: {
              Effect: "12y interrupt",
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Archerskill_03_nobg.png",
            canonicalId: "t_pistol"
          }
        ]
      },
      {
        lvl: 5,
        label: "Specialization",
        hint: "Pick 1 of 2",
        auto: false,
        picks: 1,
        skills: [
          {
            n: "Blade Flurry",
            i: "◇",
            d: "Melee hits splash nearby foes",
            stats: {
              Effect: "40% splash 10s",
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Archerskill_04_nobg.png",
            canonicalId: "t_blade_flurry"
          },
          {
            n: "Grappling Hook",
            i: "◇",
            d: "Pull to a point or target",
            stats: {
              Effect: "14y",
              Ranks: 2
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Archerskill_05_nobg.png",
            canonicalId: "t_grapple"
          }
        ]
      },
      {
        lvl: 10,
        label: "Advanced Outlaw",
        hint: "Pick 1 of 3",
        auto: false,
        picks: 1,
        skills: [
          {
            n: "Roll the Bones",
            i: "◇",
            d: "Random combat buff table",
            stats: {
              Effect: "20s",
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Archerskill_06_nobg.png",
            canonicalId: "t_roll"
          },
          {
            n: "Kidney Shot",
            i: "◇",
            d: "Combo stun",
            stats: {
              Effect: "1–4s",
              Ranks: 2
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Archerskill_07_nobg.png",
            canonicalId: "t_kidney"
          },
          {
            n: "Smoke Bomb",
            i: "◇",
            d: "Targeted spells miss inside",
            stats: {
              Effect: "5s 5m",
              Ranks: 2
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Archerskill_08_nobg.png",
            canonicalId: "t_smoke"
          }
        ]
      },
      {
        lvl: 15,
        label: "Master Thief",
        hint: "Pick 1 of 2",
        auto: false,
        picks: 1,
        skills: [
          {
            n: "Adrenaline Rush",
            i: "◇",
            d: "Combo generation doubled",
            stats: {
              Effect: "10s",
              Ranks: 2
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Archerskill_09_nobg.png",
            canonicalId: "t_adrenaline"
          },
          {
            n: "Vanish",
            i: "◇",
            d: "Drop combat. Next strike crits",
            stats: {
              Effect: "4s stealth",
              Ranks: 2
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Archerskill_10_nobg.png",
            canonicalId: "t_vanish"
          }
        ]
      },
      {
        lvl: 20,
        label: "Legendary Outlaw",
        hint: "Pick 1 of 2",
        auto: false,
        picks: 1,
        skills: [
          {
            n: "Killing Spree",
            i: "◇",
            d: "Seven teleport hits",
            stats: {
              Effect: "Immune while dashing",
              Ranks: 1
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Archerskill_11_nobg.png",
            canonicalId: "t_killing_spree"
          },
          {
            n: "Dreadblades",
            i: "◇",
            d: "Combo spenders cost nothing",
            stats: {
              Effect: "12s",
              Ranks: 1
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skill_nobg/Archerskill_12_nobg.png",
            canonicalId: "t_dreadblades"
          }
        ]
      }
    ]
  },
  {
    id: "verduror",
    name: "Verduror",
    role: "Mistweaver · Nature",
    color: "#34d399",
    presetId: "mage",
    description: "Grove unique: Mace on R / 1–5. L0 Grove Root on F plus Seed arts. T0 training hammer.",
    tiers: [
      {
        lvl: 0,
        label: "Grove Root",
        hint: "Automatic · F on avatar",
        auto: true,
        skills: [
          {
            n: "Grove Root",
            i: "☽",
            d: "Grove starter. Mist on the avatar (F).",
            stats: {
              Slot: "F",
              Passive: "Yes",
              Wisdom: 4
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skills/class/necromancer/necromancer_01.png",
            canonicalId: "v_l0_groveroot"
          }
        ]
      },
      {
        lvl: 0,
        label: "Seed",
        hint: "Automatic · additional L0",
        auto: true,
        picks: 3,
        skills: [
          {
            n: "Plant Seed",
            i: "☽",
            d: "Drop an oxygen plant. It opens and heals whoever stands in the bloom.",
            stats: {
              Effect: "Seed",
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skills/class/verduror/plant-seed.png",
            canonicalId: "v_seed"
          },
          {
            n: "Vine Lash",
            i: "☽",
            d: "Lash an enemy. Allies in the whip's arc heal, and a seed drops at their feet.",
            stats: {
              Effect: "Lash + seed",
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skills/class/verduror/vine-lash.png",
            canonicalId: "v_lash"
          },
          {
            n: "Iguana",
            i: "☽",
            d: "Level 0 skill — crawl and cast. Not a form page. Nature bolts while you move.",
            stats: {
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skills/class/verduror/iguana.png",
            canonicalId: "v_iguana"
          }
        ]
      },
      {
        lvl: 1,
        label: "Sprout",
        hint: "Pick 1 of 1",
        auto: false,
        picks: 1,
        skills: [
          {
            n: "Nature Bolt",
            i: "☽",
            d: "Cast while moving. Builds wild mana for the next seed.",
            stats: {
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skills/class/verduror/nature-bolt.png",
            canonicalId: "v_bolt"
          }
        ]
      },
      {
        lvl: 5,
        label: "Grove",
        hint: "Pick 1 of 3",
        auto: false,
        picks: 1,
        skills: [
          {
            n: "Vine Cast",
            i: "☽",
            d: "Root a target while you move. A seed can grow on the root.",
            stats: {
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skills/class/verduror/vine-cast.png",
            canonicalId: "v_vine"
          },
          {
            n: "Seed Bloom",
            i: "☽",
            d: "Force every planted oxygen plant to open. Pulse heal.",
            stats: {
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skills/class/verduror/seed-bloom.png",
            canonicalId: "v_bloom"
          },
          {
            n: "Barrel Trap",
            i: "☽",
            d: "Call the cactus page: plant a barrel cactus that swells and explodes.",
            stats: {
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skills/class/verduror/barrel-cactus.png",
            canonicalId: "v_cactus_trap"
          }
        ]
      },
      {
        lvl: 10,
        label: "Mantra",
        hint: "Pick 1 of 3",
        auto: false,
        picks: 1,
        skills: [
          {
            n: "Green Tara",
            i: "☽",
            d: "Arcanum mantra. AOE heal in a green mandala.",
            stats: {
              Effect: "AOE heal",
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skills/class/verduror/green-tara.png",
            canonicalId: "v_tara"
          },
          {
            n: "Slip Step",
            i: "☽",
            d: "Short teleport. Does not need an animal page.",
            stats: {
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skills/class/verduror/slip-step.png",
            canonicalId: "v_blink"
          },
          {
            n: "Seedflare",
            i: "☽",
            d: "Casting burst. Seeds in range bloom.",
            stats: {
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skills/class/verduror/seed-bloom.png",
            canonicalId: "v_flare"
          }
        ]
      },
      {
        lvl: 15,
        label: "Coil",
        hint: "Pick 1 of 3",
        auto: false,
        picks: 1,
        skills: [
          {
            n: "Wild Surge",
            i: "☽",
            d: "Next three casts while moving are empowered.",
            stats: {
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skills/class/verduror/wild-surge.png",
            canonicalId: "v_surge"
          },
          {
            n: "Primal Cadence",
            i: "☽",
            d: "Casting does not snare you. Iguana skill still crawls.",
            stats: {
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skills/class/verduror/primal-cadence.png",
            canonicalId: "v_move_cast"
          },
          {
            n: "Living Grove",
            i: "☽",
            d: "Oxygen plants, cactus traps, and Tara rings persist longer.",
            stats: {
              Ranks: 3
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skills/class/verduror/living-grove.png",
            canonicalId: "v_grove"
          }
        ]
      },
      {
        lvl: 20,
        label: "Arcanum",
        hint: "Pick 1 of 2",
        auto: false,
        picks: 1,
        skills: [
          {
            n: "Primal Current",
            i: "☽",
            d: "Seeds, cactus, and Tara at once. No GCD for a burst.",
            stats: {
              Ranks: 1
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skills/class/verduror/primal-current.png",
            canonicalId: "v_current"
          },
          {
            n: "Open Arcanum",
            i: "☽",
            d: "Signature: the last plant you dropped refunds Seedflare.",
            stats: {
              Ranks: 1
            },
            iconPath: "https://assets.grudge-studio.com/game-assets/icons/skills/class/verduror/open-arcanum.png",
            canonicalId: "v_arcanum"
          }
        ]
      }
    ]
  }
];
