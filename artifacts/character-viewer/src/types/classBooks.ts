/**
 * Class Grimoire pages — same Shift+1/2/3 + keys 1–5 as Worge animal forms.
 * Warrior / ranger / mage / priest stay on the Toon kit (humanoid: true).
 * Skill ids + animKeys come from game-content CLASS_SKILL_META — no second tree.
 */
import { CLASS_SKILL_META } from "@workspace/game-content";
import { uiAssetUrl } from "../config/assets";
import type { FormAbility, FormConfig, FormId, FormRole } from "./forms";

export type ClassBookId = "worge" | "warrior" | "ranger" | "mage" | "priest" | "verduror";

const emblem = (id: string) => uiAssetUrl(`/assets/class-emblems/${id}.webp`);

function ability(
  key: number,
  skillId: string,
  name: string,
  icon: string,
  effect: FormAbility["effect"],
  desc: string,
): FormAbility {
  const meta = CLASS_SKILL_META[skillId];
  return {
    key,
    name,
    icon,
    clipKey: "",
    animKey: meta?.animKey,
    skillId,
    effect,
    desc,
  };
}

function page(
  id: FormId,
  label: string,
  role: FormRole,
  blurb: string,
  classEmblem: string,
  accent: string,
  abilities: FormAbility[],
  passives: FormConfig["passives"],
): FormConfig {
  return {
    id,
    label,
    role,
    blurb,
    modelUrl: "",
    emblem: classEmblem,
    accent,
    idleClip: "",
    walkClip: "",
    runClip: "",
    abilities,
    passives,
    humanoid: true,
  };
}

const WAR = emblem("warrior");
const RAN = emblem("ranger");
const MAG = emblem("mage");
const PRI = emblem("mage");

export const HUMANOID_FORMS: Record<string, FormConfig> = {
  warrior_tank: page(
    "warrior_tank",
    "Guardian",
    "tank",
    "Tank — hold the line, taunt, and cover allies.",
    WAR,
    "#ef4444",
    [
      ability(1, "warrior.warbound", "Warbound", "Shield", "armor", "Plate discipline. F on avatar."),
      ability(2, "warrior.taunt", "Taunt", "Megaphone", "taunt", "Force foes onto you."),
      ability(3, "warrior.guardian-s-aura", "Guardian Aura", "HeartPulse", "heal", "Party defense aura."),
      ability(4, "warrior.shield-specialist", "Shield Wall", "ShieldHalf", "armor", "Block and defense."),
      ability(5, "warrior.perfect-counter", "Counter", "Anchor", "counter", "Riposte incoming hits."),
    ],
    [
      { name: "Iron Line", icon: "Shield", desc: "Threat and block define the spec." },
      { name: "Cover", icon: "HeartPulse", desc: "Allies behind you take less." },
    ],
  ),
  warrior_fury: page(
    "warrior_fury",
    "Fury",
    "dps",
    "DPS — speed, dual strikes, and surge windows.",
    WAR,
    "#f97316",
    [
      ability(1, "warrior.quick-strike", "Quick Strike", "Swords", "impact", "Fast melee hit."),
      ability(2, "warrior.damage-surge", "Damage Surge", "Flame", "charge", "+25% damage window."),
      ability(3, "warrior.dual-wield", "Dual Wield", "Swords", "bleed", "Two-weapon flurry."),
      ability(4, "warrior.double-strike", "Double Strike", "Zap", "impact", "Two consecutive hits."),
      ability(5, "warrior.avatar-form", "Avatar", "Sparkles", "roar", "All-stats burst."),
    ],
    [
      { name: "Bloodlust", icon: "Flame", desc: "Attack speed climbs in combat." },
      { name: "Reckless", icon: "Swords", desc: "Trade defense for damage." },
    ],
  ),
  warrior_arms: page(
    "warrior_arms",
    "Arms",
    "dps",
    "DPS — execute, drain, and finish wounded foes.",
    WAR,
    "#b91c1c",
    [
      ability(1, "warrior.life-drain", "Life Drain", "Droplets", "heal", "Heal from damage dealt."),
      ability(2, "warrior.execute", "Execute", "Axe", "impact", "Bonus vs low HP."),
      ability(3, "warrior.quick-strike", "Strike", "Swords", "impact", "Opener slash."),
      ability(4, "warrior.double-strike", "Cleave", "Hammer", "impact", "Wide follow-up."),
      ability(5, "warrior.avatar-form", "War Form", "Sparkles", "roar", "Size and power surge."),
    ],
    [
      { name: "Finisher", icon: "Axe", desc: "Execute windows hit harder." },
      { name: "Veteran", icon: "Anchor", desc: "Steady damage, no glass cannon." },
    ],
  ),
  ranger_hunter: page(
    "ranger_hunter",
    "Hunter",
    "dps",
    "Ranged — precision, volley, and explosive shot.",
    RAN,
    "#10b981",
    [
      ability(1, "ranger.trail-log", "Trail Log", "Crosshair", "impact", "Mark the trail. F on avatar."),
      ability(2, "ranger.power-shot", "Power Shot", "Swords", "impact", "Heavy draw."),
      ability(3, "ranger.multi-shot", "Multi-Shot", "Wind", "dash", "Fan of arrows."),
      ability(4, "ranger.explosive-shot", "Explosive Shot", "Flame", "impact", "Arrow that bursts."),
      ability(5, "ranger.rain-of-arrows", "Rain of Arrows", "ArrowUp", "leap", "Area volley."),
    ],
    [
      { name: "Keen Eye", icon: "Crosshair", desc: "Range and crit from stillness." },
      { name: "Quiver", icon: "Wind", desc: "Volleys cost less stamina." },
    ],
  ),
  ranger_scout: page(
    "ranger_scout",
    "Scout",
    "travel",
    "Stealth — vanish, poison, and assassinate.",
    RAN,
    "#15803d",
    [
      ability(1, "ranger.stealth-strike", "Stealth Strike", "Footprints", "dodge", "Open from concealment."),
      ability(2, "ranger.shadow-step", "Shadow Step", "Wind", "dash", "Short vanish step."),
      ability(3, "ranger.poison-blade", "Poison Blade", "Droplets", "bleed", "Apply poison."),
      ability(4, "ranger.assassinate", "Assassinate", "Swords", "impact", "Execute from stealth."),
      ability(5, "ranger.shadow-master", "Shadow Master", "Sparkles", "dodge", "Stealth duration."),
    ],
    [
      { name: "Camouflage", icon: "Footprints", desc: "First strike from stealth hits harder." },
      { name: "Trail", icon: "Wind", desc: "Move quietly at full speed." },
    ],
  ),
  ranger_beast: page(
    "ranger_beast",
    "Beastmaster",
    "tank",
    "Companions and traps — wolf, mark, snare.",
    RAN,
    "#65a30d",
    [
      ability(1, "ranger.dire-wolf", "Dire Wolf", "Megaphone", "taunt", "Call the wolf."),
      ability(2, "ranger.hunters-mark", "Hunter's Mark", "Crosshair", "impact", "Mark for extra damage."),
      ability(3, "ranger.barbed-trap", "Barbed Trap", "Anchor", "stun", "Root and bleed snare."),
      ability(4, "ranger.trap-mastery", "Trap", "Anchor", "stun", "Lay a snare."),
      ability(5, "ranger.storm-of-arrows", "Storm of Arrows", "Wind", "roar", "Ultimate volley."),
    ],
    [
      { name: "Pack", icon: "HeartPulse", desc: "Pets share your threat table." },
      { name: "Trapper", icon: "Anchor", desc: "Snares last longer." },
    ],
  ),
  mage_fire: page(
    "mage_fire",
    "Fire",
    "dps",
    "Caster — missile, fireball, meteor.",
    MAG,
    "#f97316",
    [
      ability(1, "mage.magic-missile", "Magic Missile", "Zap", "impact", "Fast cheap bolts."),
      ability(2, "mage.fireball", "Fireball", "Flame", "impact", "AoE explosion."),
      ability(3, "mage.lightning-chain", "Lightning Chain", "Zap", "charge", "Jump between foes."),
      ability(4, "mage.meteor", "Meteor", "ArrowUp", "leap", "Delayed massive AoE."),
      ability(5, "mage.reality-tear", "Reality Tear", "Sparkles", "roar", "Line-of-effect burst."),
    ],
    [
      { name: "Combustion", icon: "Flame", desc: "DoT ticks on burned targets." },
      { name: "Evoker", icon: "Zap", desc: "Casts slightly faster." },
    ],
  ),
  mage_frost: page(
    "mage_frost",
    "Frost",
    "tank",
    "Control — shield, blink, portal.",
    MAG,
    "#38bdf8",
    [
      ability(1, "mage.leyline", "Leyline", "Shield", "armor", "Open a leyline. F on avatar."),
      ability(2, "mage.blink", "Blink", "Wind", "dash", "10-yard teleport."),
      ability(3, "mage.portal", "Portal", "Sparkles", "leap", "Place a team gate."),
      ability(4, "mage.lightning-chain", "Nova", "Zap", "stun", "Chain control."),
      ability(5, "mage.archmage", "Archmage", "Sparkles", "roar", "Spell power surge."),
    ],
    [
      { name: "Ward", icon: "Shield", desc: "Shield scales with mana." },
      { name: "Kite", icon: "Wind", desc: "Blink cooldown reduced." },
    ],
  ),
  mage_arcane: page(
    "mage_arcane",
    "Arcane",
    "travel",
    "Utility — missile, blink, portal, tear.",
    MAG,
    "#a855f7",
    [
      ability(1, "mage.magic-missile", "Arcane Bolt", "Zap", "impact", "Reliable damage."),
      ability(2, "mage.blink", "Blink", "Wind", "dash", "Instant relocate."),
      ability(3, "mage.portal", "Portal", "Sparkles", "leap", "Team teleport."),
      ability(4, "mage.archmage", "Archmage", "Flame", "roar", "+Spell power."),
      ability(5, "mage.reality-tear", "Tear", "Sparkles", "impact", "Line warp."),
    ],
    [
      { name: "Scholar", icon: "Sparkles", desc: "Mana costs reduced." },
      { name: "Weaver", icon: "Wind", desc: "Utility cooldowns shorter." },
    ],
  ),
  priest_holy: page(
    "priest_holy",
    "Holy",
    "travel",
    "Healer — single, greater, and group heals.",
    PRI,
    "#fde68a",
    [
      ability(1, "mage.heal", "Heal", "HeartPulse", "heal", "Direct heal."),
      ability(2, "mage.greater-heal", "Greater Heal", "HeartPulse", "heal", "Big single-target."),
      ability(3, "mage.group-heal", "Group Heal", "HeartPulse", "heal", "Party restore."),
      ability(4, "mage.mana-shield", "Ward", "Shield", "armor", "Mana absorb."),
      ability(5, "mage.archmage", "Blessing", "Sparkles", "roar", "Healing power surge."),
    ],
    [
      { name: "Faith", icon: "HeartPulse", desc: "Heals tick slightly higher." },
      { name: "Beacon", icon: "Sparkles", desc: "Group heals splash farther." },
    ],
  ),
  priest_disc: page(
    "priest_disc",
    "Discipline",
    "tank",
    "Absorb — shield, blink, portal, blessing.",
    PRI,
    "#e5e7eb",
    [
      ability(1, "mage.mana-shield", "Power Word", "Shield", "armor", "Absorb shield."),
      ability(2, "mage.heal", "Smite Heal", "HeartPulse", "heal", "Small heal."),
      ability(3, "mage.blink", "Fade", "Wind", "dash", "Drop threat / relocate."),
      ability(4, "mage.portal", "Sanctuary", "Sparkles", "leap", "Safe gate."),
      ability(5, "mage.archmage", "Aegis", "ShieldHalf", "armor", "Spell power + absorb."),
    ],
    [
      { name: "Atonement", icon: "Shield", desc: "Damage converts to absorbs." },
      { name: "Barrier", icon: "Anchor", desc: "Shields last longer." },
    ],
  ),
  priest_shadow: page(
    "priest_shadow",
    "Shadow",
    "dps",
    "Dark caster — bolt, chain, meteor, tear.",
    PRI,
    "#6b21a8",
    [
      ability(1, "mage.magic-missile", "Mind Bolt", "Zap", "impact", "Shadow missile."),
      ability(2, "mage.lightning-chain", "Mind Flay", "Droplets", "bleed", "Channeled chain."),
      ability(3, "mage.fireball", "Void Burst", "Flame", "impact", "Dark explosion."),
      ability(4, "mage.meteor", "Void Meteor", "ArrowUp", "leap", "Delayed shadow AoE."),
      ability(5, "mage.reality-tear", "Void Tear", "Sparkles", "roar", "Line of void."),
    ],
    [
      { name: "Insanity", icon: "Flame", desc: "DoTs stack in shadow form." },
      { name: "Whispers", icon: "Megaphone", desc: "First bolt from stealth crits." },
    ],
  ),
};

/** Live CDN forms only (bear/boar/goat). Extra hunter animals stay in FORM_CATALOG but not the book. */
export const WORGE_FORM_IDS: FormId[] = ["bear", "boar", "goat"];

export const CLASS_BOOK: Record<
  ClassBookId,
  { title: string; forms: FormId[]; defaults: Record<1 | 2 | 3, FormId> }
> = {
  worge: {
    title: "Worge Grimoire",
    forms: WORGE_FORM_IDS,
    defaults: { 1: "bear", 2: "boar", 3: "goat" },
  },
  warrior: {
    title: "Warrior Grimoire",
    forms: ["warrior_tank", "warrior_fury", "warrior_arms"],
    defaults: { 1: "warrior_tank", 2: "warrior_fury", 3: "warrior_arms" },
  },
  ranger: {
    title: "Ranger Grimoire",
    forms: ["ranger_hunter", "ranger_scout", "ranger_beast"],
    defaults: { 1: "ranger_hunter", 2: "ranger_scout", 3: "ranger_beast" },
  },
  mage: {
    title: "Mage Grimoire",
    forms: ["mage_fire", "mage_frost", "mage_arcane"],
    defaults: { 1: "mage_fire", 2: "mage_frost", 3: "mage_arcane" },
  },
  priest: {
    title: "Priest Grimoire",
    forms: ["priest_holy", "priest_disc", "priest_shadow"],
    defaults: { 1: "priest_holy", 2: "priest_disc", 3: "priest_shadow" },
  },
  verduror: {
    title: "Verduror Grimoire",
    forms: ["iguana"],
    defaults: { 1: "iguana", 2: "iguana", 3: "iguana" },
  },
};

export function bookIdFromClass(
  classId: string | null | undefined,
  rawClass?: string | null,
): ClassBookId {
  const raw = String(rawClass || classId || "").toLowerCase();
  if (raw === "verduror" || raw === "mistweaver") return "verduror";
  if (raw === "priest" || raw === "healer") {
    return "priest";
  }
  if (raw === "worge" || raw === "knight" || raw === "worg") return "worge";
  if (raw === "ranger" || raw === "archer" || raw === "thief" || raw === "rogue" || raw === "outlaw") {
    return "ranger";
  }
  if (raw === "mage") return "mage";
  if (raw === "warrior" || raw === "raider" || raw === "berserker") return "warrior";
  return "warrior";
}
