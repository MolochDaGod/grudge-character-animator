import { useEffect, useRef, useState } from "react";
import { ShieldOff, Info, Trash2, BookOpen } from "lucide-react";
import {
  Slot,
  KitButton,
  KitTooltip,
  RARITY,
  EQUIP_SLOT_TEX,
  tex,
} from "@/components/kit";
import { SLOT_ICON } from "@/lib/itemIcons";
import {
  CANONICAL_SLOTS,
  LEFT_SLOT_IDS,
  RIGHT_SLOT_IDS,
  type EquipSlotId,
} from "@/lib/equipmentSlots";
import { usePanelStore } from "@/state/panelStore";
import {
  type InvItem,
  equipFromBag,
  unequipSlot,
  dropEquipped,
} from "@/lib/inventory";
import { GearImg, StatRows, CtxItem } from "@/components/gearShared";
import { InventoryBag } from "@/components/InventoryBag";

/* ============================================================================
 * Interactive equipment loadout — the shared paper doll used by both the
 * Character window (/game/character) and the Main Panel equipment tab
 * (/game/panel). All interactions are live and persisted via panelStore.gear:
 *   - Left-click a worn slot     → unequip (item returns to the bag)
 *   - Drag a worn item to the bag→ unequip; drag a bag item onto its slot → equip
 *   - Right-click a worn slot     → context menu (Unequip · Inspect · Drop)
 *   - "Open Skill Tree" button   → host-supplied navigation
 * The bag itself is the shared <InventoryBag>; pass showBag={false} to render
 * only the paper doll (the panel shows the bag in its right column instead).
 * ========================================================================== */

interface CtxState {
  x: number;
  y: number;
  item: InvItem;
  slot: EquipSlotId;
}
interface HoverState {
  x: number;
  y: number;
  item: InvItem;
}

export function EquipmentLoadout({
  onOpenSkillTree,
  portraitSrc = tex("Character_Window/CharacterWindow_Character_Example.png"),
  className = "",
  showBag = true,
}: {
  onOpenSkillTree?: () => void;
  portraitSrc?: string;
  className?: string;
  /** Render the bag below the paper doll. The Main Panel sets this false and
   *  shows the single shared bag in its right column instead. */
  showBag?: boolean;
}) {
  const gear = usePanelStore((s) => s.gear);
  const setGear = usePanelStore((s) => s.setGear);
  const [ctx, setCtx] = useState<CtxState | null>(null);
  const [inspect, setInspect] = useState<InvItem | null>(null);
  const [hover, setHover] = useState<HoverState | null>(null);
  // True while a worn slot is being dragged (so we don't try to equip onto a
  // slot from a same-doll drag). Bag→slot equips read the bag via dataTransfer.
  const draggingSlot = useRef(false);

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
  const doDropEquipped = (slot: EquipSlotId) => setGear((g) => dropEquipped(g, slot));

  function SlotCell({ id, style }: { id: EquipSlotId; style?: React.CSSProperties }) {
    const def = CANONICAL_SLOTS[id];
    const item = gear.equipped[id];
    const Placeholder = SLOT_ICON[id];
    return (
      <div
        className="flex items-center justify-center rounded-md transition-all duration-150"
        style={style}
        draggable={!!item}
        onMouseEnter={(e) => {
          if (item) setHover({ x: e.clientX, y: e.clientY, item });
        }}
        onMouseMove={(e) => {
          if (item) setHover({ x: e.clientX, y: e.clientY, item });
        }}
        onMouseLeave={() => setHover(null)}
        onDragStart={(e) => {
          if (!item) return;
          setHover(null);
          draggingSlot.current = true;
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData("text/plain", item.id);
        }}
        onDragEnd={() => {
          draggingSlot.current = false;
        }}
        onDragOver={(e) => {
          // Allow dropping a bag item here (a worn-slot drag onto another slot
          // is ignored on drop).
          if (!draggingSlot.current) e.preventDefault();
        }}
        onDrop={(e) => {
          if (draggingSlot.current) return;
          const dropped = e.dataTransfer.getData("text/plain");
          if (!dropped) return;
          const it = gear.bag.find((i) => i.id === dropped);
          if (it && it.slot === id) {
            e.preventDefault();
            doEquip(it.id);
          }
        }}
        onContextMenu={(e) => {
          if (!item) return;
          e.preventDefault();
          setCtx({ x: e.clientX, y: e.clientY, item, slot: id });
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

      {/* Bag — the single shared inventory. Hidden in the Main Panel, which
          shows it in the right column instead. */}
      {showBag && <InventoryBag className="mt-4" />}

      {/* Hover tooltip — worn item name, rarity + derived stats. Cursor-anchored
          and clamped to the viewport. Suppressed while a context menu or the
          inspect modal is open. */}
      {hover && !ctx && !inspect && (
        <div
          className="pointer-events-none fixed z-40"
          style={{
            left: Math.max(8, Math.min(hover.x + 16, window.innerWidth - 226)),
            top: Math.max(8, Math.min(hover.y + 16, window.innerHeight - 220)),
          }}
        >
          <KitTooltip className="w-[214px]">
            <div className="mb-1.5">
              <div className="text-[12px] font-bold" style={{ color: RARITY[hover.item.rarity] }}>
                {hover.item.name}
              </div>
              <div className="text-[9px] uppercase tracking-wide text-muted-foreground">
                {CANONICAL_SLOTS[hover.item.slot].label} · {hover.item.rarity}
              </div>
            </div>
            <StatRows item={hover.item} />
          </KitTooltip>
        </div>
      )}

      {/* Context menu (worn slot) */}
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
          <CtxItem icon={<ShieldOff size={13} />} label="Unequip" onClick={() => { doUnequip(ctx.slot); setCtx(null); }} />
          <CtxItem icon={<Info size={13} />} label="Inspect" onClick={() => { setInspect(ctx.item); setCtx(null); }} />
          <CtxItem icon={<Trash2 size={13} />} label="Drop" tone="red" onClick={() => { doDropEquipped(ctx.slot); setCtx(null); }} />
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
