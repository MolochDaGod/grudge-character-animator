// Thin adapter over meshCatalog.ts — do not keep a second BRB-only mesh list.
import {
  catalogForRace,
  kitIdForCatalog,
  type MeshCategory as CatalogCategory,
  type MeshEntry,
} from "./meshCatalog";

export type MeshCategory =
  | "head"
  | "body"
  | "arms"
  | "legs"
  | "shoulders"
  | "weapon"
  | "shield"
  | "extras";

export interface MeshDef {
  id: string;
  label: string;
  category: MeshCategory;
  variant: string;
  isDefault?: boolean;
}

export interface MeshCategoryDef {
  id: MeshCategory;
  label: string;
  icon: string;
  single: boolean;
}

export const MESH_CATEGORIES: MeshCategoryDef[] = [
  { id: "head",      label: "Head / Helmet",   icon: "⛑",  single: true },
  { id: "body",      label: "Body / Armor",     icon: "🛡",  single: true },
  { id: "arms",      label: "Arms / Bracers",   icon: "💪",  single: true },
  { id: "legs",      label: "Legs / Greaves",   icon: "🦵",  single: true },
  { id: "shoulders", label: "Shoulder Pads",    icon: "🔱",  single: true },
  { id: "weapon",    label: "Weapon",           icon: "⚔",   single: true },
  { id: "shield",    label: "Shield",           icon: "🛡",  single: true },
  { id: "extras",    label: "Back / Carry",     icon: "🎒",  single: false },
];

function categoryFromLabel(label: string): MeshCategory {
  const l = label.toLowerCase();
  if (l.startsWith("head")) return "head";
  if (l.startsWith("body")) return "body";
  if (l.startsWith("arms")) return "arms";
  if (l.startsWith("legs")) return "legs";
  if (l.startsWith("shoulder")) return "shoulders";
  if (l.startsWith("weapon")) return "weapon";
  if (l.startsWith("shield")) return "shield";
  return "extras";
}

function variantOf(id: string): string {
  const parts = id.split("_");
  return parts[parts.length - 1] || id;
}

function flattenCatalog(cats: CatalogCategory[]): MeshDef[] {
  const out: MeshDef[] = [];
  for (const cat of cats) {
    const category = categoryFromLabel(cat.label);
    cat.meshes.forEach((m: MeshEntry, i: number) => {
      out.push({
        id: m.id,
        label: m.label,
        category,
        variant: variantOf(m.id),
        isDefault: i === 0 && (category === "head" || category === "body" || category === "arms" || category === "legs"),
      });
    });
  }
  return out;
}

/** All six race kits. Prefer catalogForRace(id) at call sites. */
export const ALL_MESHES: MeshDef[] = [
  ...flattenCatalog(catalogForRace("barbarians")),
  ...flattenCatalog(catalogForRace("dwarves")),
  ...flattenCatalog(catalogForRace("high-elves")),
  ...flattenCatalog(catalogForRace("orcs")),
  ...flattenCatalog(catalogForRace("undead")),
  ...flattenCatalog(catalogForRace("western-kingdoms")),
];

export const DEFAULT_VISIBLE_MESHES: Set<string> = new Set(
  ALL_MESHES.filter((m) => m.isDefault).map((m) => m.id),
);

export function getMeshById(id: string): MeshDef | undefined {
  return ALL_MESHES.find((m) => m.id === id);
}

export function getMeshesByCategory(cat: MeshCategory): MeshDef[] {
  return ALL_MESHES.filter((m) => m.category === cat);
}

export function getMeshesForRace(raceId: string): MeshDef[] {
  return flattenCatalog(catalogForRace(kitIdForCatalog(raceId)));
}
