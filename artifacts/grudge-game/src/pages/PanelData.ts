export const MP_ENTITIES: Record<string, any> = {
  player: {
    id: 'player', name: 'Korgath the Sworn', level: 42, class: 'Warrior', race: 'Barbarian', faction: 'Crusade', type: 'player', emoji: '⚔', equippedWeapon: 'SWORD',
    hp: [780, 1000], mp: [310, 500], sp: [91, 100],
    attrPoints: { Strength: 28, Intellect: 8, Vitality: 32, Dexterity: 18, Endurance: 24, Wisdom: 10, Agility: 18, Tactics: 22 },
    skills: [
      { name: 'Power Strike', icon: '⚔', desc: 'Overhead strike dealing 150% damage.', active: true },
      { name: 'Shield Bash', icon: '🛡', desc: 'Bash that stuns target for 1.5s.', active: true },
      { name: 'War Cry', icon: '📯', desc: 'AoE taunt + -15% enemy damage for 4s.', active: true },
      { name: 'Cleave', icon: '💥', desc: 'Wide arc hitting all nearby enemies.', active: true },
      { name: 'Berserker', icon: '🔥', desc: '+25% attack speed below 30% HP.', active: false },
      { name: 'Execute', icon: '💀', desc: '200% damage vs targets below 20% HP.', active: false },
      { name: 'Parry', icon: '🔄', desc: 'Block + counter for 50% damage.', active: false },
      { name: 'Rend', icon: '🩸', desc: 'Bleed DoT for 4s on hit.', active: false },
      { name: 'Unbreakable', icon: '🏰', desc: 'CC immunity for 6s. 45s cooldown.', active: false }
    ],
    inventory: [
      { n: 'Bloodfeud Blade', e: '⚔️', path: 'icons/weapons/Sword_12.png', rarity: 'unique', qty: 1 },
      { n: 'War Helm', e: '👒', path: 'icons/armor_full/Helmet_02.png', rarity: 'rare', qty: 1 },
      { n: 'Ashen Cuirass', e: '🥋', path: 'icons/armor_full/Chest_09.png', rarity: 'epic', qty: 1 },
      { n: 'March Greaves', e: '🥾', path: 'icons/armor_full/Boots_11.png', rarity: 'rare', qty: 1 },
      { n: 'Bulwark Plate', e: '🛡️', path: 'icons/armor_full/Shield_04.png', rarity: 'epic', qty: 1 },
      { n: 'Siege Tonic', e: '🧪', path: 'icons/potions/Potion_07.png', rarity: 'common', qty: 12 },
      { n: 'Field Ration', e: '🍖', path: 'icons/food/Food_03.png', rarity: 'common', qty: 24 },
      { n: 'Iron Ingot', e: '⛓️', path: 'icons/materials/Ingot_01.png', rarity: 'common', qty: 42 },
      { n: 'Blood Crystal', e: '💎', path: 'icons/materials/Gem_04.png', rarity: 'rare', qty: 7 },
      { n: 'Soul Shard', e: '💠', path: 'icons/materials/Gem_12.png', rarity: 'epic', qty: 3 }
    ],
    gold: 22578
  },
  shadowfang: {
    id: 'shadowfang', name: 'Shadowfang', level: 38, class: 'Ranger', race: 'Elf', faction: 'Fabled', type: 'ally', emoji: '🏹', equippedWeapon: 'BOW',
    hp: [650, 800], mp: [400, 600], sp: [85, 100],
    attrPoints: { Strength: 12, Intellect: 15, Vitality: 22, Dexterity: 35, Endurance: 18, Wisdom: 20, Agility: 30, Tactics: 8 },
    skills: [
      { name: 'Multi-Shot', icon: '🏹', desc: 'Fire 3 arrows in a cone.', active: true },
      { name: 'Shadow Step', icon: '👤', desc: 'Teleport behind target + 3s stealth.', active: true },
      { name: 'Poison Arrow', icon: '☠', desc: '30% chance to apply venom DoT for 8s.', active: true },
      { name: 'Eagle Eye', icon: '👁', desc: '+5% accuracy and +10% crit range.', active: true },
      { name: 'Rapid Fire', icon: '💨', desc: '+6% attack speed with bows.', active: false },
      { name: 'Camouflage', icon: '🍃', desc: 'Full stealth for 10s.', active: false },
      { name: '', icon: '', desc: '', active: false },
      { name: '', icon: '', desc: '', active: false },
      { name: 'Deadeye', icon: '👑', desc: '+20% crit damage ascendancy.', active: false }
    ],
    inventory: [
      { n: 'Shadowflight Bow', e: '🏹', path: 'icons/weapons/Bow_08.png', rarity: 'unique', qty: 1 },
      { n: 'Poison Flask', e: '☠️', path: 'icons/potions/Potion_07.png', rarity: 'uncommon', qty: 8 },
      { n: 'Smoke Bomb', e: '💨', path: 'icons/items/Flare_01.png', rarity: 'uncommon', qty: 5 },
      { n: 'Feathered Arrows', e: '🪶', path: 'icons/materials/Ingot_01.png', rarity: 'common', qty: 60 }
    ],
    gold: 9120
  },
  slime: {
    id: 'slime', name: 'Gravemaw the Risen', level: 28, class: 'Warrior', race: 'Undead', type: 'enemy', emoji: '💀',
    hp: [450, 450], mp: [0, 0], sp: [60, 100],
    attrPoints: { Strength: 18, Intellect: 2, Vitality: 40, Dexterity: 5, Endurance: 30, Wisdom: 0, Agility: 8, Tactics: 0 },
    skills: [
      { name: 'Plague Spit', icon: '🧪', desc: 'Ranged plague projectile. Applies rot.', active: true },
      { name: 'Body Slam', icon: '💥', desc: 'Charges and slams. Knocks back targets.', active: true },
      { name: 'Reanimate', icon: '⚡', desc: 'Rises again at 25% HP, clawing back health.', active: false },
      { name: '', icon: '', desc: '', active: false }, { name: '', icon: '', desc: '', active: false },
      { name: '', icon: '', desc: '', active: false }, { name: '', icon: '', desc: '', active: false },
      { name: '', icon: '', desc: '', active: false }, { name: '', icon: '', desc: '', active: false }
    ],
    inventory: [
      { n: 'Grave Dust', e: '💀', path: 'icons/materials/Gem_04.png', rarity: 'uncommon', qty: 1 },
      { n: 'Rot Vial', e: '🧪', path: 'icons/potions/Potion_07.png', rarity: 'common', qty: 2 }
    ],
    gold: 0
  }
};

export const MP_ENTITY_ORDER = ['player', 'shadowfang', 'slime'];

export const TOTAL_POINTS = 160;

export const BASE_STATS = {
  health: 120, mana: 50, stamina: 100, damage: 15, defense: 5,
  attackSpeed: 100, criticalChance: 5, criticalDamage: 150, block: 0, blockEffect: 50,
  accuracy: 100, evasion: 5, movementSpeed: 100, resistance: 0, cdrResist: 0,
  defenseBreakResist: 0, armorPenetration: 0, blockPenetration: 0, defenseBreak: 0,
  drainHealth: 0, manaRegen: 5, healthRegen: 1, cooldownReduction: 0, abilityCost: 100,
  spellAccuracy: 100, stagger: 0, ccResistance: 0, armor: 0, damageReduction: 0,
  bleedResist: 0, statusEffect: 0, spellblock: 0, dodge: 0, reflexTime: 100,
  criticalEvasion: 0, fallDamage: 100, comboCooldownRed: 0
};

const ATTR_ICON_BASE = `${import.meta.env.BASE_URL}assets/attributes`;
const attrIcon = (id: string) => `${ATTR_ICON_BASE}/${id.toLowerCase()}.webp`;

export const ATTR_META = [
  { id: 'Strength', emoji: '💪', icon: attrIcon('strength'), color: '#ff7d87', desc: 'Increases melee damage, carrying capacity, and minor health.' },
  { id: 'Intellect', emoji: '🧠', icon: attrIcon('intellect'), color: '#84b2ff', desc: 'Boosts spell damage, max mana, and mana regeneration.' },
  { id: 'Vitality', emoji: '❤', icon: attrIcon('vitality'), color: '#6ec96e', desc: 'Significantly increases maximum health and health regeneration.' },
  { id: 'Dexterity', emoji: '🏹', icon: attrIcon('dexterity'), color: '#49de95', desc: 'Improves ranged damage, accuracy, and slightly increases evasion.' },
  { id: 'Endurance', emoji: '🛡', icon: attrIcon('endurance'), color: '#ffd56a', desc: 'Raises physical defense, block chance, and max stamina.' },
  { id: 'Wisdom', emoji: '📖', icon: attrIcon('wisdom'), color: '#a87ddb', desc: 'Improves magic resistance, healing output, and spell accuracy.' },
  { id: 'Agility', emoji: '⚡', icon: attrIcon('agility'), color: '#ffb16d', desc: 'Increases evasion, movement speed, and attack speed.' },
  { id: 'Tactics', emoji: '♟', icon: attrIcon('tactics'), color: '#50b8c0', desc: 'Special: multiplies all non-resource secondary stats by 0.5% per point.' }
];

export const ATTR_DEFS = {
  Strength: { gains: { damage: 1.5, health: 2, armorPenetration: 0.2, stagger: 0.1 } },
  Intellect: { gains: { mana: 10, manaRegen: 0.5, spellAccuracy: 0.5, abilityCost: -0.2 } },
  Vitality: { gains: { health: 15, healthRegen: 0.2, bleedResist: 0.5, statusEffect: 0.2 } },
  Dexterity: { gains: { accuracy: 0.5, criticalChance: 0.2, evasion: 0.1, reflexTime: -0.1 } },
  Endurance: { gains: { defense: 2, stamina: 5, block: 0.3, ccResistance: 0.4, armor: 1 } },
  Wisdom: { gains: { resistance: 2, cooldownReduction: 0.2, cdrResist: 0.5, spellblock: 0.2 } },
  Agility: { gains: { evasion: 0.4, movementSpeed: 0.5, attackSpeed: 0.3, dodge: 0.2, fallDamage: -0.5 } }
};

export const STAT_LABELS = {
  health: 'Health', mana: 'Mana', stamina: 'Stamina', damage: 'Attack Dmg',
  defense: 'Defense', attackSpeed: 'Atk Speed', criticalChance: 'Crit Rate',
  criticalDamage: 'Crit Dmg', block: 'Block Chance', blockEffect: 'Block Value',
  accuracy: 'Accuracy', evasion: 'Evasion', movementSpeed: 'Move Speed',
  resistance: 'Resistance', cdrResist: 'CDR Resist', defenseBreakResist: 'Def Break Resist',
  armorPenetration: 'Armor Pen', blockPenetration: 'Block Pen', defenseBreak: 'Defense Break',
  drainHealth: 'Lifesteal', manaRegen: 'Mana Regen/s', healthRegen: 'HP Regen/s',
  cooldownReduction: 'CDR', abilityCost: 'Ability Cost', spellAccuracy: 'Spell Accuracy',
  stagger: 'Stagger', ccResistance: 'CC Resist', armor: 'Armor',
  damageReduction: 'Damage Reduction', bleedResist: 'Bleed Resist',
  statusEffect: 'Status Resist', spellblock: 'Spell Block', dodge: 'Dodge CD',
  reflexTime: 'Reflex Time', criticalEvasion: 'Crit Evasion', fallDamage: 'Fall Damage',
  comboCooldownRed: 'Combo CDR'
};

export const TABS = [
  { id: 'equipment', label: 'Equipment' },
  { id: 'attributes', label: 'Attributes' },
  { id: 'derived', label: 'Derived Stats' },
  { id: 'classSkill', label: 'Class Skills' },
  { id: 'mastery', label: 'Weapons Mastery' },
  { id: 'skillTree', label: 'Weapon Skills' },
  { id: 'upgrade', label: 'Upgrades' },
  { id: 'craft', label: 'Crafting' },
  { id: 'quest', label: 'Quests' },
  { id: 'guild', label: 'Guild' }
];

// Canonical 12-slot RPG layout, shared with /game/character (see
// src/lib/equipmentSlots.ts). Left column: mainhand, offhand, helm, shoulder,
// chest, hands. Right column: back, neck, legs, feet, ring, relic.
export const EQUIP_SLOTS = [
  { id: 'mainhand', label: 'Main Hand', emoji: '⚔', path: 'icons/weapons/Sword_12.png', equipped: 'Bloodfeud Blade' },
  { id: 'offhand', label: 'Off Hand', emoji: '🛡', path: 'icons/armor_full/Shield_04.png', equipped: 'Bulwark Plate' },
  { id: 'helm', label: 'Helm', emoji: '🪖', path: 'icons/armor_full/Helmet_02.png', equipped: 'War Helm' },
  { id: 'shoulder', label: 'Shoulder', emoji: '🧲', path: null, equipped: null },
  { id: 'chest', label: 'Chest', emoji: '🥋', path: 'icons/armor_full/Chest_04.png', equipped: 'Ashen Cuirass' },
  { id: 'hands', label: 'Hands', emoji: '🧤', path: 'icons/armor_full/Gloves_06.png', equipped: 'Forge Grips' },
  { id: 'back', label: 'Back', emoji: '🧣', path: 'icons/armor_full/Back_02.png', equipped: 'Warden Cloak' },
  { id: 'neck', label: 'Neck', emoji: '📿', path: 'icons/jewelry/Amulet_01.png', equipped: 'Oath Medallion' },
  { id: 'legs', label: 'Legs', emoji: '👖', path: 'icons/armor_full/Legs_03.png', equipped: 'Plated Greaves' },
  { id: 'feet', label: 'Feet', emoji: '🥾', path: 'icons/armor_full/Boots_11.png', equipped: 'March Greaves' },
  { id: 'ring', label: 'Ring', emoji: '💍', path: 'icons/jewelry/Ring_02.png', equipped: 'Iron Ring' },
  { id: 'relic', label: 'Relic', emoji: '🔮', path: null, equipped: null }
];

export const INVENTORY_ITEMS = [
  { n: 'Bloodfeud Blade', e: '⚔️', path: 'icons/weapons/Sword_12.png', rarity: 'unique', qty: 1 },
  { n: 'Wraithfang', e: '🗡️', path: 'icons/weapons/Sword_07.png', rarity: 'rare', qty: 1 },
  { n: 'Gorehowl', e: '🪓', path: 'icons/weapons/Axe_03.png', rarity: 'unique', qty: 1 },
  { n: 'Skullpiercer', e: '🎯', path: 'icons/weapons/Crossbow_02.png', rarity: 'rare', qty: 1 },
  { n: 'Shadowflight Bow', e: '🏹', path: 'icons/weapons/Bow_08.png', rarity: 'unique', qty: 1 },
  { n: 'Emberwrath Staff', e: '🔥', path: 'icons/weapons/Staff_05.png', rarity: 'unique', qty: 1 },
  { n: 'Glacial Spire', e: '❄️', path: 'icons/weapons/Staff_25.png', rarity: 'unique', qty: 1 },
  { n: 'Bulwark Plate', e: '🛡️', path: 'icons/armor_full/Chest_04.png', rarity: 'epic', qty: 1 },
  { n: 'War Helm', e: '👒', path: 'icons/armor_full/Helmet_02.png', rarity: 'rare', qty: 1 },
  { n: 'March Greaves', e: '🥾', path: 'icons/armor_full/Boots_11.png', rarity: 'rare', qty: 1 },
  { n: 'Forge Grips', e: '🧤', path: 'icons/armor_full/Gloves_06.png', rarity: 'common', qty: 1 },
  { n: 'Ashen Cuirass', e: '🥋', path: 'icons/armor_full/Chest_09.png', rarity: 'epic', qty: 1 },
  { n: 'Siege Tonic', e: '🧪', path: 'icons/potions/Potion_07.png', rarity: 'common', qty: 12 },
  { n: 'Field Ration', e: '🍖', path: 'icons/food/Food_03.png', rarity: 'common', qty: 24 },
  { n: 'Signal Flare', e: '🎆', path: 'icons/items/Flare_01.png', rarity: 'uncommon', qty: 8 },
  { n: 'Iron Ingot', e: '⛓️', path: 'icons/materials/Ingot_01.png', rarity: 'common', qty: 42 },
  { n: 'Steel Plate', e: '⚙️', path: 'icons/materials/Plate_02.png', rarity: 'common', qty: 18 },
  { n: 'Blood Crystal', e: '💎', path: 'icons/materials/Gem_04.png', rarity: 'rare', qty: 7 },
  { n: 'Soul Shard', e: '💠', path: 'icons/materials/Gem_12.png', rarity: 'epic', qty: 3 },
  { n: 'Wardstone Shard', e: '🔹', path: 'icons/materials/Rune_03.png', rarity: 'rare', qty: 5 },
  { n: 'Scout Ledger', e: '📜', path: 'icons/items/Scroll_02.png', rarity: 'quest', qty: 1 },
  { n: 'Ashen Map Fragment', e: '🗺️', path: 'icons/items/Map_01.png', rarity: 'quest', qty: 1 },
  { n: 'Guard Sigil', e: '🔱', path: 'icons/items/Sigil_01.png', rarity: 'uncommon', qty: 1 },
  { n: 'Ember Torch', e: '🔥', path: 'icons/items/Torch_01.png', rarity: 'common', qty: 4 }
];

export const HOTBAR = [
  { key: '1', path: 'icons/weapons/Sword_12.png', emoji: '⚔', label: 'Power Strike' },
  { key: '2', path: 'icons/weapons/Shield_01.png', emoji: '🛡', label: 'Shield Bash' },
  { key: '3', path: 'icons/skills/WarCry.png', emoji: '📯', label: 'War Cry' },
  { key: '4', path: 'icons/skills/Cleave.png', emoji: '💥', label: 'Cleave' },
  { key: '5', path: null, emoji: '', label: '' },
  { key: '6', path: 'icons/food/Food_03.png', emoji: '🍖', label: 'Ration' },
  { key: '7', path: 'icons/potions/Potion_07.png', emoji: '🧪', label: 'Potion' },
  { key: '8', path: 'icons/items/Sigil_01.png', emoji: '🔱', label: 'Sigil' }
];

export const SAMPLE_QUESTS = [
  { id: 'ashen-threat', title: 'The Ashen Threat', desc: 'Defeat 15 Ashen Cultists in the Scorched Wastes to halt their rituals.', progress: 60, reward: '1,500 EXP, 2x Siege Tonic' },
  { id: 'iron-forge', title: 'Iron for the Forge', desc: 'Collect 40 Iron Ingots for the Crusade Quartermaster.', progress: 100, reward: 'Bloodfeud Blade (Unique)' },
  { id: 'lost-relics', title: 'Lost Relics', desc: 'Recover the stolen Wardstone Shards from the Goblin Encampment.', progress: 20, reward: '500 Gold, Wardstone Amulet' },
  { id: 'cull-the-pack', title: 'Cull the Pack', desc: 'Hunt down the Dire Worg alpha terrorizing the eastern road.', progress: 100, reward: '2,200 EXP, Worgfang Trophy' },
  { id: 'tithe-of-ash', title: 'Tithe of Ash', desc: 'Deliver 6 Soul Shards to the Necropolis vault keeper.', progress: 35, reward: '800 Gold, Soulbound Sigil' }
];

export const SAMPLE_UPGRADES = [
  { id: 'weapon-forging', name: 'Weapon Forging', baseLevel: 4, maxLevel: 10, desc: 'Enhances physical damage of equipped melee weapons.', perLevel: '+2% melee damage', cost: '12 Iron Ingot, 500 Gold' },
  { id: 'armor-plating', name: 'Armor Plating', baseLevel: 2, maxLevel: 10, desc: 'Reinforces chest and leg pieces with layered plate.', perLevel: '+2% base armor', cost: '8 Steel Plate, 300 Gold' },
  { id: 'arcane-weaving', name: 'Arcane Weaving', baseLevel: 1, maxLevel: 8, desc: 'Imbues rings and amulets with woven spell-thread.', perLevel: '+2% spell accuracy', cost: '3 Soul Shard, 1000 Gold' },
  { id: 'stamina-conditioning', name: 'Stamina Conditioning', baseLevel: 3, maxLevel: 10, desc: 'Drills that expand the stamina pool and recovery.', perLevel: '+3% max stamina', cost: '6 Field Ration, 250 Gold' }
];

export const GUILD_MEMBERS = [
  { id: 'racalvin', name: 'Racalvin', level: 42, rank: 'Warlord', online: true },
  { id: 'shadowfang', name: 'Shadowfang', level: 38, rank: 'Officer', online: true },
  { id: 'eldarion', name: 'Eldarion', level: 45, rank: 'Officer', online: false },
  { id: 'grimnir', name: 'Grimnir', level: 30, rank: 'Member', online: true },
  { id: 'lyra', name: 'Lyra', level: 25, rank: 'Member', online: false },
  { id: 'vexis', name: 'Vexis', level: 40, rank: 'Officer', online: true },
  { id: 'durin', name: 'Durin', level: 22, rank: 'Member', online: false },
  { id: 'syala', name: 'Syala', level: 33, rank: 'Member', online: true }
];

export const RANK_ORDER: Record<string, number> = { Warlord: 0, Officer: 1, Member: 2 };

export interface EquipItem { name: string; path: string; emoji: string; rarity: string; }

// Per-entity equipped gear, keyed by slot id (see EQUIP_SLOTS). `null` = the slot
// is empty for that entity (e.g. a two-handed bow leaves the off-hand open; an
// enemy carries no gear at all). This makes every equipment slot reflect the
// actually selected entity instead of one global hard-coded loadout.
export const ENTITY_EQUIPMENT: Record<string, Record<string, EquipItem | null>> = {
  player: {
    mainhand: { name: 'Bloodfeud Blade', path: 'icons/weapons/Sword_12.png', emoji: '⚔', rarity: 'unique' },
    offhand: { name: 'Bulwark Plate', path: 'icons/armor_full/Shield_04.png', emoji: '🛡', rarity: 'epic' },
    helm: { name: 'War Helm', path: 'icons/armor_full/Helmet_02.png', emoji: '🪖', rarity: 'rare' },
    shoulder: null,
    chest: { name: 'Ashen Cuirass', path: 'icons/armor_full/Chest_04.png', emoji: '🥋', rarity: 'epic' },
    hands: { name: 'Forge Grips', path: 'icons/armor_full/Gloves_06.png', emoji: '🧤', rarity: 'common' },
    back: { name: 'Warden Cloak', path: 'icons/armor_full/Back_02.png', emoji: '🧣', rarity: 'rare' },
    neck: { name: 'Oath Medallion', path: 'icons/jewelry/Amulet_01.png', emoji: '📿', rarity: 'epic' },
    legs: { name: 'Plated Greaves', path: 'icons/armor_full/Legs_03.png', emoji: '👖', rarity: 'rare' },
    feet: { name: 'March Greaves', path: 'icons/armor_full/Boots_11.png', emoji: '🥾', rarity: 'rare' },
    ring: { name: 'Iron Ring', path: 'icons/jewelry/Ring_02.png', emoji: '💍', rarity: 'common' },
    relic: null
  },
  shadowfang: {
    mainhand: { name: 'Shadowflight Bow', path: 'icons/weapons/Bow_08.png', emoji: '🏹', rarity: 'unique' },
    offhand: null,
    helm: { name: 'Scout Hood', path: 'icons/armor_full/Helmet_02.png', emoji: '🪖', rarity: 'uncommon' },
    shoulder: null,
    chest: { name: 'Shadowweave Vest', path: 'icons/armor_full/Chest_09.png', emoji: '🥋', rarity: 'epic' },
    hands: { name: 'Archer Gloves', path: 'icons/armor_full/Gloves_06.png', emoji: '🧤', rarity: 'common' },
    back: { name: 'Camo Cloak', path: 'icons/armor_full/Back_02.png', emoji: '🧣', rarity: 'rare' },
    neck: { name: 'Eagle Eye Charm', path: 'icons/jewelry/Amulet_01.png', emoji: '📿', rarity: 'rare' },
    legs: { name: 'Padded Leggings', path: 'icons/armor_full/Legs_03.png', emoji: '👖', rarity: 'rare' },
    feet: { name: 'Tracker Boots', path: 'icons/armor_full/Boots_11.png', emoji: '🥾', rarity: 'uncommon' },
    ring: { name: 'Hawk Ring', path: 'icons/jewelry/Ring_02.png', emoji: '💍', rarity: 'uncommon' },
    relic: null
  },
  slime: {
    mainhand: null, offhand: null, helm: null, shoulder: null, chest: null,
    hands: null, back: null, neck: null, legs: null, feet: null, ring: null, relic: null
  }
};

export function getEquipment(entityId: string): Record<string, EquipItem | null> {
  return ENTITY_EQUIPMENT[entityId] || ENTITY_EQUIPMENT.player;
}

export interface CraftIngredient { n: string; path: string; emoji: string; qty: number; }
export interface CraftRecipe {
  id: string;
  name: string;
  emoji: string;
  path: string;
  rarity: string;
  result: string;
  ingredients: CraftIngredient[];
}

// Crafting recipes — ingredients reference real material item names that appear
// in the inventory catalog so the "do you have the materials" check is meaningful.
export const RECIPES: CraftRecipe[] = [
  {
    id: 'reinforced-plate', name: 'Reinforced War Plate', emoji: '🛡️', path: 'icons/armor_full/Chest_04.png', rarity: 'epic',
    result: 'A layered cuirass that turns aside even siege bolts.',
    ingredients: [
      { n: 'Steel Plate', path: 'icons/materials/Plate_02.png', emoji: '⚙️', qty: 6 },
      { n: 'Iron Ingot', path: 'icons/materials/Ingot_01.png', emoji: '⛓️', qty: 10 }
    ]
  },
  {
    id: 'bloodforged-blade', name: 'Bloodforged Blade', emoji: '⚔️', path: 'icons/weapons/Sword_07.png', rarity: 'unique',
    result: 'A blade quenched in crystallized blood — it thirsts.',
    ingredients: [
      { n: 'Blood Crystal', path: 'icons/materials/Gem_04.png', emoji: '💎', qty: 4 },
      { n: 'Iron Ingot', path: 'icons/materials/Ingot_01.png', emoji: '⛓️', qty: 8 }
    ]
  },
  {
    id: 'soulbound-charm', name: 'Soulbound Charm', emoji: '💠', path: 'icons/jewelry/Amulet_01.png', rarity: 'epic',
    result: 'An amulet that binds a fragment of the wearer\u2019s soul.',
    ingredients: [
      { n: 'Soul Shard', path: 'icons/materials/Gem_12.png', emoji: '💠', qty: 2 },
      { n: 'Wardstone Shard', path: 'icons/materials/Rune_03.png', emoji: '🔹', qty: 3 }
    ]
  },
  {
    id: 'siege-tonic-batch', name: 'Siege Tonic (Batch)', emoji: '🧪', path: 'icons/potions/Potion_07.png', rarity: 'common',
    result: 'A crate of restorative tonics for a long campaign.',
    ingredients: [
      { n: 'Blood Crystal', path: 'icons/materials/Gem_04.png', emoji: '💎', qty: 1 },
      { n: 'Field Ration', path: 'icons/food/Food_03.png', emoji: '🍖', qty: 6 }
    ]
  }
];

export const RARITY_COLOR: Record<string, string> = {
  common: '#9ca3af', uncommon: '#6ec96e', rare: '#5a9ad8',
  epic: '#a87ddb', unique: '#d4a400', quest: '#f0c978'
};
