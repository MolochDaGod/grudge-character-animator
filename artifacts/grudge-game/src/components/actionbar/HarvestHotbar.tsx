import type { ActionBarSlot } from "@/components/actionbar/ActionBar";
import { RadialHoldSlot } from "@/components/radial/RadialHoldSlot";
import { Slot } from "@/components/kit";
import { HARVEST_HOTKEYS } from "@/lib/ownedTools";
import type { CombatHotbarTheme } from "./combatHotbarLayout";
import "@/styles/combatHotbar.css";

export interface HarvestHotbarProps {
  slots: ActionBarSlot[];
  theme?: CombatHotbarTheme;
  slotSize?: number;
  className?: string;
}

function renderSlot(s: ActionBarSlot, hotkey: string, size: number) {
  const Icon = s.Icon;
  const slot = (
    <Slot
      variant="action"
      size={size}
      icon={s.iconUrl}
      cornerText={s.hotkey ?? hotkey}
      selected={s.selected}
      cooldown={s.cooldown}
      title={s.tooltip}
      onClick={s.empty ? undefined : s.onActivate}
      className={s.empty ? "opacity-50" : ""}
    >
      {!s.iconUrl && Icon ? (
        <Icon
          className={"h-5 w-5 " + (s.empty ? "text-white/30" : "text-amber-300")}
          size={20}
        />
      ) : null}
    </Slot>
  );

  return (
    <RadialHoldSlot
      key={s.id}
      radialItems={s.radialItems}
      centerTitle={s.radialTitle}
      theme="fantasy"
      onRadialSelect={s.onRadialSelect}
    >
      {slot}
    </RadialHoldSlot>
  );
}

/**
 * HYDRA harvest hotbar — Layout (4): single 8-slot row, fantasy gold chrome.
 * Tool selection lives in ToolStrip above (replaces weapon selector).
 */
export function HarvestHotbar({
  slots,
  theme = "fantasy",
  slotSize = 54,
  className = "",
}: HarvestHotbarProps) {
  return (
    <div
      className={`combat-hotbar combat-hotbar--${theme} combat-hotbar--harvest pointer-events-auto ${className}`}
      data-testid="harvest-hotbar"
    >
      <div className="combat-hotbar-row combat-hotbar-row--harvest">
        <span className="combat-hotbar-row-tag">Gather</span>
        <div className="combat-hotbar-slots combat-hotbar-slots--harvest">
          {slots.map((s, i) => renderSlot(s, HARVEST_HOTKEYS[i] ?? String(i + 1), slotSize))}
        </div>
      </div>
    </div>
  );
}