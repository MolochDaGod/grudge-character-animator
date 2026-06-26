// Non-emoji icon mappings for the Character Foundry selector.
//
// The selector data (grudgeClasses.ts attribute/skill glyphs, harvest tool
// glyphs from @workspace/game-content) ships emoji placeholders that must NEVER
// be rendered. Every selector surface resolves its icon through this module so
// the UI is built entirely from lucide-react vector icons / project art.

import type { ComponentType, CSSProperties } from "react";
import {
  Sparkles, Sword, Swords, Target, PawPrint, Bird, Crosshair,
  Dumbbell, Brain, Heart, HeartPulse, Shield, ShieldHalf, ShieldCheck, ShieldPlus,
  ScrollText, Zap, Wind, Flame, Megaphone, TrendingUp, Droplet, Skull, Bomb,
  ArrowDown, Eye, EyeOff, Crown, Moon, Footprints, Users, Circle, Star, Move,
  Fish, Waves, Beef, CookingPot, BookUser,
  type LucideIcon,
} from "lucide-react";
import type { ClassId } from "../../types/grudgeClasses";
import type { AttributeName } from "../../types/grudgeStats";

// A structural icon type that accepts both lucide-react vector components and
// the <img>-based CDN icon components used for harvest tools/nodes.
export type SelectorIcon = ComponentType<{
  className?: string;
  style?: CSSProperties;
  size?: number | string;
}>;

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

/* ── Real harvest icons (Grudge ObjectStore PNGs) ─────────────────────────────
 * Harvest tools and resource nodes render real sprite art from the Grudge Studio
 * ObjectStore (GitHub Pages, no auth) — the same CDN the game artifact uses for
 * weapon/skill icons — instead of lucide/react-icons vector placeholders. There
 * is no tools/nodes JSON feed, so the id → icon-path map is curated here against
 * verified, descriptively-named art. Tool/node ids match @workspace/game-content;
 * this map is kept in lockstep with the grudge-game copy. */
const GRUDGE_ASSET_BASE = "https://molochdagod.github.io/ObjectStore";

/** Resolve an ObjectStore-relative icon path to an absolute URL. */
function grudgeAssetUrl(path: string): string {
  return `${GRUDGE_ASSET_BASE}/${path.replace(/^\//, "")}`;
}

const HARVEST_TOOL_ICON_PATH: Record<string, string> = {
  "tool.hand": "icons/496_rpg_icons/W_Fist001.png",
  "tool.knife": "icons/496_rpg_icons/W_Dagger001.png",
  "tool.hoe": "sprites/ui/icons/icon_hoe.png",
  "tool.watering_can": "sprites/ui/icons/icon_watering_can.png",
  // legacy game-content gathering tools (mining/woodcutting), kept resolvable
  "tool.pickaxe": "sprites/ui/icons/icon_pickaxe.png",
  "tool.axe": "icons/496_rpg_icons/W_Axe001.png",
  "tool.sickle": "sprites/ui/icons/icon_sickle.png",
};

const HARVEST_NODE_ICON_PATH: Record<string, string> = {
  "node.ore": "icons/materials/copper-ore.png",
  "node.stone": "icons/496_rpg_icons/I_Rock01.png",
  "node.crystal": "icons/materials/flawless-gem.png",
  "node.tree": "icons/materials/oak-log.png",
  "node.deadwood": "icons/materials/driftwood-log.png",
  "node.fiber": "icons/materials/cotton-thread.png",
  "node.herb": "icons/consumables/herb_herb_leaf.png",
  "node.crop": "icons/496_rpg_icons/I_C_Carrot.png",
  "node.soil": "sprites/ui/icons/icon_seeds.png",
};

const FALLBACK_TOOL_ICON_PATH = "icons/496_rpg_icons/W_Fist001.png";
const FALLBACK_NODE_ICON_PATH = "icons/496_rpg_icons/I_Leaf.png";

// Cache one component instance per CDN path so re-resolving on every render
// returns a stable identity (no <img> remount / reflow flicker).
const cdnIconCache = new Map<string, SelectorIcon>();

/** Build a SelectorIcon that renders a real ObjectStore PNG via an <img>. */
function cdnIcon(path: string): SelectorIcon {
  let cmp = cdnIconCache.get(path);
  if (!cmp) {
    const url = grudgeAssetUrl(path);
    cmp = ({ className, style, size }) => (
      <img
        src={url}
        alt=""
        aria-hidden
        draggable={false}
        className={className}
        style={{
          ...(size != null ? { width: size, height: size } : null),
          objectFit: "contain",
          ...style,
        }}
      />
    );
    cdnIconCache.set(path, cmp);
  }
  return cmp;
}

// Tools/nodes with no verified CDN art yet fall back to an on-theme lucide vector
// (never an emoji). Fishing art has not shipped to the ObjectStore.
const HARVEST_TOOL_LUCIDE: Record<string, SelectorIcon> = {
  "tool.fishingrod": Fish,
  "tool.cooker": CookingPot,
  "tool.smelter": Flame,
  "tool.allybook": BookUser,
};
const HARVEST_NODE_LUCIDE: Record<string, SelectorIcon> = { "node.fish": Waves, "node.hide": Beef };

export function harvestToolIcon(id: string): SelectorIcon {
  return HARVEST_TOOL_LUCIDE[id] ?? cdnIcon(HARVEST_TOOL_ICON_PATH[id] ?? FALLBACK_TOOL_ICON_PATH);
}

export function harvestNodeIcon(id: string): SelectorIcon {
  return HARVEST_NODE_LUCIDE[id] ?? cdnIcon(HARVEST_NODE_ICON_PATH[id] ?? FALLBACK_NODE_ICON_PATH);
}
