import { useMemo } from "react";
import type { HarvestToolDef } from "@workspace/game-content";
import { harvestToolIcon } from "@/lib/itemIcons";
import type { RadialMenuItem } from "@/lib/radialMenu";
import { useRadialHold } from "@/hooks/useRadialHold";
import "@/styles/radialMenu.css";

export interface HarvestToolRadialPickerProps {
  tools: HarvestToolDef[];
  activeId: string;
  lockedIds?: ReadonlySet<string>;
  onPick: (toolId: string) => void;
}

/**
 * Compact active-tool chip — hold (mouse or R) to open radial picker at cursor.
 */
export function HarvestToolRadialPicker({
  tools,
  activeId,
  lockedIds,
  onPick,
}: HarvestToolRadialPickerProps) {
  const active = tools.find((t) => t.id === activeId) ?? tools[0];
  const ActiveIcon = active ? harvestToolIcon(active) : harvestToolIcon(tools[0]!);

  const radialItems = useMemo<RadialMenuItem[]>(
    () =>
      tools.map((tool) => ({
        id: tool.id,
        label: tool.label,
        Icon: harvestToolIcon(tool),
        disabled: lockedIds?.has(tool.id),
        tooltip: lockedIds?.has(tool.id) ? `${tool.label} — not acquired` : tool.label,
      })),
    [tools, lockedIds],
  );

  const { onPointerDown, onKeyDown } = useRadialHold({
    items: radialItems,
    centerTitle: "Tools",
    centerSub: "Release to equip",
    theme: "fantasy",
    spreadDeg: radialItems.length > 8 ? 300 : 360,
    holdKey: "r",
    onSelect: (_index, item) => {
      if (!lockedIds?.has(item.id)) onPick(item.id);
    },
  });

  return (
    <div
      role="button"
      tabIndex={0}
      className="tool-radial-trigger"
      onPointerDown={onPointerDown}
      onKeyDown={onKeyDown}
      aria-label={`${active?.label ?? "Tool"}. Hold or press R to open tool picker.`}
      title={`${active?.label ?? "Tool"} — hold to switch (R)`}
      data-testid="tool-radial-trigger"
    >
      <ActiveIcon className="h-4 w-4 shrink-0 text-amber-200" size={16} />
      <span className="truncate max-w-[140px]">{active?.label ?? "Tool"}</span>
      <span className="tool-radial-trigger-hint">Hold R</span>
    </div>
  );
}