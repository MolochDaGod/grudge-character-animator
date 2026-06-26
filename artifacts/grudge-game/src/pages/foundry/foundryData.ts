import type { IconCmp } from '@/lib/itemIcons';
import { itemIconFor } from '@/lib/itemIcons';
import {
  ScrollText,
  Spool,
  PenTool,
  Bandage,
  Heart,
  FlaskConical,
  Hammer,
  Sword,
  Shirt,
  HardHat,
  Hand,
  Tent,
  Flame,
  Package,
  Anvil,
  Axe,
  Bone,
  Box,
  Shield,
  TreePine,
  Trees,
  Layers,
  Wand2,
  Sparkles,
  Snowflake,
  Beef,
  Soup,
  Cookie,
  Cog,
  Target,
  Crosshair,
  Pickaxe,
  Mountain,
  Leaf,
  Droplet,
  Gem,
  ChefHat,
  Wrench,
} from 'lucide-react';

export type Recipe = {
  id: string;
  n: string;
  prof: string;
  type: string;
  tier: number;
  icon: IconCmp;
  mats: Record<string, number>;
  desc: string;
};

export const RECIPES: Recipe[] = [
  // === T0 UNIVERSAL ===
  { id:'parchment', n:'Parchment', prof:'All', type:'Refining', tier:0, icon:ScrollText, mats:{'Plant Fiber':3}, desc:'Thin writing surface' },
  { id:'simple-thread', n:'Simple Thread', prof:'All', type:'Refining', tier:0, icon:Spool, mats:{'Plant Fiber':5}, desc:'Basic thread spun from fibers' },
  { id:'ink', n:'Ink', prof:'All', type:'Refining', tier:0, icon:PenTool, mats:{'Charcoal':1,'Water':1}, desc:'Dark writing fluid' },
  { id:'crude-bandage', n:'Crude Bandage', prof:'All', type:'Consumable', tier:0, icon:Bandage, mats:{'Torn Rag':2}, desc:'Stops bleeding, +10 HP/10s' },
  { id:'simple-bandage', n:'Simple Bandage', prof:'All', type:'Consumable', tier:0, icon:Bandage, mats:{'Simple Thread':2,'Herb':1}, desc:'+20 HP/10s' },
  { id:'minor-hp', n:'Minor Health Potion', prof:'All', type:'Consumable', tier:0, icon:Heart, mats:{'Herb':2,'Water':1}, desc:'Restores 25 HP' },
  { id:'minor-mp', n:'Minor Mana Potion', prof:'All', type:'Consumable', tier:0, icon:FlaskConical, mats:{'Arcane Dust':1,'Water':2}, desc:'Restores 25 Mana' },
  { id:'wooden-club', n:'Wooden Club', prof:'All', type:'Weapon', tier:0, icon:Hammer, mats:{'Rotted Wood':3}, desc:'Crude bludgeon, 3 DMG' },
  { id:'stone-knife', n:'Stone Knife', prof:'All', type:'Weapon', tier:0, icon:Sword, mats:{'Stone Fragments':2,'Simple Thread':1}, desc:'Sharp stone dagger, 2 DMG' },
  { id:'makeshift-spear', n:'Makeshift Spear', prof:'All', type:'Weapon', tier:0, icon:Sword, mats:{'Rotted Wood':2,'Stone Fragments':1}, desc:'Pointed stick, 4 DMG' },
  { id:'wooden-sword', n:'Wooden Sword', prof:'All', type:'Weapon', tier:0, icon:Sword, mats:{'Wood Scraps':3,'Plant Fiber':1}, desc:'Starter sword, 3 DMG' },
  { id:'tattered-shirt', n:'Tattered Shirt', prof:'All', type:'Armor', tier:0, icon:Shirt, mats:{'Torn Rag':4,'Simple Thread':2}, desc:'+1 Defense' },
  { id:'ragged-pants', n:'Ragged Pants', prof:'All', type:'Armor', tier:0, icon:Shirt, mats:{'Torn Rag':3,'Simple Thread':1}, desc:'+1 Defense' },
  { id:'scrap-helm', n:'Scrap Helm', prof:'All', type:'Armor', tier:0, icon:HardHat, mats:{'Scrap Metal':2}, desc:'+1 Defense' },
  { id:'hand-wraps', n:'Hand Wraps', prof:'All', type:'Armor', tier:0, icon:Hand, mats:{'Torn Rag':2}, desc:'+1 Defense' },
  { id:'tent', n:'Tent', prof:'All', type:'Building', tier:0, icon:Tent, mats:{'Rotted Wood':4,'Torn Rag':6,'Simple Thread':3}, desc:'Basic shelter' },
  { id:'campfire-b', n:'Campfire', prof:'All', type:'Building', tier:0, icon:Flame, mats:{'Stone Fragments':5,'Rotted Wood':3}, desc:'Cooking & light' },
  { id:'storage-chest', n:'Storage Chest', prof:'All', type:'Building', tier:0, icon:Package, mats:{'Rotted Wood':5,'Scrap Metal':1}, desc:'Item storage' },

  // === MINER T0 ===
  { id:'smelt-scrap', n:'Smelt Scrap Metal', prof:'Miner', type:'Refining', tier:0, icon:Anvil, mats:{'Junk Ore':3}, desc:'Salvage metal from junk' },
  { id:'broken-blade', n:'Broken Blade', prof:'Miner', type:'Weapon', tier:0, icon:Sword, mats:{'Scrap Metal':3,'Simple Thread':1}, desc:'Crude forged blade, 5 DMG' },
  { id:'rusty-mace', n:'Rusty Mace', prof:'Miner', type:'Weapon', tier:0, icon:Hammer, mats:{'Scrap Metal':2,'Rotted Wood':1}, desc:'Heavy bludgeon, 6 DMG' },
  { id:'stone-hatchet', n:'Stone Hatchet', prof:'Miner', type:'Weapon', tier:0, icon:Axe, mats:{'Stone Fragments':2,'Wood Scraps':1,'Plant Fiber':1}, desc:'Stone axe, 5 DMG' },
  { id:'bone-sword', n:'Sharpened Bone Blade', prof:'Miner', type:'Weapon', tier:0, icon:Bone, mats:{'Animal Bone':2,'Plant Fiber':1}, desc:'Bone sword, 4 DMG' },

  // === MINER T1 ===
  { id:'copper-ingot', n:'Copper Ingot', prof:'Miner', type:'Refining', tier:1, icon:Box, mats:{'Copper Ore':3}, desc:'Refined copper bar' },
  { id:'iron-ingot', n:'Iron Ingot', prof:'Miner', type:'Refining', tier:1, icon:Box, mats:{'Iron Ore':3}, desc:'Refined iron bar' },
  { id:'bloodfeud-blade', n:'Bloodfeud Blade', prof:'Miner', type:'Weapon', tier:1, icon:Sword, mats:{'Copper Ingot':3,'Wooden Sword':1,'Simple Thread':2}, desc:'T1 Sword · 12 DMG · Bloodfeud set' },
  { id:'gorehowl', n:'Gorehowl', prof:'Miner', type:'Weapon', tier:1, icon:Axe, mats:{'Iron Ingot':2,'Stone Hatchet':1,'Animal Hide':1}, desc:'T1 Axe · 14 DMG · Gore set' },
  { id:'grudgehammer', n:'Grudgehammer', prof:'Miner', type:'Weapon', tier:1, icon:Hammer, mats:{'Iron Ingot':3,'Rusty Mace':1}, desc:'T1 Hammer · 16 DMG' },
  { id:'bloodshiv', n:'Bloodshiv', prof:'Miner', type:'Weapon', tier:1, icon:Sword, mats:{'Copper Ingot':2,'Stone Knife':1}, desc:'T1 Dagger · 8 DMG · Fast' },
  { id:'iron-helm', n:'Iron Helm', prof:'Miner', type:'Armor', tier:1, icon:HardHat, mats:{'Iron Ingot':2,'Scrap Helm':1}, desc:'+5 Def · Metal' },
  { id:'iron-chest', n:'Iron Chestplate', prof:'Miner', type:'Armor', tier:1, icon:Shield, mats:{'Iron Ingot':4,'Tattered Shirt':1}, desc:'+8 Def · Metal' },

  // === FORESTER T0 ===
  { id:'rough-plank', n:'Rough Plank', prof:'Forester', type:'Refining', tier:0, icon:TreePine, mats:{'Rotted Wood':2}, desc:'Crude wooden plank' },
  { id:'shortbow', n:'Shortbow', prof:'Forester', type:'Weapon', tier:0, icon:itemIconFor('bow'), mats:{'Wood Scraps':3,'Plant Fiber':2}, desc:'Basic bow, 4 DMG' },
  { id:'crude-leather', n:'Crude Leather', prof:'Forester', type:'Refining', tier:0, icon:Layers, mats:{'Animal Hide':2}, desc:'Tanned hide piece' },
  { id:'leather-vest', n:'Leather Vest', prof:'Forester', type:'Armor', tier:0, icon:Shirt, mats:{'Crude Leather':3,'Simple Thread':2}, desc:'+2 Def · Leather' },
  // === FORESTER T1 ===
  { id:'pine-plank', n:'Pine Plank', prof:'Forester', type:'Refining', tier:1, icon:TreePine, mats:{'Pine Log':2}, desc:'Refined pine wood' },
  { id:'oak-plank', n:'Oak Plank', prof:'Forester', type:'Refining', tier:1, icon:Trees, mats:{'Oak Log':2}, desc:'Strong oak plank' },
  { id:'wraithbone-bow', n:'Wraithbone Bow', prof:'Forester', type:'Weapon', tier:1, icon:itemIconFor('bow'), mats:{'Pine Plank':2,'Shortbow':1,'Simple Thread':3}, desc:'T1 Bow · 11 DMG · Spectral' },
  { id:'hardened-leather', n:'Hardened Leather', prof:'Forester', type:'Refining', tier:1, icon:Layers, mats:{'Crude Leather':2,'Pine Plank':1}, desc:'Treated leather' },
  { id:'leather-armor-t1', n:'Ranger Leathers', prof:'Forester', type:'Armor', tier:1, icon:Shirt, mats:{'Hardened Leather':4,'Simple Thread':2}, desc:'+6 Def · +2 Agi' },

  // === MYSTIC T0 ===
  { id:'raw-essence', n:'Raw Essence', prof:'Mystic', type:'Refining', tier:0, icon:Sparkles, mats:{'Arcane Dust':2,'Water':1}, desc:'Unrefined magical energy' },
  { id:'crude-staff', n:'Crude Staff', prof:'Mystic', type:'Weapon', tier:0, icon:Wand2, mats:{'Rotted Wood':3,'Raw Essence':1}, desc:'Basic staff, 3 DMG + 5 SP' },
  { id:'linen-cloth', n:'Linen Cloth', prof:'Mystic', type:'Refining', tier:0, icon:Spool, mats:{'Plant Fiber':4}, desc:'Rough woven cloth' },
  { id:'acolyte-robe', n:'Acolyte Robe', prof:'Mystic', type:'Armor', tier:0, icon:Shirt, mats:{'Linen Cloth':3,'Simple Thread':2}, desc:'+1 Def · +3 SP' },
  // === MYSTIC T1 ===
  { id:'minor-essence', n:'Minor Essence', prof:'Mystic', type:'Refining', tier:1, icon:Sparkles, mats:{'Raw Essence':3}, desc:'Concentrated magical energy' },
  { id:'emberwrath', n:'Emberwrath', prof:'Mystic', type:'Weapon', tier:1, icon:Flame, mats:{'Crude Staff':1,'Minor Essence':2,'Copper Ingot':1}, desc:'T1 Fire Staff · 10 DMG + 15 SP' },
  { id:'frostbite-staff', n:'Frostbite', prof:'Mystic', type:'Weapon', tier:1, icon:Snowflake, mats:{'Crude Staff':1,'Minor Essence':2,'Water':3}, desc:'T1 Frost Staff · 9 DMG + 18 SP' },
  { id:'silk-robe', n:'Mystic Silks', prof:'Mystic', type:'Armor', tier:1, icon:Shirt, mats:{'Linen Cloth':4,'Minor Essence':1,'Simple Thread':3}, desc:'+3 Def · +8 SP' },

  // === CHEF T0 ===
  { id:'charred-meat', n:'Charred Meat', prof:'Chef', type:'Consumable', tier:0, icon:Beef, mats:{'Raw Meat':1}, desc:'+15 HP · Basic food' },
  { id:'herb-soup', n:'Herb Soup', prof:'Chef', type:'Consumable', tier:0, icon:Soup, mats:{'Wild Herbs':2,'Water':2}, desc:'+20 HP · +5 MP' },
  { id:'trail-mix', n:'Trail Mix', prof:'Chef', type:'Consumable', tier:0, icon:Cookie, mats:{'Wild Herbs':1,'Plant Fiber':2}, desc:'+10 Stamina regen' },
  // === CHEF T1 ===
  { id:'seasoned-steak', n:'Seasoned Steak', prof:'Chef', type:'Consumable', tier:1, icon:Beef, mats:{'Raw Meat':2,'Wild Herbs':1,'Charred Meat':1}, desc:'+40 HP · +5 STR buff 5min' },
  { id:'mana-stew', n:'Mana Stew', prof:'Chef', type:'Consumable', tier:1, icon:Soup, mats:{'Wild Herbs':3,'Water':2,'Arcane Dust':1}, desc:'+30 MP · +5 INT buff 5min' },
  { id:'hp-potion-t1', n:'Health Potion', prof:'Chef', type:'Consumable', tier:1, icon:Heart, mats:{'Herb':3,'Water':2,'Minor Health Potion':1}, desc:'Restores 75 HP' },
  { id:'mp-potion-t1', n:'Mana Potion', prof:'Chef', type:'Consumable', tier:1, icon:FlaskConical, mats:{'Arcane Dust':2,'Water':3,'Minor Mana Potion':1}, desc:'Restores 75 MP' },

  // === ENGINEER T0 ===
  { id:'crude-parts', n:'Crude Mechanism', prof:'Engineer', type:'Refining', tier:0, icon:Cog, mats:{'Scrap Metal':2,'Stone Fragments':1}, desc:'Basic mechanical parts' },
  { id:'slingshot', n:'Slingshot', prof:'Engineer', type:'Weapon', tier:0, icon:Target, mats:{'Wood Scraps':2,'Leather Scraps':2}, desc:'Ranged weapon, 3 DMG' },
  { id:'bear-trap', n:'Bear Trap', prof:'Engineer', type:'Utility', tier:0, icon:Crosshair, mats:{'Scrap Metal':3,'Crude Mechanism':1}, desc:'Immobilize target 3s' },
  // === ENGINEER T1 ===
  { id:'gears', n:'Precision Gears', prof:'Engineer', type:'Refining', tier:1, icon:Cog, mats:{'Copper Ingot':2,'Crude Mechanism':1}, desc:'Refined mechanical parts' },
  { id:'shadowflight', n:'Shadowflight Crossbow', prof:'Engineer', type:'Weapon', tier:1, icon:itemIconFor('crossbow'), mats:{'Pine Plank':2,'Precision Gears':2,'Slingshot':1}, desc:'T1 Crossbow · 13 DMG' },
  { id:'bloodcannon', n:'Bloodcannon', prof:'Engineer', type:'Weapon', tier:1, icon:Crosshair, mats:{'Iron Ingot':3,'Precision Gears':2,'Crude Mechanism':1}, desc:'T1 Gun · 15 DMG · Slow' },
  { id:'spike-trap', n:'Spike Trap', prof:'Engineer', type:'Utility', tier:1, icon:Crosshair, mats:{'Iron Ingot':2,'Precision Gears':1,'Bear Trap':1}, desc:'25 DMG + Bleed' },
];

export const RECIPE_OUTPUT_MAP: Record<string, string> = {};
RECIPES.forEach(r => { RECIPE_OUTPUT_MAP[r.n] = r.id; });

/** Raw gathering / refined material name -> lucide icon component. */
export const RESOURCE_ICONS: Record<string, IconCmp> = {
  'Wood Scraps':TreePine,'Stone Fragments':Mountain,'Plant Fiber':Leaf,'Animal Hide':Layers,
  'Animal Bone':Bone,'Raw Meat':Beef,'Wild Herbs':Leaf,'Water':Droplet,
  'Junk Ore':Pickaxe,'Scrap Metal':Box,'Torn Rag':Spool,'Leather Scraps':Layers,
  'Charcoal':Flame,'Rotted Wood':TreePine,'Copper Ore':Gem,'Iron Ore':Gem,
  'Pine Log':TreePine,'Oak Log':Trees,'Arcane Dust':Sparkles,'Herb':Leaf,
  'Simple Thread':Spool,'Crude Leather':Layers,'Raw Essence':Sparkles,'Linen Cloth':Spool,
  'Crude Mechanism':Cog,'Rough Plank':TreePine,'Pine Plank':TreePine,'Oak Plank':Trees,
  'Copper Ingot':Box,'Iron Ingot':Box,'Hardened Leather':Layers,
  'Minor Essence':Sparkles,'Precision Gears':Cog,'Parchment':ScrollText,'Ink':PenTool,
};

const RECIPE_ICON_BY_NAME: Record<string, IconCmp> = {};
RECIPES.forEach(r => { RECIPE_ICON_BY_NAME[r.n] = r.icon; });

/** Resolve an icon for any inventory entry (resource first, then crafted item). */
export function resourceIcon(name: string): IconCmp {
  return RESOURCE_ICONS[name] || RECIPE_ICON_BY_NAME[name] || itemIconFor(name);
}

/** Profession name -> lucide icon component. */
export const PROFESSION_ICONS: Record<string, IconCmp> = {
  Miner: Pickaxe,
  Forester: Axe,
  Mystic: Sparkles,
  Chef: ChefHat,
  Engineer: Wrench,
};

export function professionIcon(name: string): IconCmp {
  return PROFESSION_ICONS[name] || Cog;
}
