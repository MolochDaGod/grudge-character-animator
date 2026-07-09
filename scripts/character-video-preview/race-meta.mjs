/** Display metadata for grudge6 baked race preview videos. */
export const RACE_META = {
  "western-kingdoms": {
    folder: "human",
    label: "Human",
    faction: "The Crusade · Western Kingdoms",
    accent: "#93c5fd",
  },
  barbarians: {
    folder: "barbarians",
    label: "Barbarian",
    faction: "The Crusade · Northern Tribes",
    accent: "#fbbf24",
  },
  dwarves: {
    folder: "dwarves",
    label: "Dwarf",
    faction: "The Fabled · Deep Holds",
    accent: "#34d399",
  },
  "high-elves": {
    folder: "high-elves",
    label: "High Elf",
    faction: "The Fabled · Silver Courts",
    accent: "#a78bfa",
  },
  orcs: {
    folder: "orcs",
    label: "Orc",
    faction: "The Legion · Iron Horde",
    accent: "#f87171",
  },
  undead: {
    folder: "undead",
    label: "Undead",
    faction: "The Legion · Grave Dominion",
    accent: "#c084fc",
  },
};

export const PRESET_ROLE = {
  knight: "Knight · Full Plate & Sword",
  warrior: "Warrior · Chainmail & Axe",
  mage: "Mage · Arcane Staff",
  ranger: "Ranger · Longbow",
  unarmed: "Recruit · Unarmed Bip001 Base",
};

export const HERO_TITLES = {
  "western-kingdoms": {
    knight: "Sir Aldric Valorheart",
    warrior: "Crusade Champion",
    mage: "Archmage Elara Brightspire",
    ranger: "Kael Shadowblade",
    unarmed: "Western Kingdoms Recruit",
  },
  barbarians: {
    knight: "Northern Shield-Bearer",
    warrior: "Ulfgar Bonecrusher",
    mage: "Volka Stormborn",
    ranger: "Syala Windrider",
    unarmed: "Northern Tribes Recruit",
  },
  dwarves: {
    knight: "Deephold Sentinel",
    warrior: "Thane Ironshield",
    mage: "Runa Forgekeeper",
    ranger: "Durin Tunnelwatcher",
    unarmed: "Deep Holds Recruit",
  },
  "high-elves": {
    knight: "Silver Court Knight",
    warrior: "Thalion Bladedancer",
    mage: "Lyra Stormweaver",
    ranger: "Aelindra Swiftbow",
    unarmed: "Silver Court Recruit",
  },
  orcs: {
    knight: "Ironjaw Champion",
    warrior: "Grommash Ironjaw",
    mage: "Zuejin the Hexmaster",
    ranger: "Razak Deadeye",
    unarmed: "Iron Horde Recruit",
  },
  undead: {
    knight: "Grave Knight",
    warrior: "Lord Malachar",
    mage: "Necromancer Vexis",
    ranger: "Shade Whisper",
    unarmed: "Grave Dominion Recruit",
  },
};

export function glbPathFor(race, preset) {
  if (preset === "unarmed") {
    return `starting heros/${race}_unarmed.glb`;
  }
  return `characters/${race}_${preset}.glb`;
}