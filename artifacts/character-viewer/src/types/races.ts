export interface TextureVariant {
  label: string;
  url: string;
}

export interface RaceConfig {
  id: string;
  name: string;
  abbr: string;
  color: string;
  modelUrl: string;
  textureUrl: string;
  textureVariants?: TextureVariant[];
}

// Helper: build a tinted variant URL (base TGA + overlay colour encoded in the hash)
function tint(baseUrl: string, label: string, hex: string): TextureVariant {
  return { label, url: `${baseUrl}#tint-${hex.replace("#", "")}` };
}

// Colour variants that are synthesised at runtime via overlay blend
const COLOR_VARIANTS = (baseUrl: string) => [
  tint(baseUrl, "Blue",   "3366ee"),
  tint(baseUrl, "Green",  "22993a"),
  tint(baseUrl, "Red",    "cc2222"),
  tint(baseUrl, "Purple", "8833cc"),
  tint(baseUrl, "Orange", "ee7711"),
  tint(baseUrl, "Black",  "222222"),
];

export const RACES: RaceConfig[] = [
  {
    id: "barbarians",
    name: "Barbarians",
    abbr: "BRB",
    color: "#c2410c",
    modelUrl: "/assets/barbarians/models/characters/BRB_Characters_customizable.FBX",
    textureUrl: "/assets/barbarians/textures/BRB_StandardUnits_texture.tga",
    textureVariants: [
      { label: "Default", url: "/assets/barbarians/textures/BRB_StandardUnits_texture.tga" },
      { label: "Brown",   url: "/assets/barbarians/textures/BRB_Standard_Units_brown.tga" },
      ...COLOR_VARIANTS("/assets/barbarians/textures/BRB_StandardUnits_texture.tga"),
    ],
  },
  {
    id: "dwarves",
    name: "Dwarves",
    abbr: "DWF",
    color: "#b45309",
    modelUrl: "/assets/dwarves/models/characters/DWF_Characters_customizable.FBX",
    textureUrl: "/assets/dwarves/textures/DWF_Standard_Units.tga",
    textureVariants: [
      { label: "Default", url: "/assets/dwarves/textures/DWF_Standard_Units.tga" },
      { label: "Brown",   url: "/assets/dwarves/textures/DWF_Units_Brown.tga" },
      ...COLOR_VARIANTS("/assets/dwarves/textures/DWF_Standard_Units.tga"),
    ],
  },
  {
    id: "high-elves",
    name: "High Elves",
    abbr: "ELF",
    color: "#0891b2",
    modelUrl: "/assets/elves/models/characters/ELF_Characters_customizable.FBX",
    textureUrl: "/assets/elves/textures/ELF_HighElves_Texture.tga",
    textureVariants: [
      { label: "High Elves",       url: "/assets/elves/textures/ELF_HighElves_Texture.tga" },
      { label: "Dark Elves",       url: "/assets/elves/textures/ELF_DarkElves_Texture.tga" },
      { label: "Dark Blue",        url: "/assets/elves/textures/ELF_DarkElves_Blue.tga" },
      { label: "Dark Green",       url: "/assets/elves/textures/ELF_DarkElves_Green.tga" },
      { label: "Dark Red",         url: "/assets/elves/textures/ELF_DarkElves_Red.tga" },
      { label: "Wood Elves",       url: "/assets/elves/textures/ELF_WoodElves_Texture.tga" },
      { label: "Wood Brown",       url: "/assets/elves/textures/ELF_WoodElves_Brown.tga" },
      tint("/assets/elves/textures/ELF_HighElves_Texture.tga", "Purple", "8833cc"),
      tint("/assets/elves/textures/ELF_HighElves_Texture.tga", "Orange", "ee7711"),
      tint("/assets/elves/textures/ELF_HighElves_Texture.tga", "Black",  "222222"),
    ],
  },
  {
    id: "orcs",
    name: "Orcs",
    abbr: "ORC",
    color: "#15803d",
    modelUrl: "/assets/orcs/models/characters/ORC_Characters_Customizable.FBX",
    textureUrl: "/assets/orcs/textures/ORC_StandardUnits.tga",
    textureVariants: [
      { label: "Default", url: "/assets/orcs/textures/ORC_StandardUnits.tga" },
      { label: "Blue",    url: "/assets/orcs/textures/ORC_StandardUnits_blue.tga" },
      { label: "Brown",   url: "/assets/orcs/textures/ORC_StandardUnits_brown.tga" },
      { label: "Green",   url: "/assets/orcs/textures/ORC_StandardUnits_green.tga" },
      { label: "Red",     url: "/assets/orcs/textures/ORC_StandardUnits_red.tga" },
      { label: "Black",   url: "/assets/orcs/textures/ORC_StandardUnits_black.tga" },
      tint("/assets/orcs/textures/ORC_StandardUnits.tga", "Purple", "8833cc"),
      tint("/assets/orcs/textures/ORC_StandardUnits.tga", "Orange", "ee7711"),
    ],
  },
  {
    id: "undead",
    name: "Undead",
    abbr: "UD",
    color: "#7c3aed",
    modelUrl: "/assets/undead/models/characters/UD_Characters_customizable.FBX",
    textureUrl: "/assets/undead/textures/UD_Standard_Units.tga",
    textureVariants: [
      { label: "Default", url: "/assets/undead/textures/UD_Standard_Units.tga" },
      { label: "Brown",   url: "/assets/undead/textures/UD_Standard_Units_brown.tga" },
      ...COLOR_VARIANTS("/assets/undead/textures/UD_Standard_Units.tga"),
    ],
  },
  {
    id: "western-kingdoms",
    name: "W. Kingdoms",
    abbr: "WK",
    color: "#1d4ed8",
    modelUrl: "/assets/western-kingdoms/models/characters/WK_Characters_customizable.FBX",
    textureUrl: "/assets/western-kingdoms/textures/WK_Standard_Units.tga",
    textureVariants: [
      { label: "Default", url: "/assets/western-kingdoms/textures/WK_Standard_Units.tga" },
      { label: "Blue",    url: "/assets/western-kingdoms/textures/WK_StandardUnits_blue.tga" },
      { label: "Brown",   url: "/assets/western-kingdoms/textures/WK_StandardUnits_brown.tga" },
      { label: "Green",   url: "/assets/western-kingdoms/textures/WK_StandardUnits_green.tga" },
      { label: "Red",     url: "/assets/western-kingdoms/textures/WK_StandardUnits_red.tga" },
      { label: "Black",   url: "/assets/western-kingdoms/textures/WK_StandardUnits_black.tga" },
      { label: "White",   url: "/assets/western-kingdoms/textures/WK_StandardUnits_white.tga" },
      tint("/assets/western-kingdoms/textures/WK_Standard_Units.tga", "Purple", "8833cc"),
      tint("/assets/western-kingdoms/textures/WK_Standard_Units.tga", "Orange", "ee7711"),
    ],
  },
];
