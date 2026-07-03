/** Grudge ObjectStore item database — same feed as info.grudge-studio.com. */

export const OBJECTSTORE_BASE = "https://objectstore.grudge-studio.com";

/** Canonical fleet feed (legacy molochdagod.github.io/ObjectStore redirects here). */
export const GRUDGE_ITEMS_API = `${OBJECTSTORE_BASE}/master-items.json`;

export const ITEM_DB_URL = "https://info.grudge-studio.com/GRUDGE_Item_Database.html";

export interface GrudgeItemRow {
  id: string;
  name: string;
  type?: string;
  tier?: number;
  slot?: string;
  iconUrl?: string;
  description?: string;
}

export interface GrudgeItemsDoc {
  items: GrudgeItemRow[];
}

export function grudgeIconUrl(path: string | undefined): string {
  if (!path) return "";
  if (path.startsWith("http")) return path;
  return `${OBJECTSTORE_BASE}/${path.replace(/^\//, "")}`;
}

let cache: GrudgeItemRow[] | null = null;
let inflight: Promise<GrudgeItemRow[]> | null = null;

export async function fetchGrudgeItems(): Promise<GrudgeItemRow[]> {
  if (cache) return cache;
  if (!inflight) {
    inflight = fetch(GRUDGE_ITEMS_API)
      .then((r) => {
        if (!r.ok) throw new Error(`items ${r.status}`);
        return r.json() as Promise<GrudgeItemsDoc>;
      })
      .then((doc) => {
        cache = doc.items ?? [];
        return cache;
      })
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
}