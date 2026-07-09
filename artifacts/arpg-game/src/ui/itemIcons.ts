/**
 * Weapon / item icon URLs for ARPG HUD.
 * Prefers public/ui icons when present; falls back to emoji data-URI placeholders
 * only when no asset ships (no broken img tags).
 */
import { WEAPONS_BY_ID } from "@workspace/character-kit";

const BASE = (import.meta.env.BASE_URL ?? "/").replace(/\/+$/, "");

/** Public path for a Kasaya/pack icon file. */
export function uiIconUrl(file: string): string {
  return `${BASE}/ui/kasaya/${file.replace(/^\//, "")}`;
}

const KIND_ICON: Record<string, string> = {
  pistol: "cat-weapons.png",
  rifle: "cat-weapons.png",
  shotgun: "cat-weapons.png",
  smg: "cat-weapons.png",
  bow: "cat-weapons.png",
  melee: "cat-weapons.png",
  unarmed: "cat-weapons.png",
};

/** Resolve a stable icon URL for a weapon catalog id. */
export function weaponIconUrl(weaponId: string): string {
  const w = WEAPONS_BY_ID[weaponId];
  const file = (w && KIND_ICON[w.kind]) || "cat-weapons.png";
  return uiIconUrl(file);
}
