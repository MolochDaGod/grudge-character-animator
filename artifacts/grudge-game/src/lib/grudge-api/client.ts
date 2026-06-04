import type {
  GrudgeClassesDoc,
  GrudgeWeaponSkillsDoc,
  GrudgeWeaponsDoc,
} from "./types";

/** Root of the Grudge Studio ObjectStore (GitHub Pages, no auth). */
export const GRUDGE_API_BASE = "https://molochdagod.github.io/ObjectStore";

/**
 * Resolve an ObjectStore-relative asset path (e.g. a skill/weapon icon) to an
 * absolute URL. Icon paths in the API look like "/icons/pack/weapons/Sword_01.png".
 */
export function grudgeAssetUrl(path: string | null | undefined): string {
  if (!path) return "";
  return `${GRUDGE_API_BASE}/${String(path).replace(/^\//, "")}`;
}

async function fetchJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(`${GRUDGE_API_BASE}${path}`, { signal });
  if (!res.ok) {
    throw new Error(
      `Grudge API request "${path}" failed: ${res.status} ${res.statusText}`,
    );
  }
  return (await res.json()) as T;
}

/** Fetch the live weapon-skills catalog (17 weapon types, 200+ skills). */
export async function fetchWeaponSkills(
  signal?: AbortSignal,
): Promise<GrudgeWeaponSkillsDoc> {
  const doc = await fetchJson<GrudgeWeaponSkillsDoc>(
    "/api/v1/weaponSkills.json",
    signal,
  );
  if (!doc || !Array.isArray(doc.weaponTypes)) {
    throw new Error("Grudge API: unexpected weaponSkills.json shape");
  }
  return doc;
}

/** Fetch the live weapon catalog (139 weapons across 25 categories, 8 tiers). */
export async function fetchWeapons(
  signal?: AbortSignal,
): Promise<GrudgeWeaponsDoc> {
  const doc = await fetchJson<GrudgeWeaponsDoc>("/api/v1/weapons.json", signal);
  if (!doc || typeof doc.categories !== "object") {
    throw new Error("Grudge API: unexpected weapons.json shape");
  }
  return doc;
}

/** Fetch the live class catalog (4 classes + the rank-tier ladder). */
export async function fetchClasses(
  signal?: AbortSignal,
): Promise<GrudgeClassesDoc> {
  const doc = await fetchJson<GrudgeClassesDoc>("/api/v1/classes.json", signal);
  if (!doc || typeof doc.classes !== "object") {
    throw new Error("Grudge API: unexpected classes.json shape");
  }
  return doc;
}
