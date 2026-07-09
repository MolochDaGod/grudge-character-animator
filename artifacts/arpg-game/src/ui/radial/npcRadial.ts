import { openRadialMenu } from "./radialMenuStore";
import type { RadialMenuItem, RadialSelectHandler } from "./radialMenuTypes";

export interface NpcRadialOption {
  label: string;
  iconChar?: string;
  iconKey?: string;
  disabled?: boolean;
  onSelect: () => void;
}

export interface OpenNpcRadialOptions {
  npcId: string;
  npcName: string;
  options: NpcRadialOption[];
  x?: number;
  y?: number;
  centerSub?: string;
  onSelect?: RadialSelectHandler;
}

/**
 * Open a context radial at an NPC (or any world interactable).
 * Call from interact handlers when the player is in range.
 */
export function openNpcRadial(opts: OpenNpcRadialOptions): void {
  const items: RadialMenuItem[] = opts.options.map((o, i) => ({
    id: `${opts.npcId}:${i}`,
    label: o.label,
    iconChar: o.iconChar,
    iconKey: o.iconKey,
    disabled: o.disabled,
  }));

  const actions = opts.options.map((o) => o.onSelect);

  openRadialMenu({
    contextId: `npc:${opts.npcId}`,
    items,
    x: opts.x,
    y: opts.y,
    centerTitle: opts.npcName,
    centerSub: opts.centerSub ?? "Release to choose",
    closeOnOutside: false,
    layout: {
      spreadDeg: items.length <= 4 ? 240 : 300,
    },
    onSelect: (index, item) => {
      opts.onSelect?.(index, item);
      if (!item.disabled) actions[index]?.();
    },
  });
}

/** Demo vendor options — wire to shop / quest flows as they land. */
export function demoVendorRadial(x?: number, y?: number): void {
  openNpcRadial({
    npcId: "demo-vendor",
    npcName: "Quartermaster",
    x,
    y,
    options: [
      {
        label: "Browse wares",
        iconKey: "shopping-bag",
        onSelect: () => console.info("[radial] Browse wares"),
      },
      {
        label: "Sell junk",
        iconChar: "💰",
        onSelect: () => console.info("[radial] Sell junk"),
      },
      {
        label: "Craft",
        iconKey: "hammer",
        onSelect: () => console.info("[radial] Craft"),
      },
      {
        label: "Leave",
        iconChar: "✕",
        onSelect: () => {},
      },
    ],
  });
}