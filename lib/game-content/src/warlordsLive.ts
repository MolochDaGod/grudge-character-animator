// ── Grudge Warlords live link (ObjectStore master data → prefab) ─────────────
//
// Reads the canonical Grudge Warlords catalogs straight from the ObjectStore
// (catalog.json canonicalUrl) and maps them onto the prefab systems:
//   master-weapons.json      868 items  → a fitted mesh in the right hand container
//   master-weaponSkills.json 274 skills → a baked Bip001 clip per skill
//   master-armor.json        1344 items → Toon RTS kit armour slot + variant
// Nothing here invents items or skills: every row comes from the feed. The
// mapping tables below only decide how a feed row is SHOWN on the kit.

import { HAND_WEAPONS, type HandWeaponDef, type HandWeaponFamily } from "./handWeaponCatalog";
import { ANIM_LIBRARY } from "./animations";

export const WARLORDS_OBJECTSTORE = "https://objectstore.grudge-studio.com/api/v1";

// ── feed shapes (only the fields the prefab reads) ───────────────────────────
export interface WarlordsWeaponItem {
  uuid: string;
  name: string;
  category: string; // swords, axes1h, greatswords, fireStaves, …
  subCategory?: string; // 1h, 2h, Ranged 2h, offhand
  type: string;
  tier: number;
  tierLabel?: string;
  tierColor?: string;
  iconUrl?: string;
  description?: string;
  stats?: Record<string, number>;
  abilities?: string[];
  signature?: string;
  modelUrl?: string;
  modelPath?: string;
}

export interface WarlordsSkill {
  uuid: string;
  id: string;
  name: string;
  description?: string;
  icon?: string;
  iconUrl?: string;
  tier?: number;
  damage?: number;
  cooldown?: number;
  damageType?: string;
  animation?: string;
  animPack?: string;
  animRole?: string;
  prefab?: { animationClip?: string | null; modelRef?: string | null };
  resourceCost?: { mana?: number; stamina?: number };
  weaponType?: string;
  slotType?: string;
}

export interface WarlordsWeaponType {
  id: string; // SWORD, AXE, …
  name: string;
  icon?: string;
  slots: Array<{ type: string; label: string; unlockTier?: number; skills: WarlordsSkill[] }>;
}

export interface WarlordsArmorItem {
  uuid: string;
  name: string;
  material: "cloth" | "leather" | "metal" | "gem" | string;
  slotType: string; // Helm, Shoulder, Chest, Hands, Feet, Legs, Ring, Necklace, Relic, Offhand
  setName: string;
  tier: number;
  tierLabel?: string;
  tierColor?: string;
  iconUrl?: string;
  stats?: Record<string, number>;
  passive?: string;
  setBonus?: string;
}

export interface WarlordsCatalog {
  weapons: WarlordsWeaponItem[];
  weaponTypes: WarlordsWeaponType[];
  armor: WarlordsArmorItem[];
  versions: { weapons?: string; weaponSkills?: string; armor?: string };
}

async function getJson<T>(name: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(`${WARLORDS_OBJECTSTORE}/${name}`, { signal });
  if (!res.ok) throw new Error(`${name} ${res.status}`);
  return res.json() as Promise<T>;
}

let cached: Promise<WarlordsCatalog> | null = null;

/** Fetch the three catalogs once per page (they are 1–1.5 MB each). */
export function loadWarlordsCatalog(signal?: AbortSignal): Promise<WarlordsCatalog> {
  if (cached) return cached;
  cached = Promise.all([
    getJson<{ version: string; items: WarlordsWeaponItem[] }>("master-weapons.json", signal),
    getJson<{ version: string; weaponTypes: Record<string, WarlordsWeaponType> | WarlordsWeaponType[] }>("master-weaponSkills.json", signal),
    getJson<{ version: string; items: WarlordsArmorItem[] }>("master-armor.json", signal),
  ])
    .then(([w, s, a]) => ({
      weapons: w.items.filter((i) => i.type === "weapon" || i.category === "offhand-tome" || i.category === "tools"),
      weaponTypes: Array.isArray(s.weaponTypes) ? s.weaponTypes : Object.values(s.weaponTypes),
      armor: a.items,
      versions: { weapons: w.version, weaponSkills: s.version, armor: a.version },
    }))
    .catch((e) => {
      cached = null;
      throw e;
    });
  return cached;
}

// ── weapons ──────────────────────────────────────────────────────────────────

/** master-weapons category → master-weaponSkills weapon type id. */
export function weaponTypeIdFor(item: Pick<WarlordsWeaponItem, "category" | "subCategory">): string {
  const c = item.category.toLowerCase();
  if (c.includes("stave") || c === "staves") return "STAFF";
  if (c.startsWith("greatsword")) return "GREATSWORD";
  if (c.startsWith("sword")) return "SWORD";
  if (c.startsWith("greataxe")) return "GREATAXE";
  if (c.startsWith("axe")) return "AXE";
  if (c.startsWith("hammer")) return "HAMMER";
  if (c.startsWith("dagger")) return "DAGGER";
  if (c.startsWith("spear")) return "SPEAR";
  if (c.startsWith("crossbow")) return "CROSSBOW";
  if (c.startsWith("bow")) return "BOW";
  if (c.startsWith("gun")) return "GUN";
  if (c.startsWith("shield")) return "SHIELD";
  if (c.includes("tome")) return "TOME";
  if (c.startsWith("tool")) return "TOOL";
  return c.toUpperCase();
}

/** Mesh family used to fit and to pick a pack fallback. */
export function weaponFamilyFor(item: Pick<WarlordsWeaponItem, "category" | "subCategory">): HandWeaponFamily | "gun" | "tome" {
  const t = weaponTypeIdFor(item);
  switch (t) {
    case "SWORD": case "GREATSWORD": return "sword";
    case "AXE": return "axe";
    case "GREATAXE": return "polearm";
    case "HAMMER": case "TOOL": return "hammer";
    case "DAGGER": return "dagger";
    case "SPEAR": return item.subCategory === "2h" ? "polearm" : "spear";
    case "CROSSBOW": return "crossbow";
    case "BOW": return "bow";
    case "GUN": return "gun";
    case "SHIELD": return "shield";
    case "TOME": return "tome";
    default: return "staff";
  }
}

/**
 * Feed modelPaths that are not the weapon they claim to be (measured
 * 2026-12-05): bows pointing at single arrows, guns at catapult siege engines,
 * a staff row at a cavalry-mage animation export. These fall back to a fitted
 * pack mesh of the same family instead.
 */
export const WARLORDS_BAD_MODEL = [
  /\/bow\/_arrow_/i,
  /catapult/i,
  /cavalry_mage_.*attack/i,
  /copper_picaxe/i, // a pickaxe filed under 1h hammers
];

const fnv = (s: string) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return h >>> 0; };

export interface WarlordsWeaponVisual {
  family: ReturnType<typeof weaponFamilyFor>;
  /** Feed model to fit at runtime, when it is a real weapon mesh. */
  modelUrl: string | null;
  /** Pre-fitted pack mesh to use instead (deterministic per item uuid). */
  fallback: HandWeaponDef | null;
  note?: string;
}

export function warlordsWeaponVisual(item: WarlordsWeaponItem): WarlordsWeaponVisual {
  const family = weaponFamilyFor(item);
  const bad = !item.modelUrl ? "no model in feed" : WARLORDS_BAD_MODEL.some((re) => re.test(item.modelUrl!)) ? `feed model is not a ${family}: ${item.modelPath}` : null;
  const packFamily = family === "gun" ? null : family === "tome" ? null : family;
  const pool = packFamily ? HAND_WEAPONS.filter((w) => w.family === packFamily && (family !== "sword" || (item.subCategory === "2h") === w.slot.includes("two"))) : [];
  const anyPool = packFamily ? HAND_WEAPONS.filter((w) => w.family === packFamily) : [];
  const list = pool.length ? pool : anyPool;
  const fallback = list.length ? list[fnv(item.uuid) % list.length] : null;
  return { family, modelUrl: bad ? null : item.modelUrl!, fallback, note: bad ?? undefined };
}

/** Kit locomotion/idle pack that matches a weapon type. */
export function animPackForWeaponType(typeId: string): "sword_shield" | "2h_melee" | "longbow" | "rifle" | "pistol" | "magic" | "unarmed" {
  switch (typeId) {
    case "SWORD": case "AXE": case "MACE": case "HAMMER": case "SHIELD": return "sword_shield";
    case "GREATSWORD": case "GREATAXE": case "SPEAR": case "SCYTHE": return "2h_melee";
    case "BOW": return "longbow";
    case "CROSSBOW": return "rifle";
    case "GUN": return "pistol";
    case "STAFF": case "WAND": case "TOME": return "magic";
    default: return "unarmed";
  }
}

export function skillsForWeaponType(cat: WarlordsCatalog, typeId: string): Array<WarlordsSkill & { slotLabel: string }> {
  const t = cat.weaponTypes.find((w) => w.id === typeId);
  if (!t) return [];
  return t.slots.flatMap((s) => s.skills.map((k) => ({ ...k, slotLabel: s.label })));
}

// ── weapon skill → baked clip ────────────────────────────────────────────────
//
// The feed tags each skill with animPack + animRole (grudge6-prefab-anim-rules).
// Each role gets a distinct clip: the first entry is the imported Kevin Iglesias /
// Mixamo bake (live once anims-baked-2026-12 is on R2), the last is a clip that
// is on the CDN today, so a skill always plays something real.

const KI = "ki/melee/Male/Combat";
const AXE = "mixamo/axe/standing melee";
const LIVE = {
  slash: "sword_shield/sword-and-shield-slash",
  attack: "sword_shield/sword-and-shield-attack",
  block: "sword_shield/sword-and-shield-block",
  gsSlash: "sword/great sword slash",
  gsSpin: "sword/great sword high spin attack",
  gsKick: "sword/great sword kick",
  gsCombo: "greatsword_samurai/gs_samurai_combo_a",
  cast: "magic/staffattack",
  bow: "longbow/recoil",
  rifle: "rifle/firing",
  pistol: "pistol/gunplay",
  punch: "unarmed/punching",
};

export const SKILL_ROLE_CLIPS: Record<string, Record<string, string[]>> = {
  sword_shield: {
    attack: [`${KI}/1H/HumanM@Attack1H01_R`, LIVE.slash],
    heavy: [`${AXE} attack downward`, LIVE.gsSlash],
    skill1: [`${KI}/Shield/HumanM@AttackShield01`, LIVE.attack],
    skill2: [`${AXE} attack horizontal`, LIVE.attack],
    skill4: [`${AXE} attack 360 low`, LIVE.gsSpin],
    block: [LIVE.block],
    cast: [LIVE.cast],
    idle: ["sword_shield/sword-and-shield-idle"],
  },
  "2h_melee": {
    attack: [`${KI}/2H/HumanM@Attack2H01`, LIVE.gsSlash],
    heavy: [`${AXE} combo attack ver. 1`, LIVE.gsCombo],
    skill1: [`${AXE} run jump attack`, LIVE.gsSpin],
    skill2: [`${AXE} attack kick ver. 1`, LIVE.gsKick],
    skill4: [`${AXE} attack 360 low`, LIVE.gsSpin],
    cast: [LIVE.cast],
    idle: ["sword/great sword idle"],
  },
  polearm: {
    attack: [`${KI}/Polearm/HumanM@AttackPolearm01`, LIVE.gsSlash],
    heavy: [`${AXE} attack downward`, LIVE.gsSlash],
    skill2: [`${AXE} attack horizontal`, LIVE.gsSpin],
    skill4: [`${AXE} attack 360 low`, LIVE.gsSpin],
  },
  dagger: {
    attack: [`${KI}/1H/HumanM@Attack1H01_L`, LIVE.slash],
    heavy: [`${AXE} attack backhand`, LIVE.attack],
    skill1: [`${AXE} combo attack ver. 2`, LIVE.gsCombo],
    skill4: [`${AXE} combo attack ver. 3`, LIVE.gsCombo],
    aim: [`${KI}/1H/HumanM@Attack1H01_R`, LIVE.slash],
    idle: ["unarmed/fight_idle"],
  },
  longbow: {
    attack: ["ki/archer/Male/Combat/Bow/HumanM@BowShot01 - Release", LIVE.bow],
    aim: ["ki/archer/Male/Combat/Bow/HumanM@BowShot01 - Hold", "longbow/aim-idle"],
    skill1: ["ki/archer/Male/Combat/Bow/HumanM@BowShot01 - Load", LIVE.bow],
    skill4: ["ki/archer/Male/Combat/Bow/HumanM@BowShot01 - Release", LIVE.bow],
    cast: [LIVE.bow],
  },
  magic: {
    attack: [LIVE.cast], heavy: [LIVE.cast], cast: [LIVE.cast], skill1: [LIVE.cast], skill2: [LIVE.cast], skill4: [LIVE.cast],
    idle: ["magic/standing-idle"],
  },
  pistol: {
    attack: ["ki/soldier/Male/Combat/Gun/HumanM@Gun_Aim01_Shoot01", LIVE.pistol],
    aim: ["ki/soldier/Male/Combat/Gun/HumanM@Gun_Aim01", "pistol/pistol idle"],
    cast: ["ki/soldier/Male/Combat/Gun/HumanM@DualGun_Aim01_Shoot01", LIVE.pistol],
    skill1: ["ki/soldier/Male/Combat/Gun/HumanM@Gun_Aim02_Shoot01", LIVE.pistol],
    skill4: ["ki/soldier/Male/Combat/Gun/HumanM@DualGun_Aim01_Shoot01", LIVE.pistol],
  },
  rifle: {
    attack: ["ki/soldier/Male/Combat/Rifle/HumanM@Rifle_Aim01_Shoot01", LIVE.rifle],
    aim: ["ki/soldier/Male/Combat/Rifle/HumanM@Rifle_Aim01", "rifle/idle"],
    cast: ["ki/soldier/Male/Combat/AssaultRifle/HumanM@AssaultRifle_Aim01_Shoot01", LIVE.rifle],
    skill4: ["ki/soldier/Male/Combat/Bazooka/HumanM@Bazooka_Aim01_Shoot01", LIVE.rifle],
    sheath: ["rifle/idle"],
  },
  unarmed: { attack: [LIVE.punch] },
};

const libBaked = (key: string) => ANIM_LIBRARY.find((a) => a.key === key && a.baked)?.baked;

/** Ordered baked-clip candidates for a feed skill (first that loads wins). */
export function clipCandidatesForSkill(skill: WarlordsSkill): string[] {
  const out: string[] = [];
  const pack = skill.animPack ?? "";
  const role = skill.animRole ?? "";
  const table = SKILL_ROLE_CLIPS[pack];
  if (table) out.push(...(table[role] ?? table.attack ?? []));
  if (pack === "harvest") { const c = libBaked("chop_tree") ?? libBaked("harvest"); if (c) out.push(c); }
  // Feed's own hint, e.g. "sword_shield/attack3" → that pack's attack row.
  const hint = skill.prefab?.animationClip ?? "";
  const [hp] = hint.split("/");
  if (hp && SKILL_ROLE_CLIPS[hp]) out.push(...(SKILL_ROLE_CLIPS[hp].attack ?? []));
  if (!out.length) out.push(LIVE.slash);
  return [...new Set(out)];
}

// ── armour → kit slot + variant ──────────────────────────────────────────────

/** Feed slotType → Toon RTS kit armour slot (accessories have no kit mesh). */
export const ARMOR_SLOT_TO_KIT: Record<string, string | null> = {
  Helm: "head",
  Shoulder: "shoulders",
  Chest: "body",
  Hands: "arms",
  Legs: "legs",
  Feet: null, // legs mesh includes boots on Toon RTS kits
  Ring: null,
  Necklace: null,
  Relic: null,
  Offhand: null,
};

const MATERIAL_BAND: Record<string, number> = { cloth: 0, leather: 1, metal: 2, gem: 2 };

/**
 * Pick the kit variant letter for a feed armour piece. The kit's letters run
 * from light to heavy, so the material picks a band (cloth → first third,
 * leather → middle, metal/gem → last third) and the tier picks within it.
 */
export function kitVariantForArmor(item: Pick<WarlordsArmorItem, "material" | "tier">, letters: string[]): string | null {
  if (!letters.length) return null;
  const sorted = [...letters].sort();
  const bands = 3;
  const band = MATERIAL_BAND[item.material] ?? 0;
  const lo = Math.floor((band * sorted.length) / bands);
  const hi = Math.max(lo + 1, Math.floor(((band + 1) * sorted.length) / bands));
  const span = hi - lo;
  const idx = lo + Math.min(span - 1, Math.floor(((Math.max(1, item.tier) - 1) / 8) * span));
  return sorted[Math.min(sorted.length - 1, idx)];
}

export function armorSets(cat: WarlordsCatalog): string[] {
  return [...new Set(cat.armor.map((a) => a.setName))].sort();
}

export function armorPieces(cat: WarlordsCatalog, setName: string, material: string, tier: number): WarlordsArmorItem[] {
  return cat.armor.filter((a) => a.setName === setName && a.material === material && a.tier === tier);
}
