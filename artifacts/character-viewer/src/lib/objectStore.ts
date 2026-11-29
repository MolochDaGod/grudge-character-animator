/** Definitions JSON SSOT — ObjectStore on info.grudge-studio.com. */
export const GRUDGE_INFO_HOST = "https://info.grudge-studio.com";
/** Binary icons / meshes — R2 via assets.grudge-studio.com. */
export const GRUDGE_ASSET_CDN = "https://assets.grudge-studio.com";
/** @deprecated use GRUDGE_INFO_HOST for JSON, GRUDGE_ASSET_CDN for binaries. */
export const GRUDGE_OBJECT_STORE = GRUDGE_INFO_HOST;

export function grudgeAssetUrl(path: string | null | undefined): string {
  if (!path) return "";
  const raw = String(path).trim();
  if (/^https?:\/\//i.test(raw)) return raw;
  return `${GRUDGE_ASSET_CDN}/${raw.replace(/^\//, "")}`;
}

async function fetchJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(`${GRUDGE_INFO_HOST}${path}`, { signal });
  if (!res.ok) throw new Error(`${path} ${res.status}`);
  return res.json() as Promise<T>;
}

export interface WeaponSkillsDoc {
  weaponTypes: Array<{
    id: string;
    name: string;
    slots: Array<{
      skills: Array<{ id: string; name: string; icon?: string; damage?: number; damageType?: string }>;
    }>;
  }>;
}

export interface ClassesDoc {
  classes: Record<
    string,
    {
      id: string;
      name: string;
      abilities: Array<{
        id: string;
        name: string;
        icon?: string;
        iconUrl?: string | null;
      }>;
    }
  >;
}

export interface ItemsDoc {
  items: Array<{
    id?: string;
    uuid: string;
    name: string;
    type: string;
    iconUrl: string;
  }>;
}

export async function fetchWeaponSkillsDoc(signal?: AbortSignal): Promise<WeaponSkillsDoc> {
  try {
    const doc = await fetchJson<WeaponSkillsDoc>("/api/v1/weaponSkills.json", signal);
    if (!doc || typeof doc !== "object") return { weaponTypes: [] };
    if (!Array.isArray((doc as WeaponSkillsDoc).weaponTypes)) {
      return { weaponTypes: [] };
    }
    return doc;
  } catch (e) {
    console.warn("[objectStore] weaponSkills feed unavailable", e);
    return { weaponTypes: [] };
  }
}

export async function fetchClassesDoc(signal?: AbortSignal): Promise<ClassesDoc> {
  try {
    const doc = await fetchJson<ClassesDoc>("/api/v1/classes.json", signal);
    if (!doc || typeof doc !== "object" || !doc.classes) return { classes: {} };
    return doc;
  } catch (e) {
    console.warn("[objectStore] classes feed unavailable", e);
    return { classes: {} };
  }
}

export async function fetchItemsDoc(signal?: AbortSignal): Promise<ItemsDoc> {
  try {
    const doc = await fetchJson<ItemsDoc>("/api/v1/master-items.json", signal);
    if (!doc || typeof doc !== "object") return { items: [] };
    if (!Array.isArray(doc.items)) return { items: [] };
    return doc;
  } catch (e) {
    console.warn("[objectStore] items feed unavailable", e);
    return { items: [] };
  }
}

/** weaponSkills feed: skill id → ObjectStore-relative icon path. */
export function feedIconBySkillId(doc: WeaponSkillsDoc | undefined | null): Map<string, string> {
  const map = new Map<string, string>();
  if (!doc) return map;
  // ObjectStore shape can drift (array | map | missing) — never throw on hub.
  const raw = (doc as { weaponTypes?: unknown }).weaponTypes;
  const list = Array.isArray(raw)
    ? raw
    : raw && typeof raw === "object"
      ? Object.values(raw as Record<string, unknown>)
      : [];
  for (const wt of list as WeaponSkillsDoc["weaponTypes"]) {
    if (!wt || typeof wt !== "object") continue;
    const slots = Array.isArray(wt.slots) ? wt.slots : [];
    for (const slot of slots) {
      const skills = Array.isArray(slot?.skills) ? slot.skills : [];
      for (const sk of skills) {
        if (sk?.id && sk?.icon) map.set(sk.id, sk.icon);
      }
    }
  }
  return map;
}

function skillIdTail(id: string): string {
  const parts = id.split(".");
  return (parts[parts.length - 1] ?? id).replace(/_/g, "-").toLowerCase();
}

/** classes.json feed: ability id / name → icon path for a class. */
export function classAbilityIcon(
  doc: ClassesDoc | undefined | null,
  classId: string,
  skillId: string,
  skillName?: string,
): string | undefined {
  if (!doc?.classes || typeof doc.classes !== "object") return undefined;
  const abilities = doc.classes[classId]?.abilities;
  if (!Array.isArray(abilities)) return undefined;
  const tail = skillIdTail(skillId);
  const nameLc = skillName?.trim().toLowerCase();
  const hit = abilities.find((a) => {
    if (!a) return false;
    if (a.id === skillId) return true;
    if (skillIdTail(String(a.id ?? "")) === tail) return true;
    if (nameLc && String(a.name ?? "").trim().toLowerCase() === nameLc) return true;
    return false;
  });
  if (!hit) return undefined;
  return hit.iconUrl ?? hit.icon;
}

const CONSUMABLE_HINT = /potion|elixir|flask|draught|tonic|food|bread|mead|consum/i;

/** First two consumable-looking items from master-items for hotbar slots 6–7. */
export function studioConsumablePicks(doc: ItemsDoc | undefined | null) {
  if (!doc || !Array.isArray(doc.items)) return [];
  return doc.items
    .filter((it) => it && (it.type === "consumable" || CONSUMABLE_HINT.test(it.name || "")))
    .slice(0, 2);
}