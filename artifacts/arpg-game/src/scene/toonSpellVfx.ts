/**
 * Toon kit spell travel — same pool pattern as shooting.ts tracers.
 * Visual-only bolts from the hand; baked magic clips sell the throw.
 */
import * as THREE from "three";

export type ToonSpellId = "frost" | "storm" | "ember" | "nova";

const COLOR: Record<ToonSpellId, number> = {
  frost: 0x7dd3fc,
  storm: 0x93c5fd,
  ember: 0xfb923c,
  nova: 0xfde68a,
};

export interface SpellBolt {
  active: boolean;
  from: THREE.Vector3;
  to: THREE.Vector3;
  t: number;
  life: number;
  color: number;
}

const LIFE = 0.42;
export const spellBolts: SpellBolt[] = Array.from({ length: 12 }, () => ({
  active: false,
  from: new THREE.Vector3(),
  to: new THREE.Vector3(),
  t: 0,
  life: LIFE,
  color: 0xffffff,
}));

const _dir = new THREE.Vector3();

export function spawnToonSpell(
  id: ToonSpellId,
  origin: THREE.Vector3,
  forward: THREE.Vector3,
  range = 12,
): void {
  const slot = spellBolts.find((b) => !b.active);
  if (!slot) return;
  _dir.copy(forward);
  _dir.y = 0;
  if (_dir.lengthSq() < 1e-6) _dir.set(0, 0, 1);
  else _dir.normalize();
  slot.active = true;
  slot.from.copy(origin);
  slot.to.copy(origin).addScaledVector(_dir, range);
  slot.to.y = origin.y;
  slot.t = 0;
  slot.life = id === "nova" ? 0.55 : LIFE;
  slot.color = COLOR[id];
}

export function tickToonSpells(dt: number): void {
  for (const b of spellBolts) {
    if (!b.active) continue;
    b.t += dt;
    if (b.t >= b.life) b.active = false;
  }
}
