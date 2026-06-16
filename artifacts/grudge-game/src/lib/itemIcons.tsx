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
import { type HarvestToolDef } from "@workspace/game-content";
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

/* ── Real weapon-skill icons (/world action bar) ──────────────────────────────
 * The /world action bar binds game-content weapon-skill nodes (offline, no icon
 * field) to hotkeys. We surface the SAME real Grudge ObjectStore sprite art the
 * Spell Book skill tree shows, curated per node id against verified-resolving
 * art, with an on-theme lucide fallback if a path ever 404s. Node ids match
 * @workspace/game-content WEAPON_SKILL_TREES + the unarmed/throw clip keys. */
const WORLD_SKILL_ICON_PATH: Record<string, string> = {
  "sword.slash": "icons/pack/misc/Slash_07.png",
  "sword.dash": "icons/pack/misc/Flow.png",
  "sword.finisher": "icons/pack/misc/Chaos.png",
  "axe.chop": "icons/pack/weapons/Axe_01.png",
  "axe.rend": "icons/pack/misc/Burns.png",
  "hammer.smash": "icons/pack/weapons/Hammer_01.png",
  "hammer.quake": "icons/pack/misc/Effect.png",
  "spear.thrust": "icons/pack/weapons/Spear_01.png",
  "spear.sweep": "icons/pack/misc/Power.png",
  "staff.bolt": "icons/pack/misc/fire_05.png",
  "staff.nova": "icons/pack/misc/frozen.png",
  "bow.shot": "icons/pack/weapons/Bow_01.png",
  "bow.volley": "icons/pack/misc/Effect.png",
  "dagger.stab": "icons/pack/misc/smoke.png",
  "dagger.backstab": "icons/pack/misc/smoke.png",
  "mace.bash": "icons/pack/misc/Power.png",
  "shield.bash": "icons/pack/weapons/shield_01.png",
  "shield.dash": "icons/pack/weapons/shield_01.png",
  // Unarmed / throw clip keys (id == animKey for the unarmed loadout).
  unarmed_hook: "icons/pack/misc/Power.png",
  unarmed_uppercut: "icons/pack/misc/Chaos.png",
  unarmed_spin: "icons/pack/misc/Effect.png",
  throw_overhand: "icons/pack/misc/Flow.png",
};

/* ── Bundled hand-drawn weapon-skill art (first-party) ───────────────────────
 * Real painterly skill icons shipped in `public/assets/skills/<slug>.png` (same
 * bundle-and-fallback pattern as profession emblems). These take priority over
 * the CDN map above; they degrade to an on-theme lucide vector if the bundled
 * art ever fails to load. Slugs map to WEAPON_SKILL_TREES node ids. */
const WORLD_SKILL_ART_SLUG: Record<string, string> = {
  "sword.slash": "sword-slash",
  "sword.dash": "sword-dash",
  "sword.finisher": "sword-finisher",
  "axe.chop": "axe-chop",
  "axe.rend": "axe-rend",
  "hammer.smash": "hammer-smash",
  "hammer.quake": "hammer-quake",
  "spear.thrust": "spear-thrust",
  "dagger.stab": "dagger-stab",
  "bow.shot": "bow-shot",
  "bow.volley": "bow-volley",
  "shield.bash": "shield-bash",
  "shield.dash": "shield-dash",
  unarmed_uppercut: "unarmed-uppercut",
};

const bundledSkillCache = new Map<string, IconCmp>();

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

/** Weapon-skill node → real icon: bundled art → CDN art → lucide (by label). */
export function worldSkillIcon(
  id: string | null | undefined,
  label: string | null | undefined,
): IconCmp {
  const lucide = skillIconFor(label);
  // CDN art → lucide (the established secondary chain).
  const path = id ? WORLD_SKILL_ICON_PATH[id] : undefined;
  const cdnOrLucide = path ? cdnIconWithFallback(path, lucide) : lucide;
  // Bundled first-party art takes priority; on load failure it degrades through
  // the CDN art (if any) and finally the lucide vector.
  const slug = id ? WORLD_SKILL_ART_SLUG[id] : undefined;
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
