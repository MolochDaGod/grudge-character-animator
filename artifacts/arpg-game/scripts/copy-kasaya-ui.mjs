/**
 * Copy Kasaya's Frames shop/inventory UI assets into arpg-game/public/ui/kasaya/
 * for the 2D inventory + shop overlay layer.
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ARPG_ROOT = resolve(fileURLToPath(import.meta.url), "../..");
const KASAYA_ROOT = join(
  process.env.USERPROFILE ?? process.env.HOME ?? "",
  "Documents/_extracted/ui/Kasaya's Frames/Inventory & chests",
);
const DEST = join(ARPG_ROOT, "public/ui/kasaya");

/** [source relative to KASAYA_ROOT, dest filename] */
const FILES = [
  ["2/shop/shop frame.png", "shop-frame.png"],
  ["2/inventory frame.png", "inventory-frame.png"],
  ["2/brown slot.png", "slot-brown.png"],
  ["2/hotbar frame.png", "hotbar-frame.png"],
  ["2/confirm.png", "confirm.png"],
  ["2/x.png", "close.png"],
  ["2/+.png", "plus.png"],
  ["2/-.png", "minus.png"],
  ["2/stats.png", "stats.png"],
  ["2/armour.png", "slot-armour.png"],
  ["2/helm.png", "slot-helm.png"],
  ["2/boot.png", "slot-boot.png"],
  ["2/ring.png", "slot-ring.png"],
  ["2/neck.png", "slot-neck.png"],
  ["2/bracelet.png", "slot-bracelet.png"],
  ["2/legs.png", "slot-legs.png"],
  ["2/shop/weapons.png", "cat-weapons.png"],
  ["2/shop/potions.png", "cat-potions.png"],
  ["2/shop/armors.png", "cat-armors.png"],
  ["2/shop/crafting.png", "cat-crafting.png"],
  ["2/shop/abilities.png", "cat-abilities.png"],
  ["2/shop/all.png", "cat-all.png"],
  ["2/shop/+.PNG", "shop-plus.png"],
  ["2/shop/-.PNG", "shop-minus.png"],
  ["2/shop/buy and sell  button.png", "btn-buy-sell.png"],
  ["2/shop/sell and buy.png", "btn-sell-buy.png"],
  ["2/shop/money here.PNG", "money-bar.png"],
  ["2/shop/CENA.PNG", "price-tag.png"],
  ["2/shop/x.png", "shop-close.png"],
  ["1/slots 8x5.png", "grid-8x5.png"],
  ["1/Item describe1.png", "item-describe.png"],
  ["1/inventory1.png", "inventory-panel.png"],
  ["1/slot1.png", "slot-frame.png"],
  ["1/slot2.png", "slot-frame-alt.png"],
];

function copyDir(srcDir, destSub) {
  if (!existsSync(srcDir)) return;
  const destDir = join(DEST, destSub);
  mkdirSync(destDir, { recursive: true });
  for (const name of readdirSync(srcDir)) {
    const full = join(srcDir, name);
    if (!statSync(full).isFile()) continue;
    const safe = name.replace(/\s+/g, "-").toLowerCase();
    copyFileSync(full, join(destDir, safe));
  }
}

mkdirSync(DEST, { recursive: true });

let copied = 0;
for (const [rel, destName] of FILES) {
  const src = join(KASAYA_ROOT, rel);
  if (!existsSync(src)) {
    console.warn(`[copy-kasaya-ui] skip missing: ${rel}`);
    continue;
  }
  copyFileSync(src, join(DEST, destName));
  copied++;
}

// User-provided icon sheet exports (session assets)
const SESSION_ICONS = join(
  process.env.USERPROFILE ?? "",
  ".grok/sessions/C%3A%5CUsers%5Cnugye/019f0760-e640-7d30-9624-2b27caddade1/assets",
);
copyDir(SESSION_ICONS, "icons");

console.log(`[copy-kasaya-ui] ${copied} frame assets → public/ui/kasaya/`);
if (existsSync(join(DEST, "icons"))) {
  console.log(`[copy-kasaya-ui] session icons → public/ui/kasaya/icons/`);
}