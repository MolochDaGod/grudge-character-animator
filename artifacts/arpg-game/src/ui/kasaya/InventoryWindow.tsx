import { useSyncExternalStore } from "react";
import {
  equipSelected,
  getInventoryState,
  itemAt,
  kasayaAsset,
  selectBagSlot,
  sellSelected,
  subscribeInventory,
} from "../inventoryStore";
import { closeOverlay } from "../uiStore";
import { KasayaWindow } from "./KasayaWindow";

const EQUIP_SLOTS = [
  { key: "helm" as const, icon: "slot-helm.png" },
  { key: "neck" as const, icon: "slot-neck.png" },
  { key: "armour" as const, icon: "slot-armour.png" },
  { key: "bracelet" as const, icon: "slot-bracelet.png" },
  { key: "ring" as const, icon: "slot-ring.png" },
  { key: "legs" as const, icon: "slot-legs.png" },
  { key: "boot" as const, icon: "slot-boot.png" },
];

export function InventoryWindow() {
  const inv = useSyncExternalStore(subscribeInventory, getInventoryState, getInventoryState);
  const selected = inv.selectedBagIndex !== null ? itemAt(inv.selectedBagIndex) : null;

  return (
    <KasayaWindow
      title="Inventory"
      gold={inv.gold}
      onClose={() => closeOverlay()}
      frameSrc={kasayaAsset("inventory-frame.png")}
    >
      <div className="kasaya-body">
        <div className="kasaya-equip-col">
          {EQUIP_SLOTS.map((s) => (
            <div
              key={s.key}
              className={`kasaya-equip-slot ${inv.equipped[s.key] ? "kasaya-equip-slot-filled" : ""}`}
              style={{ backgroundImage: `url(${kasayaAsset(s.icon)})` }}
              title={s.key}
            />
          ))}
          <div
            className={`kasaya-equip-slot kasaya-equip-slot-filled`}
            style={{
              backgroundImage: `url(${kasayaAsset("cat-weapons.png")})`,
              marginTop: 8,
              width: 56,
              height: 56,
            }}
            title="Primary weapon"
          />
        </div>

        <div className="kasaya-grid-wrap">
          <div className="kasaya-grid">
            {inv.bag.map((slot, i) => {
              const entry = slot.itemId ? itemAt(i) : null;
              const isSelected = inv.selectedBagIndex === i;
              const isEquipped = slot.itemId && inv.equipped.primary === slot.itemId;
              return (
                <button
                  key={i}
                  type="button"
                  className={`kasaya-slot ${isSelected ? "kasaya-slot-selected" : ""} ${isEquipped ? "kasaya-slot-equipped" : ""}`}
                  onClick={() => selectBagSlot(i)}
                  title={entry?.item.name ?? `Slot ${i + 1}`}
                >
                  {entry && (
                    <>
                      <img src={entry.item.icon} alt="" />
                      {entry.qty > 1 && <span className="kasaya-slot-qty">{entry.qty}</span>}
                    </>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="kasaya-detail">
          <div
            className="kasaya-describe"
            style={{ backgroundImage: `url(${kasayaAsset("item-describe.png")})` }}
          >
            {selected ? (
              <>
                <div className="kasaya-item-name">{selected.item.name}</div>
                <div className="kasaya-item-desc">{selected.item.description}</div>
                {selected.qty > 1 && (
                  <div className="kasaya-item-price">Stack: {selected.qty}</div>
                )}
                <div className="kasaya-item-price">Sell: {selected.item.sellPrice} G</div>
              </>
            ) : (
              <div className="kasaya-item-desc">Select an item from your bag.</div>
            )}
          </div>
          <div className="kasaya-actions">
            <button type="button" className="kasaya-action-btn" onClick={() => equipSelected()}>
              <img src={kasayaAsset("btn-buy-sell.png")} alt="" />
              <span>Equip</span>
            </button>
            <button type="button" className="kasaya-action-btn" onClick={() => sellSelected()}>
              <img src={kasayaAsset("btn-sell-buy.png")} alt="" />
              <span>Sell</span>
            </button>
          </div>
        </div>
      </div>
      <p className="kasaya-footer-hint">I — inventory · B — shop · Esc — close</p>
    </KasayaWindow>
  );
}