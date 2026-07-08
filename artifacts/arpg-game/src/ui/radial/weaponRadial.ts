import { isFirearmKind, WEAPONS, type WeaponDef } from "@workspace/character-kit";
import { openRadialMenu } from "./radialMenuStore";
import type { RadialMenuItem } from "./radialMenuTypes";

/** Firearms on the hold-F radial (no throwables). */
export const RADIAL_WEAPONS: WeaponDef[] = WEAPONS.filter((w) =>
  isFirearmKind(w.kind),
);

const KIND_ICON: Record<string, string> = {
  pistol: "circle-dot",
  shotgun: "target",
  rifle: "crosshair",
};

function weaponToRadialItem(w: WeaponDef): RadialMenuItem {
  const short =
    w.label.length > 14 ? w.label.split(" ")[0]! : w.label;
  return {
    id: w.id,
    label: short,
    iconKey: KIND_ICON[w.kind] ?? "crosshair",
    iconChar: w.kind === "bow" ? "🏹" : undefined,
  };
}

export function openWeaponRadialMenu(x?: number, y?: number): void {
  const items = RADIAL_WEAPONS.map(weaponToRadialItem);
  const spread = items.length <= 4 ? 220 : items.length <= 6 ? 280 : 320;

  openRadialMenu({
    contextId: "weapons",
    items,
    x,
    y,
    centerTitle: "Weapons",
    centerSub: "Release F to equip",
    closeOnOutside: false,
    layout: {
      spreadDeg: spread,
      startAngleDeg: -90,
    },
  });
}