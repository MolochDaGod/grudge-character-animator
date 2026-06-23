import { useEffect, useRef, useState } from "react";
import { Sword, ShieldOff, Info, Trash2, BookOpen } from "lucide-react";
import {
  Slot,
  KitButton,
  KitTooltip,
  RARITY,
  EQUIP_SLOT_TEX,
  tex,
} from "@/components/kit";
import { ItemIcon, SLOT_ICON } from "@/lib/itemIcons";
import {
  CANONICAL_SLOTS,
  LEFT_SLOT_IDS,
  RIGHT_SLOT_IDS,
  gearIcon,
  type EquipSlotId,
} from "@/lib/equipmentSlots";
import { usePanelStore } from "@/state/panelStore";
import {
  type InvItem,
  itemStats,
  equipFromBag,
  unequipSlot,
  dropBagItem,
  dropEquipped,
} from "@/lib/inventory";

/* ============================================================================
 * Interactive equipment loadout — the shared paper doll + bag used by both the
 * Character window (/game/character) and the Main Panel equipment tab
 * (/game/panel). All interactions are live and persisted via panelStore.gear:
 *   - Left-click a worn slot     → unequip
 *   - Left-click a bag item      → equip (swaps any item already in that slot)
 *   - Drag a bag item onto its slot, or drag a worn item back to the bag
 *   - Right-click anything       → context menu (Equip/Unequip · Inspect · Drop)
 *   - Inspect                    → stat tooltip card
 *   - "Open Skill Tree" button   → host-supplied navigation
 * ========================================================================== */

const STAT_LABEL: Record<string, string> = {
  damage: "Damage",
  criticalChance: "Crit Chance",
  block: "Block",
  defense: "Defense",
  health: "Health",
  mana: "Mana",
  resistance: "Resistance",
};
const PCT_STATS = new Set(["criticalChance", "block", "resistance"]);
const fmt = (k: string, v: number) => (PCT_STATS.has(k) ? `+${v}%` : `+${v}`);

/** Shared derived-stat rows used by both the hover tooltip and the inspect card. */
function StatRows({ item }: { item: InvItem }) {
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

/** Format a signed delta value (no leading + on the magnitude formatter). */
const fmtDelta = (k: string, d: number) =>
  `${d > 0 ? "+" : "−"}${Math.abs(d)}${PCT_STATS.has(k) ? "%" : ""}`;

/**
 * Stat rows for a hovered bag item compared against the item currently worn in
 * the same slot. Shows the hovered item's value plus a per-stat delta: green
 * (+) when it's an upgrade, red (−) when it's a downgrade. Higher is better for
 * every stat in this game, so the sign of the delta maps directly to good/bad.
 */
function StatCompareRows({ item, equipped }: { item: InvItem; equipped: InvItem }) {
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

type DragSrc = { from: "bag"; itemId: string } | { from: "slot"; slot: EquipSlotId };
interface CtxState {
  x: number;
  y: number;
  item: InvItem;
  src: DragSrc;
}
interface HoverState {
  x: number;
  y: number;
  item: InvItem;
  /** Where the hovered item lives — bag items compare against the worn slot. */
  from: "bag" | "slot";
}

/** Gear icon (CDN) with a lucide vector fallback, sized to fill a kit slot. */
function GearImg({ path, name }: { path: string; name: string }) {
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

export function EquipmentLoadout({
  onOpenSkillTree,
  portraitSrc = tex("Character_Window/CharacterWindow_Character_Example.png"),
  className = "",
}: {
  onOpenSkillTree?: () => void;
  portraitSrc?: string;
  className?: string;
}) {
  const gear = usePanelStore((s) => s.gear);
  const setGear = usePanelStore((s) => s.setGear);
  const [ctx, setCtx] = useState<CtxState | null>(null);
  const [inspect, setInspect] = useState<InvItem | null>(null);
  const [hover, setHover] = useState<HoverState | null>(null);
  const dragRef = useRef<DragSrc | null>(null);
  // While dragging a bag item, the slot it can land in (highlight target).
  // Non-matching paper-doll slots are dimmed. Cleared on drop / drag-end.
  const [dragTargetSlot, setDragTargetSlot] = useState<EquipSlotId | null>(null);

  // ── Responsive slot sizing ─────────────────────────────────────────────────
  // The paper doll is one CSS grid (3 cols × 6 rows): left slots, a row-spanning
  // portrait, and right slots all share the same row tracks, so every left/right
  // pair is co-axial by construction (no per-slot tuning). Slot size scales with
  // the panel width and is clamped so icons stay tappable on mobile and crisp on
  // desktop; gap and inner padding derive from the slot size to keep the rhythm.
  const gridRef = useRef<HTMLDivElement>(null);
  const [slotSize, setSlotSize] = useState(56);
  useEffect(() => {
    const el = gridRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width ?? 0;
      if (w > 0) setSlotSize(Math.round(Math.min(76, Math.max(48, w * 0.16))));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const gap = Math.round(slotSize * 0.18);

  // Dismiss the context menu on outside click or Escape.
  useEffect(() => {
    if (!ctx) return;
    const close = () => setCtx(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setCtx(null);
    };
    window.addEventListener("click", close);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("click", close);
      window.removeEventListener("keydown", onKey);
    };
  }, [ctx]);

  const doEquip = (itemId: string) => setGear((g) => equipFromBag(g, itemId));
  const doUnequip = (slot: EquipSlotId) => setGear((g) => unequipSlot(g, slot));
  const doDrop = (src: DragSrc) =>
    setGear((g) => (src.from === "bag" ? dropBagItem(g, src.itemId) : dropEquipped(g, src.slot)));

  function SlotCell({ id, style }: { id: EquipSlotId; style?: React.CSSProperties }) {
    const def = CANONICAL_SLOTS[id];
    const item = gear.equipped[id];
    const Placeholder = SLOT_ICON[id];
    const isDragActive = dragTargetSlot !== null;
    const isValidTarget = dragTargetSlot === id;
    return (
      <div
        className="flex items-center justify-center rounded-md transition-all duration-150"
        style={{
          ...style,
          ...(isValidTarget
            ? {
                boxShadow: "0 0 0 2px rgba(251,191,36,0.9), 0 0 14px rgba(251,191,36,0.55)",
              }
            : isDragActive
              ? { opacity: 0.3 }
              : {}),
        }}
        draggable={!!item}
        onMouseEnter={(e) => {
          if (item) setHover({ x: e.clientX, y: e.clientY, item, from: "slot" });
        }}
        onMouseMove={(e) => {
          if (item) setHover({ x: e.clientX, y: e.clientY, item, from: "slot" });
        }}
        onMouseLeave={() => setHover(null)}
        onDragStart={(e) => {
          if (!item) return;
          setHover(null);
          dragRef.current = { from: "slot", slot: id };
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData("text/plain", item.id);
        }}
        onDragEnd={() => {
          dragRef.current = null;
        }}
        onDragOver={(e) => {
          const d = dragRef.current;
          if (d?.from === "bag") e.preventDefault();
        }}
        onDrop={(e) => {
          e.preventDefault();
          const d = dragRef.current;
          dragRef.current = null;
          setDragTargetSlot(null);
          if (d?.from !== "bag") return;
          const it = gear.bag.find((i) => i.id === d.itemId);
          if (it && it.slot === id) doEquip(it.id);
        }}
        onContextMenu={(e) => {
          if (!item) return;
          e.preventDefault();
          setCtx({ x: e.clientX, y: e.clientY, item, src: { from: "slot", slot: id } });
        }}
      >
        <Slot
          variant="equip"
          bgSrc={`Character_Window/Slots/${EQUIP_SLOT_TEX[def.tex]}`}
          size={slotSize}
          rarity={item?.rarity}
          title={
            item
              ? `${item.name} — ${def.label} · left-click to unequip, right-click for options`
              : `${def.label} — empty`
          }
          onClick={item ? () => doUnequip(id) : undefined}
        >
          {item ? (
            <GearImg path={item.path} name={item.name} />
          ) : (
            <Placeholder
              size={Math.round(slotSize * 0.4)}
              className="text-amber-200/25"
            />
          )}
        </Slot>
      </div>
    );
  }

  function BagCell({ item }: { item: InvItem }) {
    const def = CANONICAL_SLOTS[item.slot];
    return (
      <div
        draggable
        onMouseEnter={(e) => setHover({ x: e.clientX, y: e.clientY, item, from: "bag" })}
        onMouseMove={(e) => setHover({ x: e.clientX, y: e.clientY, item, from: "bag" })}
        onMouseLeave={() => setHover(null)}
        onDragStart={(e) => {
          setHover(null);
          dragRef.current = { from: "bag", itemId: item.id };
          setDragTargetSlot(item.slot);
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData("text/plain", item.id);
        }}
        onDragEnd={() => {
          dragRef.current = null;
          setDragTargetSlot(null);
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          setCtx({ x: e.clientX, y: e.clientY, item, src: { from: "bag", itemId: item.id } });
        }}
      >
        <Slot
          variant="inventory"
          size={48}
          rarity={item.rarity}
          title={`${item.name} — ${def.label} · left-click to equip, right-click for options`}
          onClick={() => doEquip(item.id)}
        >
          <GearImg path={item.path} name={item.name} />
        </Slot>
      </div>
    );
  }

  return (
    <div className={className}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <span className="text-[11px] font-bold uppercase tracking-widest text-amber-200/90">
          Equipment
        </span>
        {onOpenSkillTree && (
          <KitButton size="md" onClick={onOpenSkillTree}>
            <span className="inline-flex items-center gap-1.5">
              <BookOpen size={13} /> Open Skill Tree
            </span>
          </KitButton>
        )}
      </div>

      {/* Paper doll — one grid (3 cols × 6 rows). Left slots, the row-spanning
          portrait, and right slots share row tracks, so each left/right pair is
          co-axial by construction at any panel width. */}
      <div
        ref={gridRef}
        className="grid"
        style={{
          gridTemplateColumns: `${slotSize}px minmax(0,1fr) ${slotSize}px`,
          gridTemplateRows: `repeat(6, ${slotSize}px)`,
          gap,
        }}
      >
        {LEFT_SLOT_IDS.map((id, i) => (
          <SlotCell key={id} id={id} style={{ gridColumn: 1, gridRow: i + 1 }} />
        ))}
        <div
          className="flex items-center justify-center overflow-hidden px-1"
          style={{ gridColumn: 2, gridRow: "1 / -1" }}
        >
          <img
            src={portraitSrc}
            alt="character"
            className="max-h-full max-w-full object-contain opacity-90 drop-shadow-[0_0_30px_rgba(0,0,0,0.8)]"
          />
        </div>
        {RIGHT_SLOT_IDS.map((id, i) => (
          <SlotCell key={id} id={id} style={{ gridColumn: 3, gridRow: i + 1 }} />
        ))}
      </div>

      {/* Bag */}
      <div
        className="mt-4"
        onDragOver={(e) => {
          if (dragRef.current?.from === "slot") e.preventDefault();
        }}
        onDrop={(e) => {
          const d = dragRef.current;
          dragRef.current = null;
          if (d?.from !== "slot") return;
          e.preventDefault();
          doUnequip(d.slot);
        }}
      >
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-widest text-amber-200/90">
            Bag
          </span>
          <span className="text-[10px] text-muted-foreground">{gear.bag.length} items</span>
        </div>
        {gear.bag.length === 0 ? (
          <div className="rounded border border-amber-900/30 bg-black/30 px-3 py-4 text-center text-[11px] text-muted-foreground">
            Bag empty — unequip or drop gear to fill it.
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {gear.bag.map((item) => (
              <BagCell key={item.id} item={item} />
            ))}
          </div>
        )}
      </div>

      {/* Hover tooltip — item name, rarity + derived stats. Cursor-anchored and
          clamped to the viewport so it never overflows off-screen. Suppressed
          while a context menu or the inspect modal is open. */}
      {hover && !ctx && !inspect && (
        <div
          className="pointer-events-none fixed z-40"
          style={{
            left: Math.max(8, Math.min(hover.x + 16, window.innerWidth - 226)),
            top: Math.max(8, Math.min(hover.y + 16, window.innerHeight - 220)),
          }}
        >
          {(() => {
            const equipped =
              hover.from === "bag" ? gear.equipped[hover.item.slot] : undefined;
            const compare = equipped && equipped.id !== hover.item.id ? equipped : null;
            return (
              <KitTooltip className="w-[214px]">
                <div className="mb-1.5">
                  <div className="text-[12px] font-bold" style={{ color: RARITY[hover.item.rarity] }}>
                    {hover.item.name}
                  </div>
                  <div className="text-[9px] uppercase tracking-wide text-muted-foreground">
                    {CANONICAL_SLOTS[hover.item.slot].label} · {hover.item.rarity}
                  </div>
                </div>
                {compare ? (
                  <>
                    <StatCompareRows item={hover.item} equipped={compare} />
                    <div className="mt-1.5 flex items-center gap-1 text-[9px] uppercase tracking-wide text-muted-foreground">
                      <span>vs equipped</span>
                      <span className="truncate font-semibold" style={{ color: RARITY[compare.rarity] }}>
                        {compare.name}
                      </span>
                    </div>
                  </>
                ) : (
                  <StatRows item={hover.item} />
                )}
              </KitTooltip>
            );
          })()}
        </div>
      )}

      {/* Context menu */}
      {ctx && (
        <div
          className="fixed z-50 min-w-[150px] overflow-hidden rounded-md border border-amber-900/50 bg-[#160e08] py-1 shadow-[0_8px_24px_rgba(0,0,0,0.7)]"
          style={{ left: Math.min(ctx.x, window.innerWidth - 170), top: Math.min(ctx.y, window.innerHeight - 160) }}
          onClick={(e) => e.stopPropagation()}
          onContextMenu={(e) => e.preventDefault()}
        >
          <div className="border-b border-amber-900/30 px-3 py-1.5 text-[11px] font-bold" style={{ color: RARITY[ctx.item.rarity] }}>
            {ctx.item.name}
          </div>
          {ctx.src.from === "bag" ? (
            <CtxItem icon={<Sword size={13} />} label="Equip" onClick={() => { doEquip(ctx.item.id); setCtx(null); }} />
          ) : (
            <CtxItem icon={<ShieldOff size={13} />} label="Unequip" onClick={() => { doUnequip(ctx.src.from === "slot" ? ctx.src.slot : "mainhand"); setCtx(null); }} />
          )}
          <CtxItem icon={<Info size={13} />} label="Inspect" onClick={() => { setInspect(ctx.item); setCtx(null); }} />
          <CtxItem icon={<Trash2 size={13} />} label="Drop" tone="red" onClick={() => { doDrop(ctx.src); setCtx(null); }} />
        </div>
      )}

      {/* Inspect card */}
      {inspect && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={() => setInspect(null)}>
          <KitTooltip className="w-[260px]" style={{ cursor: "auto" }}>
            <div onClick={(e) => e.stopPropagation()}>
              <div className="mb-2 flex items-center gap-2.5">
                <Slot variant="equip" size={48} rarity={inspect.rarity}>
                  <GearImg path={inspect.path} name={inspect.name} />
                </Slot>
                <div>
                  <div className="text-[13px] font-bold" style={{ color: RARITY[inspect.rarity] }}>
                    {inspect.name}
                  </div>
                  <div className="text-[10px] uppercase tracking-wide text-muted-foreground">
                    {CANONICAL_SLOTS[inspect.slot].label} · {inspect.rarity}
                  </div>
                </div>
              </div>
              <StatRows item={inspect} />
              <div className="mt-3 text-center">
                <KitButton size="md" onClick={() => setInspect(null)}>Close</KitButton>
              </div>
            </div>
          </KitTooltip>
        </div>
      )}
    </div>
  );
}

function CtxItem({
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
