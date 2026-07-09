// ── 2D spell sprite definitions (ObjectStore paths) ──────────────────────────
//
// Mirrors grudge-builder spellAnimations.ts entries referenced by vfxEffectCatalog.
// Sheets are horizontal strips unless sheetRows is set (dual-row travel/impact).

export type SpellSpriteType = "sheet" | "sequence";

export type SpellSpritePlayMode =
  | "burst"
  | "projectile"
  | "ground"
  | "beam"
  | "aura";

/** How the billboard faces in world space. */
export type SpellSpriteFacing = "ground" | "camera" | "travel";

export interface SpellSpriteDef {
  id: string;
  /** ObjectStore path (leading slash) to the sprite sheet or frame folder. */
  basePath: string;
  frameCount: number;
  fps: number;
  loop: boolean;
  type: SpellSpriteType;
  /** Columns when `type === "sheet"` (single PNG strip). */
  sheetColumns?: number;
  /** Rows for dual-phase sheets (travel row 0, impact row 1). */
  sheetRows?: number;
  /** Active row when sheetRows > 1 (0 = travel, 1 = impact). */
  sheetRow?: number;
  /** Per-frame filename when `type === "sequence"`. Supports {N} and {NN}. */
  framePattern?: string;
  playMode?: SpellSpritePlayMode;
  /** World travel speed (m/s) for projectile playMode. */
  travelSpeed?: number;
  /** Max travel distance (m) before impact row / despawn. */
  travelDistance?: number;
  /** World-space width of the billboard in meters. */
  worldScale?: number;
  facing?: SpellSpriteFacing;
  opacity?: number;
}

/** Catalog spellAnimationId → sprite definition. */
export const SPELL_SPRITE_BY_ID: Record<string, SpellSpriteDef> = {
  lightning_strike_2: {
    id: "lightning_strike_2",
    basePath: "/sprites/effects/lightning/2.png",
    frameCount: 4,
    fps: 16,
    loop: false,
    type: "sheet",
    sheetColumns: 4,
    worldScale: 2.4,
    playMode: "burst",
    facing: "camera",
  },
  inferno_blast: {
    id: "inferno_blast",
    basePath: "/sprites/2d-island/missiles/big_fire.png",
    frameCount: 10,
    fps: 12,
    loop: false,
    type: "sheet",
    sheetColumns: 5,
    sheetRows: 2,
    sheetRow: 1,
    worldScale: 3.6,
    playMode: "burst",
    facing: "ground",
  },
  fire_aura: {
    id: "fire_aura",
    basePath: "/sprites/GrudgeRPGAssets2d/Magic(Projectile)/8imagespritemagic/Fire.png",
    frameCount: 8,
    fps: 10,
    loop: true,
    type: "sheet",
    sheetColumns: 8,
    worldScale: 1.8,
    playMode: "aura",
    facing: "camera",
  },
  ice_burst: {
    id: "ice_burst",
    basePath: "/sprites/effects/ice/frozen.png",
    frameCount: 8,
    fps: 14,
    loop: false,
    type: "sheet",
    sheetColumns: 8,
    worldScale: 2.8,
    playMode: "burst",
    facing: "ground",
  },
  getsuga_slash: {
    id: "getsuga_slash",
    basePath: "/sprites/effects/physical/red_slash_projectile.png",
    frameCount: 4,
    fps: 18,
    loop: true,
    type: "sheet",
    sheetColumns: 4,
    sheetRows: 2,
    sheetRow: 0,
    worldScale: 2.4,
    playMode: "projectile",
    travelSpeed: 10,
    travelDistance: 9,
    facing: "travel",
  },
  origins_fireball: {
    id: "origins_fireball",
    basePath: "/sprites/2d-island/missiles/fireball.png",
    frameCount: 5,
    fps: 12,
    loop: true,
    type: "sheet",
    sheetColumns: 5,
    worldScale: 1.6,
    playMode: "projectile",
    travelSpeed: 8,
    travelDistance: 12,
    facing: "travel",
  },
  frost_wave: {
    id: "frost_wave",
    basePath: "/sprites/effects/ice/frozen.png",
    frameCount: 8,
    fps: 12,
    loop: false,
    type: "sheet",
    sheetColumns: 8,
    worldScale: 4.2,
    playMode: "ground",
    facing: "ground",
  },
  poison_cloud: {
    id: "poison_cloud",
    basePath: "/sprites/GrudgeRPGAssets2d/Magic(Projectile)/8imagespritemagic/poison.png",
    frameCount: 8,
    fps: 10,
    loop: true,
    type: "sheet",
    sheetColumns: 8,
    worldScale: 2.8,
    playMode: "aura",
    facing: "ground",
    opacity: 0.85,
  },
  fire_ball: {
    id: "fire_ball",
    basePath: "/sprites/magic/fire_ball",
    frameCount: 8,
    fps: 14,
    loop: false,
    type: "sequence",
    framePattern: "Fire Ball_Frame_{NN}.png",
    worldScale: 1.4,
    playMode: "projectile",
    travelSpeed: 7,
    travelDistance: 10,
    facing: "travel",
  },
};

export function spellSpriteForAnimationId(id: string | undefined): SpellSpriteDef | null {
  if (!id) return null;
  return SPELL_SPRITE_BY_ID[id] ?? null;
}

/** Resolve a sequence-frame URL from catalog metadata. */
export function spellSpriteFramePath(def: SpellSpriteDef, frame: number): string {
  if (def.type === "sheet") return def.basePath;
  const n = frame + 1;
  const nn = String(n).padStart(2, "0");
  const pattern = def.framePattern ?? "frame_{NN}.png";
  const file = pattern.replace("{NN}", nn).replace("{N}", String(n));
  return `${def.basePath}/${file}`;
}