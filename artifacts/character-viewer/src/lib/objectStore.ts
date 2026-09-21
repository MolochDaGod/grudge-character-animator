/** Grudge Studio ObjectStore — shared URL helpers for /viewer HUD icons. */
export const GRUDGE_OBJECT_STORE = "https://molochdagod.github.io/ObjectStore";

export function grudgeAssetUrl(path: string | null | undefined): string {
  if (!path) return "";
  const pathStr = String(path);
  if (/^https?:\/\//i.test(pathStr)) return pathStr;
  return `${GRUDGE_OBJECT_STORE}/${pathStr.replace(/^\//, "")}`;
}

async function fetchJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(`${GRUDGE_OBJECT_STORE}${path}`, { signal });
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

export async function fetchClassesDoc(signal?: AbortSignal) {
  return fetchJson<ClassesDoc>("/api/v1/classes.json", signal);
}

export async function fetchItemsDoc(signal?: AbortSignal) {
  return fetchJson<ItemsDoc>("/api/v1/master-items.json", signal);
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

/** classes.json feed: ability id → icon path for a class. */
export function classAbilityIcon(
  doc: ClassesDoc | undefined | null,
  classId: string,
  skillId: string,
): string | undefined {
  if (!doc?.classes || typeof doc.classes !== "object") return undefined;
  const abilities = doc.classes[classId]?.abilities;
  if (!Array.isArray(abilities)) return undefined;
  const hit = abilities.find((a) => a?.id === skillId);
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