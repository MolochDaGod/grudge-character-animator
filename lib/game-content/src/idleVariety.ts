import type { AnimPackId } from "./animDefaults";

/** Baked paths for alternate standing loops / holds (excludes the pack's primary idle). */
export const IDLE_ALT_BAKED_BY_PACK: Partial<Record<AnimPackId, string[]>> = {
  unarmed: ["locomotion/idle", "magic/standing idle", "longbow/standing idle 03 examine"],
  magic: ["longbow/standing idle 03 examine", "locomotion/idle"],
  sword_shield: ["sword_shield/sword and shield idle", "longbow/standing idle 03 examine"],
  longbow: ["longbow/standing idle 03 examine", "locomotion/idle"],
  rifle: ["locomotion/idle", "rifle/idle"],
  pistol: ["locomotion/idle", "pistol/pistol idle"],
};

/**
 * Resolve baked rel paths for multi-idle blending at rest.
 * Primary pack idle is always handled by the locomotion band — these are extras.
 */
export function idleVarietyBakedForPack(pack: AnimPackId, primaryIdleRel?: string): string[] {
  const out = new Set<string>();
  for (const rel of IDLE_ALT_BAKED_BY_PACK[pack] ?? []) {
    if (!primaryIdleRel || rel !== primaryIdleRel) out.add(rel);
  }
  return [...out];
}