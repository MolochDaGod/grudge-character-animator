/* Apply canonical starter inventory from master-items.json when the hero bag is empty. */

import { fetchItems } from "@/lib/grudge-api";
import {
  buildHeroStarterBag,
  enrichGearFromCatalog,
  hydrateBagFromCatalog,
  invItemFromCatalog,
} from "@/lib/catalogInventory";
import { EMPTY_GEAR, type GearState } from "@/lib/inventory";
import { emptyBagExpansions } from "@/lib/inventoryCaps";

export async function ensureHeroStarterGear(gear: GearState): Promise<GearState> {
  const doc = await fetchItems();
  const worn = Object.values(gear.equipped).filter(Boolean).length;
  const hasBag = gear.bag.length > 0;

  if (hasBag || worn > 0) {
    return enrichGearFromCatalog(doc, {
      ...gear,
      bagExpansions: gear.bagExpansions ?? emptyBagExpansions(),
    });
  }

  return {
    equipped: {},
    bag: buildHeroStarterBag(doc),
    bagExpansions: gear.bagExpansions ?? emptyBagExpansions(),
  };
}

export async function hydrateGearFromCatalogRows(
  inventory: Array<{ itemId: string; quantity: number; tier?: number }> | null | undefined,
): Promise<GearState> {
  const doc = await fetchItems();
  if (!inventory?.length) return EMPTY_GEAR;
  return enrichGearFromCatalog(doc, {
    equipped: {},
    bag: hydrateBagFromCatalog(doc, inventory),
    bagExpansions: emptyBagExpansions(),
  });
}

export async function resolveBagExpansionFromCatalog(
  itemId: string,
): Promise<import("@/lib/inventory").InvItem | null> {
  const doc = await fetchItems();
  const hit = doc.items.find((i) => i.uuid === itemId || i.id === itemId);
  return hit ? invItemFromCatalog(hit, `exp-${itemId}`) : null;
}