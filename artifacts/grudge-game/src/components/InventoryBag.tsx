import { useEffect, useState } from "react";
import { Sword, Info, Trash2 } from "lucide-react";
import { Slot, KitButton, KitTooltip, RARITY } from "@/components/kit";
import { CANONICAL_SLOTS } from "@/lib/equipmentSlots";
import { usePanelStore } from "@/state/panelStore";
import {
  type InvItem,
  equipFromBag,
  dropBagItem,
  unequipSlot,
} from "@/lib/inventory";
import {
  GearImg,
  StatRows,
  StatCompareRows,
  CtxItem,
  slotLabel,
} from "@/components/gearShared";

/* ============================================================================
 * InventoryBag — the single, canonical bag (panelStore.gear.bag). It is the one
 * inventory surface in the game: every item shows an icon (with a lucide vector
 * fallback) and is fully usable.
 *   - Left-click an item   → equip it (swaps whatever is in that slot to the bag)
 *   - Right-click an item  → context menu (Equip · Inspect · Drop)
 *   - Hover an item        → stat tooltip, comparing against the worn item
 *   - Drag an item         → drag onto a paper-doll slot to equip, or onto the
 *                            trash zone to destroy (cross-component via the
 *                            HTML5 dataTransfer item id — no shared state needed)
 *   - Drop a worn item here→ unequips it back into the bag
 * It is rendered standalone in the Main Panel's right column and embedded by
 * EquipmentLoadout (the Character window). All state is persisted via gear.
 * ========================================================================== */

interface BagCtx {
  x: number;
  y: number;
  item: InvItem;
}
interface BagHover {
  x: number;
  y: number;
  item: InvItem;
}

export function InventoryBag({
  className = "",
  showTrash = false,
  slotSize = 48,
}: {
  className?: string;
  /** Show a "drop items here to destroy" zone (used in the panel right column). */
  showTrash?: boolean;
  slotSize?: number;
}) {
  const gear = usePanelStore((s) => s.gear);
  const setGear = usePanelStore((s) => s.setGear);
  const [ctx, setCtx] = useState<BagCtx | null>(null);
  const [hover, setHover] = useState<BagHover | null>(null);
  const [inspect, setInspect] = useState<InvItem | null>(null);

  const doEquip = (itemId: string) => setGear((g) => equipFromBag(g, itemId));
  const doDrop = (itemId: string) => setGear((g) => dropBagItem(g, itemId));

  // Dragging a *worn* item onto the bag unequips it. We only have the item id
  // from dataTransfer, so resolve which slot currently holds it.
  const unequipById = (itemId: string) =>
    setGear((g) => {
      const slot = (Object.keys(g.equipped) as (keyof typeof g.equipped)[]).find(
        (s) => g.equipped[s]?.id === itemId,
      );
      return slot ? unequipSlot(g, slot) : g;
    });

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

  function BagCell({ item }: { item: InvItem }) {
    return (
      <div
        draggable
        onMouseEnter={(e) => setHover({ x: e.clientX, y: e.clientY, item })}
        onMouseMove={(e) => setHover({ x: e.clientX, y: e.clientY, item })}
        onMouseLeave={() => setHover(null)}
        onDragStart={(e) => {
          setHover(null);
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData("text/plain", item.id);
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          setCtx({ x: e.clientX, y: e.clientY, item });
        }}
      >
        <Slot
          variant="inventory"
          size={slotSize}
          rarity={item.rarity}
          title={`${item.name} — ${slotLabel(item.slot)} · left-click to equip, right-click for options`}
          onClick={() => doEquip(item.id)}
        >
          <GearImg path={item.path} name={item.name} />
        </Slot>
      </div>
    );
  }

  return (
    <div
      className={className}
      // Accept a worn item dragged in from a paper doll → unequip into the bag.
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        const id = e.dataTransfer.getData("text/plain");
        if (!id) return;
        // Only act if the id belongs to an equipped item (worn → bag). Bag→bag
        // drops are a no-op; the trash zone handles destroy separately.
        const isWorn = Object.values(gear.equipped).some((it) => it?.id === id);
        if (isWorn) {
          e.preventDefault();
          unequipById(id);
        }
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

      {showTrash && (
        <div
          className="trash-zone"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            const id = e.dataTransfer.getData("text/plain");
            if (!id) return;
            // A bag item dropped on the trash is destroyed; a worn item dropped
            // here is unequipped first (then it lives in the bag, not destroyed).
            const inBag = gear.bag.some((it) => it.id === id);
            if (inBag) doDrop(id);
            else unequipById(id);
          }}
        >
          <div className="trash-slot"><Trash2 size={18} /></div>
          <span>Drop items here to destroy</span>
        </div>
      )}

      {/* Hover tooltip — name, rarity + derived stats, comparing against the
          item currently worn in the same slot. Cursor-anchored, clamped to the
          viewport. Suppressed while a context menu or inspect modal is open. */}
      {hover && !ctx && !inspect && (
        <div
          className="pointer-events-none fixed z-40"
          style={{
            left: Math.max(8, Math.min(hover.x + 16, window.innerWidth - 226)),
            top: Math.max(8, Math.min(hover.y + 16, window.innerHeight - 220)),
          }}
        >
          {(() => {
            const equipped = gear.equipped[hover.item.slot];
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
          <CtxItem icon={<Sword size={13} />} label="Equip" onClick={() => { doEquip(ctx.item.id); setCtx(null); }} />
          <CtxItem icon={<Info size={13} />} label="Inspect" onClick={() => { setInspect(ctx.item); setCtx(null); }} />
          <CtxItem icon={<Trash2 size={13} />} label="Drop" tone="red" onClick={() => { doDrop(ctx.item.id); setCtx(null); }} />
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
