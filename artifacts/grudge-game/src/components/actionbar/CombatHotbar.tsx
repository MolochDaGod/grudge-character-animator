import type { ActionBarSlot } from "@/components/actionbar/ActionBar";
import { RadialHoldSlot } from "@/components/radial/RadialHoldSlot";
import { Slot } from "@/components/kit";
import type { CombatHotbarTheme } from "./combatHotbarLayout";
import {
  BOTTOM_HOTKEYS,
  TOP_HOTKEYS,
} from "./combatHotbarLayout";
import "@/styles/combatHotbar.css";

export interface CombatHotbarProps {
  /** Weapon skills — bottom row slots 1–5. */
  weaponSlots: ActionBarSlot[];
  /** Items / consumables — bottom row slots 6–7. */
  consumableSlots: ActionBarSlot[];
  /** Class skills — top row ⇧1–⇧5. */
  classSlots: ActionBarSlot[];
  /** Extra frames — top row ⇧6–⇧8 (dodge, block, interact, etc.). */
  utilitySlots: ActionBarSlot[];
  theme?: CombatHotbarTheme;
  slotSize?: number;
  className?: string;
}

function renderSlot(s: ActionBarSlot, size: number, theme: CombatHotbarTheme) {
  const Icon = s.Icon;
  const slot = (
    <Slot
      variant="action"
      size={size}
      icon={s.iconUrl}
      cornerText={s.hotkey}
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
      {s.cost && s.cost.value > 0 ? (
        <span
          className={
            "pointer-events-none absolute left-0.5 top-0 text-[9px] font-bold drop-shadow " +
            (s.cost.kind === "mana" ? "text-sky-300" : "text-lime-300")
          }
        >
          {s.cost.value}
        </span>
      ) : null}
    </Slot>
  );

  const radialTheme = theme === "hydra" ? "hydra" : "fantasy";

  return (
    <RadialHoldSlot
      key={s.id}
      radialItems={s.radialItems}
      centerTitle={s.radialTitle}
      theme={radialTheme}
      onRadialSelect={s.onRadialSelect}
    >
      {slot}
    </RadialHoldSlot>
  );
}

function labelRow(
  slots: ActionBarSlot[],
  labels: readonly string[],
  size: number,
  theme: CombatHotbarTheme,
) {
  return slots.map((s, i) =>
    renderSlot({ ...s, hotkey: s.hotkey ?? labels[i] ?? "" }, size, theme),
  );
}

/**
 * HYDRA Game UI Studio combat hotbar — dual row layout.
 * Layout (1): hydra dark chrome · Layout (3) / combat mode: fantasy gold chrome.
 *
 * Bottom: 1–5 weapon skills, 6–7 consumables.
 * Top (Shift): ⇧1–⇧5 class skills, ⇧6–⇧8 utility frames.
 */
export function CombatHotbar({
  weaponSlots,
  consumableSlots,
  classSlots,
  utilitySlots,
  theme = "fantasy",
  slotSize = 50,
  className = "",
}: CombatHotbarProps) {
  const bottom = [...weaponSlots, ...consumableSlots];
  const top = [...classSlots, ...utilitySlots];

  return (
    <div
      className={`combat-hotbar combat-hotbar--${theme} pointer-events-auto ${className}`}
      data-testid="combat-hotbar"
    >
      <div className="combat-hotbar-row combat-hotbar-row--top">
        <span className="combat-hotbar-row-tag">Class</span>
        <div className="combat-hotbar-slots">{labelRow(top, TOP_HOTKEYS, slotSize, theme)}</div>
      </div>
      <div className="combat-hotbar-row combat-hotbar-row--bottom">
        <span className="combat-hotbar-row-tag">Weapon</span>
        <div className="combat-hotbar-slots">{labelRow(bottom, BOTTOM_HOTKEYS, slotSize, theme)}</div>
      </div>
    </div>
  );
}