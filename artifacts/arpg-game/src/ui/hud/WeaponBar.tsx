import { useSyncExternalStore } from "react";
import { WEAPONS, isFirearmKind } from "@workspace/character-kit";
import { equipWeapon, getInventoryState, subscribeInventory } from "../inventoryStore";
import { weaponIconUrl } from "../itemIcons";
import { getWeaponState, subscribeWeaponState } from "../../scene/weaponState";

/** Firearm strip for the bottom bar (grenade excluded — use G throw). */
const WHEEL_WEAPONS = WEAPONS.filter((w) => isFirearmKind(w.kind));

/** Bottom weapon strip — equip firearms from the catalog. */
export function WeaponBar({ ready }: { ready: boolean }) {
  const weaponState = useSyncExternalStore(
    subscribeWeaponState,
    getWeaponState,
    getWeaponState,
  );
  useSyncExternalStore(subscribeInventory, getInventoryState, getInventoryState);

  if (!ready || !weaponState.enabled) return null;

  return (
    <div className="arpg-panel arpg-weapon-bar arpg-hud-interactive">
      {WHEEL_WEAPONS.map((w, i) => {
        const active = weaponState.weaponId === w.id;
        return (
          <button
            key={w.id}
            type="button"
            className={`arpg-weapon-slot ${active ? "arpg-weapon-slot-active" : ""}`}
            title={w.label}
            onClick={() => equipWeapon(w.id)}
          >
            <span className="arpg-weapon-slot-key">{i < 9 ? String(i + 1) : ""}</span>
            <img
              className="arpg-weapon-slot-icon"
              src={weaponIconUrl(w.id)}
              alt=""
              draggable={false}
            />
            <span className="arpg-weapon-slot-label">{w.label.split(" ")[0]}</span>
          </button>
        );
      })}
    </div>
  );
}
