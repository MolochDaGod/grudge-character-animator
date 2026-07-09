import type { AnimPackId } from "./animDefaults";

/** Baked paths for alternate standing loops / holds (excludes the pack's primary idle). */
export const IDLE_ALT_BAKED_BY_PACK: Partial<Record<AnimPackId, string[]>> = {
  unarmed: ["locomotion/idle", "sword/great sword idle", "marvel/idle-hero", "venom/idle"],
  // Staff equipped: filled at resolve time with fishing_idle (staff_idle) — see below.
  magic: [],
  sword_shield: ["sword/great sword idle", "marvel/idle-hero", "venom/idle"],
  longbow: ["sword/great sword idle", "venom/idle"],
  rifle: ["locomotion/idle", "sword/great sword idle"],
  pistol: ["locomotion/idle", "sword/great sword idle"],
};

/**
 * Catalog idle_variant keys usable as random at-rest beats on any pack.
 * gs_idle is a solid neutral stance — keep it in the shared pool (best practice).
 * Magic/staff packs skip this pool (see idleVarietyBakedForPack).
 */
const GLOBAL_IDLE_VARIANT_KEYS = ["gs_idle", "marvel_idle", "venom_idle"] as const;

/** Staff-safe idle variety keys (primary is magic_idle / standing-idle). */
const STAFF_IDLE_VARIANT_KEYS = ["staff_idle", "fishing_idle"] as const;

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
 * Magic/staff: fishing_idle as staff_idle for variety — never global sword/marvel
 * or the ~2.6s unarmed idle.
 */
export function idleVarietyBakedForPack(pack: AnimPackId, primaryIdleRel?: string): string[] {
  const out = new Set<string>();

  if (pack === "magic") {
    // Mix fishing_idle (staff hold) with the primary staff standing-idle.
    for (const key of STAFF_IDLE_VARIANT_KEYS) {
      const baked = ANIM_BY_KEY[key]?.baked;
      if (baked && baked !== primaryIdleRel) out.add(baked);
    }
    return [...out];
  }

  for (const rel of IDLE_ALT_BAKED_BY_PACK[pack] ?? []) {
    if (!primaryIdleRel || rel !== primaryIdleRel) out.add(rel);
  }
  return [...out];
}