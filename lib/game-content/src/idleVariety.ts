import type { AnimPackId } from "./animDefaults";
import { ANIM_BY_KEY } from "./animations";

/** Baked paths for alternate standing loops / holds (excludes the pack's primary idle). */
export const IDLE_ALT_BAKED_BY_PACK: Partial<Record<AnimPackId, string[]>> = {
  unarmed: ["locomotion/idle", "marvel/idle-hero", "venom/idle"],
  magic: ["marvel/idle-hero", "venom/idle"],
  sword_shield: ["sword/great sword idle", "marvel/idle-hero"],
  longbow: ["venom/idle"],
  rifle: ["locomotion/idle"],
  pistol: ["locomotion/idle"],
};

/** Catalog idle_variant keys usable as random at-rest beats on any pack. */
const GLOBAL_IDLE_VARIANT_KEYS = ["marvel_idle", "venom_idle"] as const;

/**
 * Resolve baked rel paths for multi-idle blending at rest.
 * Primary pack idle is always handled by the locomotion band — these are extras.
 */
export function idleVarietyBakedForPack(pack: AnimPackId, primaryIdleRel?: string): string[] {
  const out = new Set<string>();
  for (const rel of IDLE_ALT_BAKED_BY_PACK[pack] ?? []) {
    if (!primaryIdleRel || rel !== primaryIdleRel) out.add(rel);
  }
  for (const key of GLOBAL_IDLE_VARIANT_KEYS) {
    const baked = ANIM_BY_KEY[key]?.baked;
    if (baked && baked !== primaryIdleRel) out.add(baked);
  }
  return [...out];
}