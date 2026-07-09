import {
  ANIM_BY_KEY,
  API_WEAPON_TREE_BY_ID,
  CAST_FOLLOW_BY_SKILL,
  skillBlendFor,
  skillCastExtendFor,
  weaponSkillDamage,
  weaponSkillDamageType,
  type ApiWeaponId,
  type WeaponSkillNode,
} from "@workspace/game-content";
import type { InvItem } from "@/lib/inventory";
import {
  findWeaponType,
  flattenWeaponSkills,
  parseWeaponSkills,
  type FlatWeaponSkill,
  type GrudgeMasterWeapon,
  type GrudgeMasterWeaponsDoc,
  type GrudgeWeaponSkillsDoc,
  type GrudgeWeaponType,
} from "@/lib/grudge-api";
import type { WorldSkill } from "./worldSkills";

/** Player-configurable weapon hotbar — slots 1–5 (Digit1..5). */
export const WEAPON_BAR_SLOT_COUNT = 5;

/** Weapon tier required to unlock each hotbar slot (slots 4–5 gate at T2/T3). */
export const WEAPON_SLOT_UNLOCK_TIER = [1, 1, 1, 2, 3] as const;

export const WEAPON_SLOT_LABELS = ["1", "2", "3", "4", "5"] as const;

export type WeaponBarSlots = [
  string | null,
  string | null,
  string | null,
  string | null,
  string | null,
];

export const EMPTY_WEAPON_BAR: WeaponBarSlots = [null, null, null, null, null];

export type WeaponTreeNodeKind =
  | "signature"
  | "active"
  | "passive"
  | "special"
  | "proc"
  | "upgrade";

export interface WeaponTreeNode {
  id: string;
  kind: WeaponTreeNodeKind;
  name: string;
  description: string;
  unlockTier: number;
  unlocked: boolean;
  /** Feed skill id when this node maps to a playable/active skill. */
  skillId?: string;
  icon?: string;
  slotType?: string;
}

function norm(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

/** Exact Studio weapon record for the equipped main-hand (tier-accurate). */
export function findEquippedStudioWeapon(
  doc: GrudgeMasterWeaponsDoc | undefined,
  mainhand: InvItem | undefined,
): GrudgeMasterWeapon | undefined {
  if (!doc || !mainhand?.name) return undefined;
  const key = norm(mainhand.name);
  return doc.items.find((w) => norm(w.name) === key);
}

/** Weapon tier from equipped gear; defaults to 8 in dev preview when unmatched. */
export function equippedWeaponTier(
  doc: GrudgeMasterWeaponsDoc | undefined,
  mainhand: InvItem | undefined,
  devMaxTier = false,
): number {
  if (devMaxTier) return 8;
  const rec = findEquippedStudioWeapon(doc, mainhand);
  if (rec?.tier) return rec.tier;
  return 1;
}

export function isWeaponBarSlotUnlocked(slotIndex: number, weaponTier: number): boolean {
  const need = WEAPON_SLOT_UNLOCK_TIER[slotIndex] ?? 1;
  return weaponTier >= need;
}

/** Active skills the player may assign to hotbar slots 1–5. */
export function listAssignableWeaponSkills(
  doc: GrudgeWeaponSkillsDoc | undefined,
  weaponTypeId: string | null | undefined,
  weaponTier: number,
): FlatWeaponSkill[] {
  const wt = findWeaponType(doc, weaponTypeId);
  if (!wt) return [];
  return flattenWeaponSkills(wt).filter((sk) => {
    const active = sk.slotType === "primary" || sk.slotType === "secondary";
    if (!active) return false;
    if ((sk.tier ?? 1) > weaponTier) return false;
    if ((sk.unlockTier ?? 1) > weaponTier) return false;
    return true;
  });
}

function passiveUnlockTier(index: number): number {
  return [4, 5, 6, 7, 8][index] ?? 6;
}

function abilityUnlockTier(index: number): number {
  return [2, 4, 6][index] ?? 6;
}

function ultimateUnlockTier(index: number): number {
  return index === 0 ? 7 : 8;
}

/** Vertical progression tree — passives, specials, procs, and tier gates. */
export function buildWeaponSkillTree(
  skillsDoc: GrudgeWeaponSkillsDoc | undefined,
  masterWeapon: GrudgeMasterWeapon | undefined,
  weaponTypeId: string | null | undefined,
  weaponTier: number,
): WeaponTreeNode[] {
  const wt = findWeaponType(skillsDoc, weaponTypeId);
  const nodes: WeaponTreeNode[] = [];

  const parsed = parseWeaponSkills(masterWeapon);
  for (const sk of parsed) {
    if (sk.kind === "signature") {
      nodes.push({
        id: `sig:${sk.name}`,
        kind: "signature",
        name: sk.name,
        description: sk.effect,
        unlockTier: 1,
        unlocked: weaponTier >= 1,
      });
    }
  }

  const flat = flattenWeaponSkills(wt);
  for (const sk of flat) {
    if (sk.slotType !== "primary" && sk.slotType !== "secondary") continue;
    nodes.push({
      id: sk.id,
      kind: "active",
      name: sk.name,
      description: sk.description,
      unlockTier: Math.max(sk.unlockTier ?? 1, sk.tier ?? 1),
      unlocked: weaponTier >= Math.max(sk.unlockTier ?? 1, sk.tier ?? 1),
      skillId: sk.id,
      icon: sk.icon,
      slotType: sk.slotType,
    });
  }

  let abilityIdx = 0;
  let passiveIdx = 0;
  for (const sk of parsed) {
    if (sk.kind === "ability") {
      const tier = abilityUnlockTier(abilityIdx++);
      nodes.push({
        id: `abi:${sk.name}`,
        kind: "special",
        name: sk.name,
        description: sk.effect,
        unlockTier: tier,
        unlocked: weaponTier >= tier,
      });
    }
    if (sk.kind === "passive") {
      const tier = passiveUnlockTier(passiveIdx++);
      nodes.push({
        id: `pas:${sk.name}`,
        kind: "passive",
        name: sk.name,
        description: sk.effect,
        unlockTier: tier,
        unlocked: weaponTier >= tier,
      });
    }
  }

  const abilities = flat.filter((s) => s.slotType === "ability");
  abilities.forEach((sk, i) => {
    const tier = Math.max(6, sk.unlockTier ?? 6, sk.tier ?? 6);
    nodes.push({
      id: `feed-abi:${sk.id}`,
      kind: "special",
      name: sk.name,
      description: sk.description,
      unlockTier: tier,
      unlocked: weaponTier >= tier,
      skillId: sk.id,
      icon: sk.icon,
      slotType: sk.slotType,
    });
  });

  const ultimates = flat.filter((s) => s.slotType === "ultimate");
  ultimates.forEach((sk, i) => {
    const tier = Math.max(ultimateUnlockTier(i), sk.unlockTier ?? 7, sk.tier ?? 7);
    const kind: WeaponTreeNodeKind = tier >= 8 ? "upgrade" : "proc";
    nodes.push({
      id: `feed-ult:${sk.id}`,
      kind,
      name: sk.name,
      description: sk.description,
      unlockTier: tier,
      unlocked: weaponTier >= tier,
      skillId: sk.id,
      icon: sk.icon,
      slotType: sk.slotType,
    });
  });

  return nodes.sort((a, b) => a.unlockTier - b.unlockTier || a.kind.localeCompare(b.kind));
}

function castForNode(node: WeaponSkillNode): WorldSkill["cast"] | undefined {
  const extend = skillCastExtendFor(node.id);
  const follow = CAST_FOLLOW_BY_SKILL[node.id];
  if (extend <= 1 && !follow) return undefined;
  return { extend: extend > 1 ? extend : 1, follow };
}

/** Resolve a feed skill id to a playable world skill via the API weapon matrix. */
export function worldSkillFromFeedId(
  apiWeaponId: string,
  skillId: string,
  hotbarSlot?: number,
): WorldSkill | null {
  const tree = API_WEAPON_TREE_BY_ID[apiWeaponId.toUpperCase() as ApiWeaponId];
  if (!tree) return null;
  const node = tree.nodes.find((n) => n.id === skillId);
  if (!node?.animKey) return null;
  const def = ANIM_BY_KEY[node.animKey];
  if (!def?.baked) return null;
  const slot = hotbarSlot ?? node.hotbarSlot ?? 1;
  return {
    id: node.id,
    label: node.label,
    animKey: node.animKey,
    baked: def.baked,
    description: node.description,
    cooldown: node.cooldown,
    damage: weaponSkillDamage(tree.baseDamage, node),
    damageType: weaponSkillDamageType(node),
    cost: node.cost,
    effects: node.effects,
    cast: castForNode(node),
    blend: skillBlendFor(node.id, node.animKey),
    hotbarSlot: slot as WeaponSkillNode["hotbarSlot"],
    slotKind: node.slotKind,
  };
}

export function defaultWeaponBar(
  doc: GrudgeWeaponSkillsDoc | undefined,
  weaponTypeId: string | null | undefined,
  weaponTier: number,
): WeaponBarSlots {
  const pool = listAssignableWeaponSkills(doc, weaponTypeId, weaponTier);
  const bar = [...EMPTY_WEAPON_BAR] as WeaponBarSlots;
  let pi = 0;
  for (let i = 0; i < WEAPON_BAR_SLOT_COUNT; i++) {
    if (!isWeaponBarSlotUnlocked(i, weaponTier)) continue;
    bar[i] = pool[pi++]?.id ?? null;
  }
  return bar;
}

/** Build the 6-slot world hotbar: player slots 1–5 + optional 6th from feed default. */
export function resolveWeaponBarSkills(
  apiWeaponId: string | null | undefined,
  bar: WeaponBarSlots,
  doc: GrudgeWeaponSkillsDoc | undefined,
  weaponTier: number,
  fallback: WorldSkill[],
): (WorldSkill | null)[] {
  const out: (WorldSkill | null)[] = Array.from({ length: 6 }, () => null);
  if (!apiWeaponId) return fallback.slice(0, 6);

  for (let i = 0; i < WEAPON_BAR_SLOT_COUNT; i++) {
    if (!isWeaponBarSlotUnlocked(i, weaponTier)) continue;
    const skillId = bar[i];
    if (!skillId) {
      out[i] = fallback[i] ?? null;
      continue;
    }
    out[i] = worldSkillFromFeedId(apiWeaponId, skillId, i + 1) ?? fallback[i] ?? null;
  }

  if (!out[5] && fallback[5]) out[5] = fallback[5];
  for (let i = 0; i < 6; i++) {
    if (!out[i] && fallback[i]) out[i] = fallback[i];
  }
  return out;
}

export function weaponTypeLabel(wt: GrudgeWeaponType | undefined): string {
  return wt?.name ?? "Weapon";
}