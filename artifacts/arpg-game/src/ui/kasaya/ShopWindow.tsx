import { useSyncExternalStore } from "react";
import {
  buyItem,
  getInventoryState,
  kasayaAsset,
  SHOP_CATEGORIES,
  shopItemsForCategory,
  setShopCategory,
  subscribeInventory,
  type InventoryItem,
} from "../inventoryStore";
import { closeOverlay } from "../uiStore";
import { KasayaWindow } from "./KasayaWindow";

export function ShopWindow() {
  const inv = useSyncExternalStore(subscribeInventory, getInventoryState, getInventoryState);
  const items = shopItemsForCategory(inv.shopCategory);

  return (
    <KasayaWindow
      title="Gun Range Shop"
      gold={inv.gold}
      onClose={() => closeOverlay()}
      frameSrc={kasayaAsset("shop-frame.png")}
    >
      <div className="kasaya-body">
        <div className="kasaya-sidebar">
          {SHOP_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              className={`kasaya-cat-btn ${inv.shopCategory === cat.id ? "kasaya-cat-btn-active" : ""}`}
              onClick={() => setShopCategory(cat.id)}
            >
              <img src={cat.icon} alt="" />
              {cat.label}
            </button>
          ))}
        </div>

        <div className="kasaya-grid-wrap">
          <div className="kasaya-grid kasaya-grid-5">
            {items.map((item) => (
              <ShopItemCard key={item.id} item={item} gold={inv.gold} />
            ))}
          </div>
        </div>

        <div className="kasaya-detail">
          <div
            className="kasaya-describe"
            style={{ backgroundImage: `url(${kasayaAsset("item-describe.png")})` }}
          >
            <div className="kasaya-item-name">Range vendor</div>
            <div className="kasaya-item-desc">
              Buy weapons and supplies for the third-person gun range. Equip purchased
              firearms from your inventory (I).
            </div>
            <div className="kasaya-item-price">Category: {inv.shopCategory}</div>
          </div>
          <div className="kasaya-actions">
            <button type="button" className="kasaya-action-btn" onClick={() => closeOverlay("inventory")}>
              <img src={kasayaAsset("btn-buy-sell.png")} alt="" />
              <span>Inventory</span>
            </button>
          </div>
        </div>
      </div>
      <p className="kasaya-footer-hint">Click an item to buy · I inventory · Esc close</p>
    </KasayaWindow>
  );
}

function ShopItemCard({ item, gold }: { item: InventoryItem; gold: number }) {
  const canBuy = gold >= item.price;

  return (
    <button
      type="button"
      className="kasaya-slot"
      onClick={() => buyItem(item.id)}
      disabled={!canBuy}
      title={`${item.name} — ${item.price} G`}
      style={{ opacity: canBuy ? 1 : 0.45 }}
    >
      <img src={item.icon} alt="" />
      <span
        className="kasaya-slot-qty"
        style={{
          backgroundImage: `url(${kasayaAsset("price-tag.png")})`,
          backgroundSize: "contain",
          padding: "2px 6px",
          bottom: 0,
          left: 0,
          right: 0,
          textAlign: "center",
        }}
      >
        {item.price}
      </span>
    </button>
  );
}