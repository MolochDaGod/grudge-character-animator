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
  Megaphone,
  Castle,
  Ghost,
  RefreshCw,
  Biohazard,
  Zap,
  Dumbbell,
  Brain,
  Heart,
  BookOpen,
  Gauge,
  Flame as Torch,
  Fish,
  Waves,
  Beef,
  CookingPot,
  BookUser,
  Pickaxe,
  ChefHat,
  Wrench,
} from "lucide-react";
import { GiBowArrow } from "react-icons/gi";
import {
  bundledArtSlugForSkillId,
  legacyCdnPathForSkillId,
  type HarvestToolDef,
} from "@workspace/game-content";
import type { EquipSlotId } from "@/lib/equipmentSlots";
import { grudgeAssetUrl } from "@/lib/grudge-api/client";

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

/* ── Real harvest icons (Grudge ObjectStore PNGs) ─────────────────────────────
 * Harvest tools and resource nodes render real sprite art from the Grudge Studio
 * ObjectStore — the same CDN (`grudgeAssetUrl`) that feeds weapon/skill icons —
 * instead of lucide vector placeholders. There is no tools/nodes JSON feed, so
 * the id → icon-path map is curated here against verified, descriptively-named
 * art (the `materials`, `consumables`, `496_rpg_icons` and `sprites/ui/icons`
 * packs). Tool/node ids match @workspace/game-content. */
const HARVEST_TOOL_ICON_PATH: Record<string, string> = {
  "tool.hand": "icons/496_rpg_icons/W_Fist001.png",
  "tool.knife": "icons/496_rpg_icons/W_Dagger001.png",
  "tool.hoe": "sprites/ui/icons/icon_hoe.png",
  "tool.watering_can": "sprites/ui/icons/icon_watering_can.png",
  // Legacy game-content gathering tools (mining/woodcutting), kept resolvable.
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
const cdnIconCache = new Map<string, IconCmp>();

/** Build an IconCmp that renders a real ObjectStore PNG via an <img>. */
function cdnIcon(path: string): IconCmp {
  let cmp = cdnIconCache.get(path);
  if (!cmp) {
    const url = grudgeAssetUrl(path);
    cmp = ({ size, className, style }) => (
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

// Cache (path + fallback) → component so an <img> that 404s degrades to an
// on-theme lucide vector (never an emoji, never a broken-image box).
const cdnFallbackCache = new Map<string, IconCmp>();

/**
 * Build an IconCmp that renders a real ObjectStore PNG, falling back to a lucide
 * vector if the art 404s. Used where the CDN art is real but not guaranteed to
 * exist for every id (skill icons, mastery bonuses).
 */
function cdnIconWithFallback(path: string, Fallback: IconCmp): IconCmp {
  const fbKey =
    (Fallback as { displayName?: string }).displayName ??
    (Fallback as { name?: string }).name ??
    "fb";
  const key = `${path}|${fbKey}`;
  let cmp = cdnFallbackCache.get(key);
  if (!cmp) {
    const url = grudgeAssetUrl(path);
    cmp = ({ size = 22, className, style, color }) => {
      const [failed, setFailed] = React.useState(false);
      if (failed)
        return <Fallback size={size} className={className} style={style} color={color} />;
      return (
        <img
          src={url}
          alt=""
          aria-hidden
          draggable={false}
          className={className}
          onError={() => setFailed(true)}
          style={{
            ...(size != null ? { width: size, height: size } : null),
            objectFit: "contain",
            ...style,
          }}
        />
      );
    };
    cdnFallbackCache.set(key, cmp);
  }
  return cmp;
}

const bundledSkillCache = new Map<string, IconCmp>();

function gameBundledAssetUrl(path: string): string {
  const normalized = path.startsWith("/") ? path.slice(1) : path;
  return `${import.meta.env.BASE_URL}${normalized}`;
}

/** Build an IconCmp that renders bundled skill art, lucide fallback on error. */
function bundledSkillIcon(slug: string, Fallback: IconCmp): IconCmp {
  let cmp = bundledSkillCache.get(slug);
  if (!cmp) {
    const url = `${import.meta.env.BASE_URL}assets/skills/${slug}.png`;
    cmp = ({ size = 22, className, style, color }) => {
      const [failed, setFailed] = React.useState(false);
      if (failed)
        return <Fallback size={size} className={className} style={style} color={color} />;
      return (
        <img
          src={url}
          alt=""
          aria-hidden
          draggable={false}
          className={className}
          onError={() => setFailed(true)}
          style={{
            ...(size != null ? { width: size, height: size } : null),
            objectFit: "contain",
            ...style,
          }}
        />
      );
    };
    bundledSkillCache.set(slug, cmp);
  }
  return cmp;
}

/**
 * Weapon or class skill → icon component.
 * Priority: live feed icon → class iconPath → bundled art → legacy CDN → lucide.
 */
export function worldSkillIcon(
  id: string | null | undefined,
  label: string | null | undefined,
  feedIcon?: string | null,
  iconPath?: string | null,
  animKey?: string | null,
): IconCmp {
  const lucide = skillIconFor(label);
  const legacyPath = id ? legacyCdnPathForSkillId(id) : undefined;
  const cdnOrLucide = legacyPath ? cdnIconWithFallback(legacyPath, lucide) : lucide;

  if (feedIcon) return cdnIconWithFallback(feedIcon, cdnOrLucide);
  if (iconPath) {
    const url = gameBundledAssetUrl(iconPath);
    const ImgIcon: IconCmp = ({ size = 22, className, style }) => (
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
    return ImgIcon;
  }

  const slug = id ? bundledArtSlugForSkillId(id, animKey ?? undefined) : undefined;
  if (slug) return bundledSkillIcon(slug, cdnOrLucide);
  return cdnOrLucide;
}

/* ── Real mastery-bonus icons (/world Mastery popover + panel) ─────────────────
 * The weapons-mastery nodes are abstract stat bonuses (damage/crit/…) with no
 * icon field. Map each bonus kind to real on-theme Grudge sprite art, with the
 * semantically-perfect lucide vector as the fallback. */
const MASTERY_BONUS_ICON_PATH: Record<string, string> = {
  damage: "icons/pack/misc/Power.png",
  crit: "icons/pack/misc/Chaos.png",
  critDamage: "icons/pack/misc/Effect.png",
  attackSpeed: "icons/pack/misc/Flow.png",
  armorPen: "icons/pack/misc/Burns.png",
  lifesteal: "icons/pack/misc/Life.png",
};
const MASTERY_BONUS_LUCIDE: Record<string, IconCmp> = {
  damage: Swords,
  crit: Crosshair,
  critDamage: Zap,
  attackSpeed: Gauge,
  armorPen: Shield,
  lifesteal: Droplet,
};

/** Mastery bonus kind → real ObjectStore icon (lucide fallback). */
export function masteryBonusIcon(kind: string): IconCmp {
  const Fallback = MASTERY_BONUS_LUCIDE[kind] ?? Sparkles;
  const path = MASTERY_BONUS_ICON_PATH[kind];
  if (!path) return Fallback;
  return cdnIconWithFallback(path, Fallback);
}

/* ── Profession emblems (real Grudge profession art) ─────────────────────────
 * The 5 crafting professions render bundled hand-drawn art
 * (public/assets/professions/<id>.webp) instead of lucide placeholders. Falls
 * back to an on-theme lucide vector if the bundled art ever fails to load. */
const PROFESSION_SLUG: Record<string, string> = {
  Miner: "miner",
  Forester: "forester",
  Mystic: "mystic",
  Chef: "chef",
  Engineer: "engineer",
};
const PROFESSION_LUCIDE: Record<string, IconCmp> = {
  Miner: Pickaxe,
  Forester: Axe,
  Mystic: Sparkles,
  Chef: ChefHat,
  Engineer: Wrench,
};
const professionEmblemCache = new Map<string, IconCmp>();

/** Profession name (e.g. "Miner") → real art emblem (img), lucide fallback. */
export function professionEmblem(name: string): IconCmp {
  const slug = PROFESSION_SLUG[name];
  const Fallback = PROFESSION_LUCIDE[name] ?? Box;
  if (!slug) return Fallback;
  let cmp = professionEmblemCache.get(slug);
  if (!cmp) {
    const url = `${import.meta.env.BASE_URL}assets/professions/${slug}.webp`;
    cmp = ({ size = 24, className, style }) => {
      const [failed, setFailed] = React.useState(false);
      if (failed) return <Fallback size={size} className={className} style={style} />;
      return (
        <img
          src={url}
          alt=""
          aria-hidden
          draggable={false}
          className={className}
          onError={() => setFailed(true)}
          style={{
            ...(size != null ? { width: size, height: size } : null),
            objectFit: "contain",
            ...style,
          }}
        />
      );
    };
    professionEmblemCache.set(slug, cmp);
  }
  return cmp;
}

// Tools/nodes with no verified CDN art yet fall back to an on-theme lucide vector
// (never an emoji). Fishing art has not shipped to the ObjectStore.
const HARVEST_TOOL_LUCIDE: Record<string, IconCmp> = {
  "tool.fishingrod": Fish,
  "tool.cooker": CookingPot,
  "tool.smelter": Torch,
  "tool.allybook": BookUser,
};
const HARVEST_NODE_LUCIDE: Record<string, IconCmp> = { "node.fish": Waves, "node.hide": Beef };

// Ally Instruction Book command "books" → on-theme lucide vector (never emoji).
const ALLY_INSTRUCTION_LUCIDE: Record<string, IconCmp> = {
  "ally.harvest_wood": Axe,
  "ally.harvest_stone": Pickaxe,
  "ally.harvest_plants": Leaf,
  "ally.defend_camp": Shield,
  "ally.adventure": Footprints,
  "ally.equip_gear": Swords,
};

/** Ally instruction command → lucide icon (falls back to the book itself). */
export function allyInstructionIcon(id: string): IconCmp {
  return ALLY_INSTRUCTION_LUCIDE[id] ?? BookUser;
}

/** Harvest tool → real ObjectStore icon (no emoji, no vector placeholder). */
export function harvestToolIcon(tool: HarvestToolDef): IconCmp {
  return (
    HARVEST_TOOL_LUCIDE[tool.id] ??
    cdnIcon(HARVEST_TOOL_ICON_PATH[tool.id] ?? FALLBACK_TOOL_ICON_PATH)
  );
}

/** Harvest node → real ObjectStore icon (no emoji, no vector placeholder). */
export function harvestNodeIcon(id: string): IconCmp {
  return (
    HARVEST_NODE_LUCIDE[id] ??
    cdnIcon(HARVEST_NODE_ICON_PATH[id] ?? FALLBACK_NODE_ICON_PATH)
  );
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
