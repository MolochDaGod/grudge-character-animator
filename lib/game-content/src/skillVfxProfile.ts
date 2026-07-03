import type { VfxCatalogEntry } from "./vfxEffectCatalog";

const BASE_VFX = {
  castTimeMs: 200,
  charge: { enabled: false, color: "#88ccff", size: 0.4 },
  cast: { enabled: true, color: "#aaddff", size: 0.6 },
  slashTrail: {
    enabled: true,
    color: "#ddeeff",
    reach: 1.2,
    arcDeg: 90,
    wave: false,
    knockback: 2,
  },
  travel: {
    mode: "directional" as const,
    distance: 4,
    arc: 0.5,
    speed: 8,
    color: "#88ccff",
    startAnchor: "hand" as const,
    endAnchor: "forward" as const,
  },
  impact: { enabled: true, color: "#aaddff", size: 0.8 },
  ground: { enabled: false, color: "#446688" },
  aoe: { radius: 3, aroundPlayer: false },
  physics: { impulse: 4, up: 1, falloff: true },
};

export function vfxProfileForCatalogEntry(entry: VfxCatalogEntry) {
  return {
    ...BASE_VFX,
    cast: { ...BASE_VFX.cast, color: entry.color },
    travel: { ...BASE_VFX.travel, color: entry.color },
    impact: { ...BASE_VFX.impact, color: entry.color },
  };
}

export function effectIdForSkill(skillId: string, _node?: unknown): string | undefined {
  return skillId ? `fx.${skillId}` : undefined;
}

export function isPersistentCatalogEffect(idOrEntry: string | VfxCatalogEntry): boolean {
  if (typeof idOrEntry === "string") {
    const e = idOrEntry;
    return e === "fire_hand" || e === "fire_aura";
  }
  return !!idOrEntry.persistent;
}