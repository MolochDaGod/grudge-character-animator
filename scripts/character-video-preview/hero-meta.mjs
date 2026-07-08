/**
 * 24 Warlord prefab metadata for hero intro videos + AI retexture prompts.
 * GLBs: grudge6-baked-characters/prefabs/<id>.glb
 */

export const FACTION_STYLE = {
  crusade: { name: "The Crusade", accent: "#93c5fd", emblem: "crusade.webp" },
  fabled: { name: "The Fabled", accent: "#34d399", emblem: "fabled.webp" },
  legion: { name: "The Legion", accent: "#f87171", emblem: "legion.webp" },
};

export const RACE_EMBLEM = {
  human: "human.webp",
  barbarian: "barbarian.webp",
  dwarf: "dwarf.webp",
  elf: "elf.webp",
  orc: "orc.webp",
  undead: "undead.webp",
};

/** @type {import('./hero-meta.types').HeroDef[]} */
export const HEROES = [
  { id: "sir-aldric-valorheart", name: "Sir Aldric Valorheart", title: "The Iron Bastion", raceId: "human", classId: "warrior", faction: "crusade", weapon: "sword & shield", stars: 1, lore: "A sworn knight who has never broken a shield wall." },
  { id: "gareth-moonshadow", name: "Gareth Moonshadow", title: "The Twilight Stalker", raceId: "human", classId: "worge", faction: "crusade", weapon: "dagger & holy tome", stars: 3, lore: "Cursed to walk between man and beast under the half-moon." },
  { id: "archmage-elara-brightspire", name: "Archmage Elara Brightspire", title: "The Storm Caller", raceId: "human", classId: "mage", faction: "crusade", weapon: "holy staff", stars: 4, lore: "She bottles tempests and looses them upon the field." },
  { id: "kael-shadowblade", name: "Kael Shadowblade", title: "The Silent Arrow", raceId: "human", classId: "ranger", faction: "crusade", weapon: "longbow", stars: 3, lore: "Speaks once and shoots twice — arrows find the gap first." },

  { id: "ulfgar-bonecrusher", name: "Ulfgar Bonecrusher", title: "The Mountain Breaker", raceId: "barbarian", classId: "warrior", faction: "crusade", weapon: "warhammer Grief", stars: 5, lore: "Felled a siege tower with three swings. His hammer earned its name." },
  { id: "hrothgar-fangborn", name: "Hrothgar Fangborn", title: "The Beast of the Wilds", raceId: "barbarian", classId: "worge", faction: "crusade", weapon: "axe & lightning tome", stars: 3, lore: "Raised by wolves; fights with tooth and axe alike." },
  { id: "volka-stormborn", name: "Volka Stormborn", title: "The Frost Witch", raceId: "barbarian", classId: "mage", faction: "crusade", weapon: "frost staff", stars: 4, lore: "Born in a blizzard — carries the cold inside her." },
  { id: "syala-windrider", name: "Syala Windrider", title: "The Silent Huntress", raceId: "barbarian", classId: "ranger", faction: "crusade", weapon: "spine-ridge bow", stars: 3, lore: "Fastest bow north of the ridge — already nocking the next arrow." },

  { id: "thane-ironshield", name: "Thane Ironshield", title: "The Mountain Guardian", raceId: "dwarf", classId: "warrior", faction: "fabled", weapon: "hammer & shield", stars: 3, lore: "Last thane of a sealed hold — guards the deep roads." },
  { id: "bromm-earthshaker", name: "Bromm Earthshaker", title: "The Stone Beast", raceId: "dwarf", classId: "worge", faction: "fabled", weapon: "primal hammer", stars: 5, lore: "Took the primal pact and never quite changed back." },
  { id: "runa-forgekeeper", name: "Runa Forgekeeper", title: "The Flame Smith", raceId: "dwarf", classId: "mage", faction: "fabled", weapon: "forge-fire staff", stars: 3, lore: "Shapes living flame the way her kin shape steel." },
  { id: "durin-tunnelwatcher", name: "Durin Tunnelwatcher", title: "The Deep Shot", raceId: "dwarf", classId: "ranger", faction: "fabled", weapon: "under-dark crossbow", stars: 2, lore: "Puts a bolt through a spider's eye in pitch black." },

  { id: "thalion-bladedancer", name: "Thalion Bladedancer", title: "The Graceful Death", raceId: "elf", classId: "warrior", faction: "fabled", weapon: "duelist blades", stars: 3, lore: "Turned war into choreography — every parry ends a life." },
  { id: "sylara-wildheart", name: "Sylara Wildheart", title: "The Forest Spirit", raceId: "elf", classId: "worge", faction: "fabled", weapon: "nature tome", stars: 4, lore: "Bonded to the wood — the forest fights beside her." },
  { id: "lyra-stormweaver", name: "Lyra Stormweaver", title: "The Tempest", raceId: "elf", classId: "mage", faction: "fabled", weapon: "lightning staff", stars: 4, lore: "Weaves lightning through ranks like thread through cloth." },
  { id: "aelindra-swiftbow", name: "Aelindra Swiftbow", title: "The Wind Archer", raceId: "elf", classId: "ranger", faction: "fabled", weapon: "wind bow", stars: 2, lore: "Empties a quiver before targets know battle began." },

  { id: "grommash-ironjaw", name: "Grommash Ironjaw", title: "The Warlord", raceId: "orc", classId: "warrior", faction: "legion", weapon: "ironjaw axe", stars: 1, lore: "Warchief by right of every skull on his belt." },
  { id: "fenris-bloodfang", name: "Fenris Bloodfang", title: "The Alpha", raceId: "orc", classId: "worge", faction: "legion", weapon: "bloodfang claws", stars: 4, lore: "The largest worg the Legion has fielded — he is the pack." },
  { id: "zuejin-the-hexmaster", name: "Zuejin the Hexmaster", title: "The Blood Shaman", raceId: "orc", classId: "mage", faction: "legion", weapon: "hex staff", stars: 3, lore: "Spends his own blood for power; hexes rot armor and will." },
  { id: "razak-deadeye", name: "Razak Deadeye", title: "The Trophy Hunter", raceId: "orc", classId: "ranger", faction: "legion", weapon: "trophy bow", stars: 3, lore: "Counts kills in trophies — takes the proudest head first." },

  { id: "lord-malachar", name: "Lord Malachar", title: "The Deathless Knight", raceId: "undead", classId: "warrior", faction: "legion", weapon: "cursed greatsword", stars: 5, lore: "Slain at his coronation and risen the same night." },
  { id: "the-ghoulfather", name: "The Ghoulfather", title: "The Abomination", raceId: "undead", classId: "worge", faction: "legion", weapon: "stitched talons", stars: 3, lore: "A horror of beasts and men — adds foes to itself." },
  { id: "necromancer-vexis", name: "Necromancer Vexis", title: "The Soul Harvester", raceId: "undead", classId: "mage", faction: "legion", weapon: "soul scythe staff", stars: 4, lore: "Every soul reaped becomes a soldier for the next war." },
  { id: "shade-whisper", name: "Shade Whisper", title: "The Phantom Archer", raceId: "undead", classId: "ranger", faction: "legion", weapon: "phantom bow", stars: 2, lore: "Half-here, half-gone — arrows pass through shields like mist." },
];

export const HERO_BY_ID = Object.fromEntries(HEROES.map((h) => [h.id, h]));

export function heroGlbPath(id) {
  return `prefabs/${id}.glb`;
}

export function retexturePrompt(hero) {
  const raceFace = {
    human: "weathered human face with stern crusade war-paint",
    barbarian: "fierce barbarian face with ash war-paint and braided hair",
    dwarf: "stout dwarf face with forge-soot and braided beard",
    elf: "elegant elven face with silver-court markings",
    orc: "tusked orc face with ritual scars and iron jaw",
    undead: "deathless face with pale skin and grave-magic glow",
  }[hero.raceId] ?? "grim fantasy face";

  return (
    `${hero.name}, ${hero.title}: ${raceFace}, ` +
    `signature ${hero.weapon} with battle wear matching the hero, ` +
    `armor and cloth tuned to ${hero.faction} faction, ` +
    `grim dark-fantasy warlord, blackened iron and ember-gold #c5a059 accents, ` +
    `soot in crevices, matte PBR, no cartoon gloss`
  ).slice(0, 580);
}