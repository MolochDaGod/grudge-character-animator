/** Canonical VFX asset paths — local public/ first, CDN fallback on production. */

const CDN = "https://assets.grudge-studio.com";

/** Local public/assets/* in dev; R2 models/* on CDN in production. */
function assetUrl(localPath: string, cdnPath: string): string {
  if (import.meta.env.DEV) return `${import.meta.env.BASE_URL}assets/${localPath}`;
  return `${CDN}/${cdnPath}`;
}

export const VFX_URLS = {
  earthquake: assetUrl("vfx/earthquake.glb", "models/vfx/earthquake.glb"),
  smokeBillboard: assetUrl("vfx/smoke-billboard.glb", "models/vfx/smoke-billboard.glb"),
  teleportSmoke: assetUrl("vfx/teleport-smoke.glb", "models/vfx/teleport-smoke.glb"),
  castRing: assetUrl("vfx/cast-ring.glb", "models/vfx/cast-ring.glb"),
  staffOrbs: assetUrl("vfx/staff-orbs.glb", "models/vfx/staff-orbs.glb"),
  hexSphereShield: assetUrl("vfx/hex-sphere-shield.glb", "models/vfx/hex-sphere-shield.glb"),
  hexFlatShield: assetUrl("vfx/hex-flat-shield.glb", "models/vfx/hex-flat-shield.glb"),
  hexRings: assetUrl("vfx/hex-rings.glb", "models/vfx/hex-rings.glb"),
  auraBall: assetUrl("vfx/aura-ball.glb", "models/vfx/aura-ball.glb"),
  lightningBurst: assetUrl("vfx/lightning-burst.glb", "models/vfx/lightning-burst.glb"),
  motionTrail: assetUrl("vfx/motion-trail.glb", "models/vfx/motion-trail.glb"),
  dragon: assetUrl("vfx/dragon.glb", "models/vfx/dragon.glb"),
  meteor: assetUrl("vfx/meteor.glb", "models/vfx/meteor.glb"),
} as const;

export const ENV_URLS = {
  pirateIsland: assetUrl("environment/pirate-island.glb", "models/environment/pirate-island.glb"),
  palmTree: assetUrl("environment/palm-tree.glb", "models/environment/palm-tree.glb"),
  treasureChests: assetUrl("environment/treasure-chests.glb", "models/environment/treasure-chests.glb"),
  treesBushes: assetUrl("environment/trees-bushes.glb", "models/environment/trees-bushes.glb"),
  rocksGhibli: assetUrl("environment/rocks-ghibli.glb", "models/environment/rocks-ghibli.glb"),
  cliffsModular: assetUrl("environment/cliffs-modular.glb", "models/environment/cliffs-modular.glb"),
} as const;

/** Sketchfab exports often ship at 10–200m — normalize to game metres. */
export const VFX_SCALE: Record<keyof typeof VFX_URLS, number> = {
  earthquake: 0.45,
  smokeBillboard: 1,
  teleportSmoke: 1,
  castRing: 1.2,
  staffOrbs: 0.35,
  hexSphereShield: 0.012,
  hexFlatShield: 0.08,
  hexRings: 1.5,
  auraBall: 0.8,
  lightningBurst: 1,
  motionTrail: 1,
  dragon: 1,
  meteor: 0.55,
};

export const ENV_SCALE: Record<keyof typeof ENV_URLS, number> = {
  pirateIsland: 0.008,
  palmTree: 0.4,
  treasureChests: 0.5,
  treesBushes: 0.35,
  rocksGhibli: 0.15,
  cliffsModular: 2,
};