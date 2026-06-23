import { useState } from "react";
import { ItemIcon } from "@/lib/itemIcons";
import { gearIcon, CANONICAL_SLOTS, type EquipSlotId } from "@/lib/equipmentSlots";
import { type InvItem, itemStats } from "@/lib/inventory";

/* ============================================================================
 * Shared gear UI primitives used by both the paper doll (EquipmentLoadout) and
 * the bag (InventoryBag): item-icon-with-fallback, stat rows, compare rows, and
 * the context-menu item. Keeping these in one place means the worn-slot tooltip
 * and the bag tooltip render identically, and there is a single source of truth
 * for how a piece of gear's stats are displayed.
 * ========================================================================== */

export const STAT_LABEL: Record<string, string> = {
  damage: "Damage",
  criticalChance: "Crit Chance",
  block: "Block",
  defense: "Defense",
  health: "Health",
  mana: "Mana",
  resistance: "Resistance",
};
export const PCT_STATS = new Set(["criticalChance", "block", "resistance"]);
export const fmt = (k: string, v: number) => (PCT_STATS.has(k) ? `+${v}%` : `+${v}`);

/** Format a signed delta value (no leading + on the magnitude formatter). */
export const fmtDelta = (k: string, d: number) =>
  `${d > 0 ? "+" : "−"}${Math.abs(d)}${PCT_STATS.has(k) ? "%" : ""}`;

/** Drag source — a bag item (by id) or a worn slot. */
export type DragSrc = { from: "bag"; itemId: string } | { from: "slot"; slot: EquipSlotId };

/** Gear icon (CDN) with a lucide vector fallback, sized to fill a kit slot. */
export function GearImg({ path, name }: { path: string; name: string }) {
  const [failed, setFailed] = useState(false);
  if (!path || failed) return <ItemIcon name={name} size={26} className="opacity-80" />;
  return (
    <img
      src={gearIcon(path)}
      alt=""
      onError={() => setFailed(true)}
      className="pointer-events-none select-none"
      style={{ width: "74%", height: "74%", objectFit: "contain" }}
    />
  );
}

/** Shared derived-stat rows used by both the hover tooltip and the inspect card. */
export function StatRows({ item }: { item: InvItem }) {
  return (
    <div className="space-y-1">
      {Object.entries(itemStats(item)).map(([k, v]) => (
        <div
          key={k}
          className="flex items-center justify-between border-b border-amber-900/15 py-[3px] text-[11px]"
        >
          <span className="text-muted-foreground">{STAT_LABEL[k] ?? k}</span>
          <span className="font-mono font-semibold text-emerald-300">{fmt(k, v)}</span>
        </div>
      ))}
    </div>
  );
}

/**
 * Stat rows for a hovered bag item compared against the item currently worn in
 * the same slot. Shows the hovered item's value plus a per-stat delta: green
 * (+) when it's an upgrade, red (−) when it's a downgrade. Higher is better for
 * every stat in this game, so the sign of the delta maps directly to good/bad.
 */
export function StatCompareRows({ item, equipped }: { item: InvItem; equipped: InvItem }) {
  const next = itemStats(item);
  const cur = itemStats(equipped);
  const keys = Array.from(new Set([...Object.keys(next), ...Object.keys(cur)]));
  return (
    <div className="space-y-1">
      {keys.map((k) => {
        const nv = next[k] ?? 0;
        const cv = cur[k] ?? 0;
        const d = nv - cv;
        return (
          <div
            key={k}
            className="flex items-center justify-between border-b border-amber-900/15 py-[3px] text-[11px]"
          >
            <span className="text-muted-foreground">{STAT_LABEL[k] ?? k}</span>
            <span className="flex items-center gap-1.5 font-mono">
              <span className="font-semibold text-amber-100/90">{fmt(k, nv)}</span>
              <span
                className={
                  d > 0
                    ? "text-emerald-400"
                    : d < 0
                      ? "text-red-400"
                      : "text-muted-foreground/60"
                }
              >
                {d === 0 ? "±0" : fmtDelta(k, d)}
              </span>
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function CtxItem({
  icon,
  label,
  onClick,
  tone = "default",
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  tone?: "default" | "red";
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-2 px-3 py-1.5 text-left text-[12px] transition hover:bg-amber-500/10 ${
        tone === "red" ? "text-red-300/90 hover:bg-red-500/10" : "text-amber-100/90"
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

/** The slot label for an item, e.g. "Main Hand". */
export const slotLabel = (slot: EquipSlotId) => CANONICAL_SLOTS[slot].label;
