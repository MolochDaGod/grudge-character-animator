import React from "react";
import {
  Sword,
  Swords,
  Shield,
  Wand2,
  Axe,
  Hammer,
  Target,
  Crosshair,
  FlaskConical,
  Drumstick,
  Gem,
  Box,
  ScrollText,
  Map as MapIcon,
  Crown,
  Skull,
  Footprints,
  Hand,
  Shirt,
  HardHat,
  Sparkles,
  Flame,
  Snowflake,
  Wind,
  Leaf,
  Feather,
  Eye,
  Droplet,
  Pickaxe,
  Wheat,
  Shovel,
  Droplets,
  Gem as GemNode,
  Mountain,
  TreePine,
  Sprout,
  Megaphone,
  Castle,
  Ghost,
  RefreshCw,
  Biohazard,
  Zap,
  Wrench,
  Dumbbell,
  Brain,
  Heart,
  BookOpen,
  Gauge,
  Flame as Torch,
} from "lucide-react";
import { GiBowArrow, GiCurvyKnife } from "react-icons/gi";
import { BARE_HAND_TOOL, type HarvestToolDef } from "@workspace/game-content";
import type { EquipSlotId } from "@/lib/equipmentSlots";

/* ============================================================================
 * Non-emoji icon resolver.
 *
 * The legacy data (PanelData.ts) referenced emoji glyphs and dead CDN icon
 * paths (`icons/weapons/Sword_12.png` etc. — there is no such art). This module
 * maps an item / skill / slot name to a real lucide-react (or react-icons)
 * vector icon so the rendered UI never shows an emoji or a broken image.
 * ========================================================================== */

export type IconCmp = React.ComponentType<{
  size?: number | string;
  className?: string;
  color?: string;
  style?: React.CSSProperties;
}>;

type Rule = [RegExp, IconCmp];

// Order matters — first matching keyword wins.
const ITEM_RULES: Rule[] = [
  [/bow|shadowflight|skullpiercer|crossbow|arrow/, GiBowArrow as IconCmp],
  [/glacial|frost|ice|glaci/, Snowflake],
  [/ember|fire|flame|blaze|emberwrath/, Flame],
  [/staff|spire|wand|scepter|rod/, Wand2],
  [/axe|gorehowl|cleav|hatchet/, Axe],
  [/hammer|maul|mace/, Hammer],
  [/blade|sword|wraith|bloodfeud|bloodforged|saber|dagger/, Sword],
  [/shield|bulwark|aegis|ward(?!stone)|block/, Shield],
  [/helm|helmet|hood|crown(?!)|war helm/, HardHat],
  [/cuirass|chest|vest|plate(?!s)|armor|cloak|back/, Shirt],
  [/grip|glove|gauntlet/, Hand],
  [/greave|boot|march|tracker|feet/, Footprints],
  [/tonic|potion|flask|vial|elixir|acid/, FlaskConical],
  [/ration|food|meat|bread/, Drumstick],
  [/ingot|steel|iron|metal|bar/, Box],
  [/crystal|gem|shard|core|stone|jewel|amulet|medallion|ring|charm|sigil(?!)/, Gem],
  [/rune|wardstone/, Gem],
  [/ledger|scroll|tome|book|note/, ScrollText],
  [/map|fragment/, MapIcon],
  [/torch|lantern/, Torch],
  [/flare|bomb|smoke|signal/, Sparkles],
  [/feather|quill|plume/, Feather],
];

const SKILL_RULES: Rule[] = [
  [/power strike|strike|slash|swing/, Sword],
  [/cleave|whirl|sweep/, Swords],
  [/shield bash|bash|guard|defend/, Shield],
  [/war cry|cry|shout|roar|howl/, Megaphone],
  [/berserk|rage|fury|frenzy/, Flame],
  [/execute|finish|behead/, Skull],
  [/parry|riposte|counter/, RefreshCw],
  [/rend|bleed|gore|blood/, Droplet],
  [/unbreakable|fortress|bulwark|stalwart/, Castle],
  [/multi-?shot|volley|barrage|rapid/, GiBowArrow as IconCmp],
  [/shadow|stealth|vanish|step|camou/, Ghost],
  [/poison|venom|toxic|plague/, Biohazard],
  [/eagle|eye|sight|aim|deadeye/, Eye],
  [/wind|gust|dash|speed/, Wind],
  [/leaf|nature|thorn|root/, Leaf],
  [/acid|spit|splash/, FlaskConical],
  [/slam|smash|crush|quake/, Hammer],
  [/split|spark|bolt|shock|chain/, Zap],
  [/frost|ice|chill|freeze/, Snowflake],
  [/fire|flame|burn|ember|scorch/, Flame],
  [/arrow|shot|pierce|snipe/, Target],
  [/crown|king|royal|deadeye/, Crown],
];

function resolve(name: string | null | undefined, rules: Rule[], fallback: IconCmp): IconCmp {
  const k = (name ?? "").toLowerCase();
  for (const [re, cmp] of rules) {
    if (re.test(k)) return cmp;
  }
  return fallback;
}

export function itemIconFor(name: string | null | undefined): IconCmp {
  return resolve(name, ITEM_RULES, Box);
}

export function skillIconFor(name: string | null | undefined): IconCmp {
  return resolve(name, SKILL_RULES, Sparkles);
}

/** Equip-slot fallback icon (shown when a slot is empty). */
export const SLOT_ICON: Record<EquipSlotId, IconCmp> = {
  mainhand: Sword,
  offhand: Shield,
  helm: HardHat,
  shoulder: Shirt,
  chest: Shirt,
  hands: Hand,
  back: Shirt,
  neck: Gem,
  legs: Footprints,
  feet: Footprints,
  ring: Gem,
  relic: Sparkles,
};

/** Attribute → lucide icon fallback (used when the .webp art fails to load). */
export const ATTR_FALLBACK_ICON: Record<string, IconCmp> = {
  Strength: Dumbbell,
  Intellect: Brain,
  Vitality: Heart,
  Dexterity: Crosshair,
  Endurance: Shield,
  Wisdom: BookOpen,
  Agility: Wind,
  Tactics: Gauge,
};

/** Harvest tool → lucide icon (no emoji). */
export function harvestToolIcon(tool: HarvestToolDef): IconCmp {
  if (tool.id === BARE_HAND_TOOL.id) return Hand;
  switch (tool.id) {
    case "tool.knife":
      return GiCurvyKnife as IconCmp;
    case "tool.pickaxe":
      return Pickaxe;
    case "tool.axe":
      return Axe;
    case "tool.sickle":
      return Wheat;
    case "tool.hoe":
      return Shovel;
    case "tool.watering_can":
      return Droplets;
    default:
      return Wrench;
  }
}

const HARVEST_NODE_ICON: Record<string, IconCmp> = {
  "node.ore": GemNode,
  "node.stone": Mountain,
  "node.crystal": Sparkles,
  "node.tree": TreePine,
  "node.deadwood": Axe,
  "node.fiber": Leaf,
  "node.herb": Sprout,
  "node.crop": Wheat,
  "node.soil": Shovel,
};

/** Harvest node → lucide icon (no emoji). */
export function harvestNodeIcon(id: string): IconCmp {
  return HARVEST_NODE_ICON[id] ?? Sprout;
}

/** Convenience component for rendering an item icon by name. */
export function ItemIcon({
  name,
  size = 22,
  className,
  color,
}: {
  name: string | null | undefined;
  size?: number;
  className?: string;
  color?: string;
}) {
  const Cmp = itemIconFor(name);
  return <Cmp size={size} className={className} color={color} />;
}

/** Convenience component for rendering a skill icon by name. */
export function SkillIcon({
  name,
  size = 22,
  className,
  color,
}: {
  name: string | null | undefined;
  size?: number;
  className?: string;
  color?: string;
}) {
  const Cmp = skillIconFor(name);
  return <Cmp size={size} className={className} color={color} />;
}

export { Crosshair };
