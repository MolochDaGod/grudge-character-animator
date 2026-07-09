// ── Weapon skill catalog merge (API feed wins over legacy trees) ─────────────
//
// Single precedence rule for every consumer (worldSkills, skillVfx, aiAssistant):
//   1. ALL_API_WEAPON_SKILLS (live feed matrix) — authoritative when present.
//   2. WEAPON_SKILL_TREES legacy nodes — fill gaps only.

import { ALL_API_WEAPON_SKILLS } from "./apiWeaponMatrix";
import { WEAPON_SKILL_TREES, type WeaponSkillNode } from "./weaponSkills";
import { applyWeaponSkillPlacement } from "./weaponSkillPlacements";

/** All weapon skill nodes with API-first deduplication by id. */
export function mergedWeaponSkillNodes(): WeaponSkillNode[] {
  const byId = new Map<string, WeaponSkillNode>();
  for (const node of ALL_API_WEAPON_SKILLS) {
    byId.set(node.id, applyWeaponSkillPlacement(node));
  }
  for (const tree of WEAPON_SKILL_TREES) {
    for (const node of tree.nodes) {
      if (!byId.has(node.id)) byId.set(node.id, applyWeaponSkillPlacement(node));
    }
  }
  return [...byId.values()];
}

let nodeByIdCache: Map<string, WeaponSkillNode> | null = null;

/** Lookup a weapon skill node by id (API or legacy). */
export function weaponSkillNodeById(id: string): WeaponSkillNode | undefined {
  if (!nodeByIdCache) {
    nodeByIdCache = new Map(mergedWeaponSkillNodes().map((n) => [n.id, n]));
  }
  return nodeByIdCache.get(id);
}