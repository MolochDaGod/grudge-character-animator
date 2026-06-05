// Non-emoji icon mappings for the Character Foundry selector.
//
// The selector data (grudgeClasses.ts attribute/skill glyphs, harvest tool
// glyphs from @workspace/game-content) ships emoji placeholders that must NEVER
// be rendered. Every selector surface resolves its icon through this module so
// the UI is built entirely from lucide-react vector icons / project art.

import {
  Sparkles, Sword, Swords, Target, PawPrint, Bird, Crosshair,
  Dumbbell, Brain, Heart, HeartPulse, Shield, ShieldHalf, ShieldCheck, ShieldPlus,
  ScrollText, Zap, Wind, Flame, Megaphone, TrendingUp, Droplet, Skull, Bomb,
  ArrowDown, Eye, EyeOff, Crown, Moon, Footprints, Users, Circle, Star, Move,
  Hand, Pickaxe, Axe, Wheat, Sprout, Droplets,
  type LucideIcon,
} from "lucide-react";
import type { ClassId } from "../../types/grudgeClasses";
import type { AttributeName } from "../../types/grudgeStats";

export const CLASS_ICON: Record<ClassId, LucideIcon> = {
  mage: Sparkles,
  warrior: Swords,
  ranger: Target,
  worge: PawPrint,
};

export const ATTRIBUTE_ICON: Record<AttributeName, LucideIcon> = {
  Strength: Dumbbell,
  Intellect: Brain,
  Vitality: Heart,
  Dexterity: Target,
  Endurance: Shield,
  Wisdom: Sparkles,
  Agility: Zap,
  Tactics: ScrollText,
};

const SKILL_ICON: Record<string, LucideIcon> = {
  // Mage
  "Mana Shield": ShieldHalf, "Magic Missile": Sparkles, "Heal": HeartPulse,
  "Fireball": Flame, "Greater Heal": HeartPulse, "Lightning Chain": Zap,
  "Blink": Move, "Group Heal": Users, "Meteor": Flame, "Portal": Circle,
  "Archmage": Crown, "Reality Tear": Sparkles,
  // Warrior
  "Invulnerability": ShieldCheck, "Taunt": Megaphone, "Quick Strike": Sword,
  "Damage Surge": TrendingUp, "Guardian's Aura": ShieldPlus, "Dual Wield": Swords,
  "Shield Specialist": Shield, "Life Drain": Droplet, "Execute": Skull,
  "Double Strike": Swords, "Avatar Form": Star, "Perfect Counter": ShieldHalf,
  // Ranger
  "Precision": Crosshair, "Power Shot": Target, "Stealth Strike": Footprints,
  "Multi Shot": Target, "Shadow Step": Footprints, "Explosive Shot": Bomb,
  "Poison Blade": Skull, "Trap Mastery": Crosshair, "Rain of Arrows": ArrowDown,
  "Assassinate": Skull, "Storm of Arrows": Wind, "Shadow Master": EyeOff,
  // Worge
  "Bear Form": PawPrint, "Howl": Megaphone, "Pack Hunt": Users,
  "Feral Rage": Flame, "Alpha Call": Megaphone, "Alpha Bear": PawPrint,
  "Raptor Form": Bird, "Blood Frenzy": Heart, "Apex Predator": Eye,
  "Primal Fury": Zap, "Worg Lord": Crown, "Primal Avatar": Moon,
};

export function skillIcon(name: string): LucideIcon {
  return SKILL_ICON[name] ?? Star;
}

const HARVEST_TOOL_ICON: Record<string, LucideIcon> = {
  "tool.hand": Hand,
  "tool.pickaxe": Pickaxe,
  "tool.axe": Axe,
  "tool.sickle": Wheat,
  "tool.hoe": Sprout,
  "tool.watering_can": Droplets,
};

export function harvestToolIcon(id: string): LucideIcon {
  return HARVEST_TOOL_ICON[id] ?? Hand;
}
