import type { InvItem } from "@/lib/inventory";
import type { ActionBarSlot } from "@/components/actionbar/ActionBar";
import type { RadialMenuItem } from "@/lib/radialMenu";
import { itemIconFor } from "@/lib/itemIcons";
import { Backpack } from "lucide-react";
import { BOTTOM_HOTKEYS, CONSUMABLE_SLOT_COUNT } from "@/components/actionbar/combatHotbarLayout";

const CONSUMABLE_HINT = /potion|elixir|flask|draught|tonic|food|bread|mead|consum/i;
const CONSUMABLE_HOTKEY_OFFSET = 5;

function isConsumable(item: InvItem): boolean {
  return CONSUMABLE_HINT.test(item.name) || CONSUMABLE_HINT.test(item.id);
}

/** All bag items that look like consumables (for radial picker). */
export function bagConsumables(bag: InvItem[]): InvItem[] {
  return bag.filter(isConsumable);
}

export function consumableRadialItems(bag: InvItem[]): RadialMenuItem[] {
  return bagConsumables(bag).map((item) => ({
    id: item.id,
    label: item.name,
    Icon: itemIconFor(item.name),
    tooltip: item.name,
  }));
}

export type ConsumableSlotHandler = (item: InvItem, index: number) => void;

export interface QuickConsumableOptions {
  /** Per-slot assignment overrides (slots 6–7). */
  assignments?: ReadonlyArray<InvItem | null | undefined>;
  /** Quick tap on a slotted consumable. */
  onUse?: ConsumableSlotHandler;
  /** Radial pick — updates the slot assignment. */
  onAssign?: ConsumableSlotHandler;
}

function resolveOptions(
  optsOrOnUse?: QuickConsumableOptions | ConsumableSlotHandler,
): QuickConsumableOptions {
  if (typeof optsOrOnUse === "function") return { onUse: optsOrOnUse };
  return optsOrOnUse ?? {};
}

/** Hotbar slots 6–7 — supports radial assign + slotted item display. */
export function quickConsumableSlots(
  bag: InvItem[],
  optsOrOnUse?: QuickConsumableOptions | ConsumableSlotHandler,
): ActionBarSlot[] {
  const { assignments, onUse, onAssign } = resolveOptions(optsOrOnUse);
  const all = bagConsumables(bag);
  const radial = consumableRadialItems(bag);
  const defaults = all.slice(0, CONSUMABLE_SLOT_COUNT);

  return Array.from({ length: CONSUMABLE_SLOT_COUNT }, (_, i) => {
    const item = assignments?.[i] ?? defaults[i];
    const hotkey = BOTTOM_HOTKEYS[CONSUMABLE_HOTKEY_OFFSET + i];
    const radialSelect =
      radial.length > 1 && onAssign
        ? (_idx: number, picked: RadialMenuItem) => {
            const found = all.find((it) => it.id === picked.id);
            if (found) onAssign(found, i);
          }
        : undefined;

    if (!item) {
      return {
        id: `consumable_${i}`,
        Icon: Backpack,
        hotkey,
        empty: true,
        tooltip: `Consumable slot ${i + 1} — hold to pick from bag`,
        radialItems: radial.length > 1 ? radial : undefined,
        radialTitle: "Consumables",
        onRadialSelect: radialSelect,
      };
    }

    return {
      id: `consumable_${i}_${item.id}`,
      Icon: itemIconFor(item.name),
      hotkey,
      tooltip: `${item.name} — hold for more`,
      onActivate: onUse ? () => onUse(item, i) : undefined,
      radialItems: radial.length > 1 ? radial : undefined,
      radialTitle: "Consumables",
      onRadialSelect: radialSelect,
    };
  });
}