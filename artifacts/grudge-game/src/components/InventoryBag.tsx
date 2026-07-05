import { useEffect, useMemo, useState } from "react";
import { Backpack, Info, Sword, Trash2 } from "lucide-react";
import { Slot, KitButton, KitTooltip, RARITY } from "@/components/kit";
import { CANONICAL_SLOTS } from "@/lib/equipmentSlots";
import { usePanelStore } from "@/state/panelStore";
import {
  type InvItem,
  equipFromBag,
  dropBagItem,
  unequipSlot,
  equipBagExpansion,
  unequipBagExpansion,
  inventoryCapacity,
  canEquipBagExpansion,
} from "@/lib/inventory";
import {
  BAG_EXPANSION_SLOT_COUNT,
  SLOTS_PER_BAG_EXPANSION,
} from "@/lib/inventoryCaps";
import {
  GearImg,
  StatRows,
  StatCompareRows,
  CtxItem,
  slotLabel,
} from "@/components/gearShared";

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
  showTrash?: boolean;
  slotSize?: number;
}) {
  const gear = usePanelStore((s) => s.gear);
  const setGear = usePanelStore((s) => s.setGear);
  const [ctx, setCtx] = useState<BagCtx | null>(null);
  const [hover, setHover] = useState<BagHover | null>(null);
  const [inspect, setInspect] = useState<InvItem | null>(null);

  const capacity = inventoryCapacity(gear);
  const used = gear.bag.length;

  const gridCells = useMemo(() => {
    const cells: (InvItem | null)[] = [...gear.bag];
    while (cells.length < capacity) cells.push(null);
    return cells.slice(0, capacity);
  }, [gear.bag, capacity]);

  const doEquip = (itemId: string) => setGear((g) => equipFromBag(g, itemId));
  const doDrop = (itemId: string) => setGear((g) => dropBagItem(g, itemId));

  const unequipById = (itemId: string) =>
    setGear((g) => {
      const slot = (Object.keys(g.equipped) as (keyof typeof g.equipped)[]).find(
        (s) => g.equipped[s]?.id === itemId,
      );
      return slot ? unequipSlot(g, slot) : g;
    });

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
    const equipable = item.invKind === "gear";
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
          title={`${item.name}${item.qty && item.qty > 1 ? ` ×${item.qty}` : ""} — ${equipable ? `${slotLabel(item.slot)} · left-click to equip` : "Drag tools to bag slots below to expand capacity"}`}
          onClick={() => equipable && doEquip(item.id)}
        >
          <GearImg path={item.path} name={item.name} />
          {item.qty != null && item.qty > 1 && (
            <span className="absolute bottom-0.5 right-1 font-mono text-[9px] font-bold text-amber-100">
              {item.qty}
            </span>
          )}
        </Slot>
      </div>
    );
  }

  function ExpansionSlot({ index }: { index: number }) {
    const item = gear.bagExpansions[index] ?? null;
    return (
      <div
        className="relative"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          const id = e.dataTransfer.getData("text/plain");
          if (!id) return;
          const src = gear.bag.find((i) => i.id === id);
          if (!src || !canEquipBagExpansion(src)) return;
          setGear((g) => equipBagExpansion(g, index, id));
        }}
      >
        <Slot
          variant="inventory"
          size={slotSize}
          rarity={item?.rarity}
          title={
            item
              ? `${item.name} — +${SLOTS_PER_BAG_EXPANSION} slots (click to remove)`
              : `Bag slot ${index + 1} — drag a harvest tool here (+${SLOTS_PER_BAG_EXPANSION} cells)`
          }
          onClick={() => item && setGear((g) => unequipBagExpansion(g, index))}
        >
          {item ? (
            <GearImg path={item.path} name={item.name} />
          ) : (
            <Backpack size={Math.round(slotSize * 0.42)} className="text-amber-200/35" />
          )}
        </Slot>
      </div>
    );
  }

  return (
    <div
      className={className}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        const id = e.dataTransfer.getData("text/plain");
        if (!id) return;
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
        <span className="font-mono text-[10px] text-muted-foreground">
          {used}/{capacity}
        </span>
      </div>

      <div className="mb-2">
        <div className="mb-1 text-[9px] uppercase tracking-widest text-muted-foreground">
          Expansion bags (+{SLOTS_PER_BAG_EXPANSION} each)
        </div>
        <div className="flex flex-wrap gap-2">
          {Array.from({ length: BAG_EXPANSION_SLOT_COUNT }, (_, i) => (
            <ExpansionSlot key={`bag-exp-${i}`} index={i} />
          ))}
        </div>
      </div>

      <div
        className="grid gap-2"
        style={{ gridTemplateColumns: `repeat(6, ${slotSize}px)` }}
      >
        {gridCells.map((item, i) =>
          item ? (
            <BagCell key={item.id} item={item} />
          ) : (
            <Slot key={`empty-${i}`} variant="inventory" size={slotSize} rarity="common" className="opacity-40">
              <span />
            </Slot>
          ),
        )}
      </div>

      {showTrash && (
        <div
          className="trash-zone"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            const id = e.dataTransfer.getData("text/plain");
            if (!id) return;
            const inBag = gear.bag.some((it) => it.id === id);
            if (inBag) doDrop(id);
            else unequipById(id);
          }}
        >
          <div className="trash-slot"><Trash2 size={18} /></div>
          <span>Drop items here to destroy</span>
        </div>
      )}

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
                    {hover.item.qty && hover.item.qty > 1 ? ` ×${hover.item.qty}` : ""}
                  </div>
                  <div className="text-[9px] uppercase tracking-wide text-muted-foreground">
                    {hover.item.invKind === "gear"
                      ? `${CANONICAL_SLOTS[hover.item.slot].label} · ${hover.item.rarity}`
                      : `${hover.item.invKind} · T${hover.item.tier ?? 0}`}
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
          {ctx.item.invKind === "gear" && (
            <CtxItem icon={<Sword size={13} />} label="Equip" onClick={() => { doEquip(ctx.item.id); setCtx(null); }} />
          )}
          <CtxItem icon={<Info size={13} />} label="Inspect" onClick={() => { setInspect(ctx.item); setCtx(null); }} />
          <CtxItem icon={<Trash2 size={13} />} label="Drop" tone="red" onClick={() => { doDrop(ctx.item.id); setCtx(null); }} />
        </div>
      )}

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
                    {inspect.invKind} · T{inspect.tier ?? 0}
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