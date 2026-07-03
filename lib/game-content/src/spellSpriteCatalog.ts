export interface SpellSpriteDef {
  id: string;
  type?: string;
  frameCount: number;
  fps: number;
  sheetColumns?: number;
  sheetRows?: number;
  sheetRow?: number;
  basePath?: string;
  worldScale?: number;
  playMode?: string;
  facing?: string;
  travelDistance?: number;
  travelSpeed?: number;
  loop?: boolean;
  opacity?: number;
}

const SPRITES = new Map<string, SpellSpriteDef>();

export function spellSpriteForAnimationId(id: string): SpellSpriteDef | undefined {
  return SPRITES.get(id);
}

export function spellSpriteFramePath(defOrId: SpellSpriteDef | string, frame: number): string | undefined {
  const def = typeof defOrId === "string" ? SPRITES.get(defOrId) : defOrId;
  if (!def) return undefined;
  const base = def.basePath ?? `spell-sprites/${def.id}`;
  return `${base}/${frame}.webp`;
}

export function slideOnGround(
  _x: number,
  _z: number,
  groundY: number,
  _nx: number,
  _ny: number,
  _nz: number,
  lift = 0.04,
): number {
  return groundY + lift;
}