import type { ActionBarSlot } from "@/components/actionbar/ActionBar";
import {
  Axe,
  Fish,
  Hammer,
  Leaf,
  Pickaxe,
  Shovel,
  Droplets,
  Hand,
} from "lucide-react";
import { HARVEST_HOTBAR_SLOT_COUNT } from "@/lib/ownedTools";

/** Default 8-slot harvest bar — Layout (4) Digit1–8 quick actions. */
export function defaultHarvestHotbarSlots(
  onSlot?: (index: number, actionId: string) => void,
): ActionBarSlot[] {
  const quick = [
    { id: "harvest_use", label: "Use Tool", Icon: Hand },
    { id: "harvest_chop", label: "Chop", Icon: Axe },
    { id: "harvest_mine", label: "Mine", Icon: Pickaxe },
    { id: "harvest_gather", label: "Gather", Icon: Leaf },
    { id: "harvest_plant", label: "Plant / Till", Icon: Shovel },
    { id: "harvest_water", label: "Water", Icon: Droplets },
    { id: "harvest_fish", label: "Fish", Icon: Fish },
    { id: "harvest_craft", label: "Craft Station", Icon: Hammer },
  ];

  return Array.from({ length: HARVEST_HOTBAR_SLOT_COUNT }, (_, i) => {
    const q = quick[i];
    if (q) {
      return {
        id: q.id,
        Icon: q.Icon,
        tooltip: q.label,
        onActivate: onSlot ? () => onSlot(i, q.id) : undefined,
      };
    }
    return { id: `harvest_empty_${i}`, empty: true, tooltip: `Slot ${i + 1}` };
  });
}