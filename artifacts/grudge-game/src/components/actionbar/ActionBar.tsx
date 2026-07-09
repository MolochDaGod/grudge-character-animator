import { Slot } from "@/components/kit";
import type { IconCmp } from "@/lib/itemIcons";
import type { RadialMenuItem } from "@/lib/radialMenu";

/* ============================================================================
 * ActionBar — the ONE data-driven action-bar renderer.
 *
 * Every surface (Panel, Game HUD, World) feeds this the same normalized slot
 * array and gets an identical bar back. The bar is purely a function of its
 * `slots` data — no surface hand-rolls its own slot markup, hotkey badge, cost
 * pip, or cooldown sweep. An icon is either a raster `iconUrl` (real
 * ObjectStore art, used by the HUD) OR a lucide `Icon` component (used by World
 * and Panel). NEVER an emoji.
 * ========================================================================== */

export interface ActionBarSlot {
  /** Stable React key + identity (game-content skill id where applicable). */
  id: string;
  /** Raster icon URL — wins over `Icon` when present. */
  iconUrl?: string;
  /** Vector icon component (lucide). Used when no `iconUrl`. */
  Icon?: IconCmp;
  /** Formatted hotkey label, e.g. "1", "Q" (from the shared keybind source). */
  hotkey?: string;
  selected?: boolean;
  /** 0..1 cooldown sweep (covers from top). */
  cooldown?: number;
  /** Resource cost pip (top-left). */
  cost?: { value: number; kind: "mana" | "stamina" } | null;
  /** Empty / unbound slot — dimmed and inert. */
  empty?: boolean;
  tooltip?: string;
  onActivate?: () => void;
  /** Hold pointer to open radial picker when more than one choice exists. */
  radialItems?: RadialMenuItem[];
  radialTitle?: string;
  onRadialSelect?: (index: number, item: RadialMenuItem) => void;
}

export function ActionBar({
  slots,
  size = 50,
  className = "",
}: {
  slots: ActionBarSlot[];
  size?: number;
  className?: string;
}) {
  return (
    <div className={`flex items-end gap-1.5 ${className}`}>
      {slots.map((s) => {
        const Icon = s.Icon;
        return (
          <Slot
            key={s.id}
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
      })}
    </div>
  );
}
