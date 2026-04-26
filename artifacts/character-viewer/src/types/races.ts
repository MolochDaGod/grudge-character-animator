export interface RaceConfig {
  id: string;
  name: string;
  abbr: string;
  color: string;
  modelUrl: string;
  textureUrl: string;
}

export const RACES: RaceConfig[] = [
  {
    id: "barbarians",
    name: "Barbarians",
    abbr: "B",
    color: "#c2410c",
    modelUrl: "/models/characters/BRB_Characters_customizable.FBX",
    textureUrl: "/textures/BRB_StandardUnits_texture.tga",
  },
  {
    id: "dwarves",
    name: "Dwarves",
    abbr: "D",
    color: "#b45309",
    modelUrl: "/models/characters/DWF_Characters_customizable.FBX",
    textureUrl: "/textures/DWF_Standard_Units.tga",
  },
  {
    id: "high-elves",
    name: "High Elves",
    abbr: "E",
    color: "#0891b2",
    modelUrl: "/models/characters/ELF_Characters_customizable.FBX",
    textureUrl: "/textures/ELF_HighElves_Texture.tga",
  },
  {
    id: "orcs",
    name: "Orcs",
    abbr: "O",
    color: "#15803d",
    modelUrl: "/models/characters/ORC_Characters_Customizable.FBX",
    textureUrl: "/textures/ORC_StandardUnits.tga",
  },
  {
    id: "undead",
    name: "Undead",
    abbr: "U",
    color: "#7c3aed",
    modelUrl: "/models/characters/UD_Characters_customizable.FBX",
    textureUrl: "/textures/UD_Standard_Units.tga",
  },
  {
    id: "western-kingdoms",
    name: "W. Kingdoms",
    abbr: "W",
    color: "#1d4ed8",
    modelUrl: "/models/characters/WK_Characters_customizable.FBX",
    textureUrl: "/textures/WK_Standard_Units.tga",
  },
];
