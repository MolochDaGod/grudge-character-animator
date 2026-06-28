import { puterReady } from "@/lib/puter";

const CACHE_TTL_MS = 10 * 60 * 1000;

const OBJECTSTORE_BASE =
  import.meta.env.VITE_OBJECTSTORE_BASE ??
  "https://objectstore.grudge-studio.com";

interface CacheEnvelope<T> {
  value: T;
  expiresAt: number;
}

/**
 * Fetch an ObjectStore feed with optional Puter KV caching (see PUTER-AUDIT-INTEGRATION.md).
 * Falls back to a direct fetch when Puter is unavailable.
 */
export async function cachedObjectStoreFetch<T>(
  cacheKey: string,
  path: string,
): Promise<T> {
  const kvKey = `objectstore:${cacheKey}`;
  const puter = await puterReady();

  if (puter) {
    try {
      const raw = await puter.kv.get(kvKey);
      if (typeof raw === "string" && raw.length > 0) {
        const cached = JSON.parse(raw) as CacheEnvelope<T>;
        if (Date.now() < cached.expiresAt) return cached.value;
      }
    } catch {
      /* cache miss */
    }
  }

  const res = await fetch(`${OBJECTSTORE_BASE}${path}`);
  if (!res.ok) {
    throw new Error(`ObjectStore ${path} failed: HTTP ${res.status}`);
  }
  const value = (await res.json()) as T;

  if (puter) {
    try {
      const envelope: CacheEnvelope<T> = {
        value,
        expiresAt: Date.now() + CACHE_TTL_MS,
      };
      await puter.kv.set(kvKey, JSON.stringify(envelope));
    } catch {
      /* non-fatal */
    }
  }

  return value;
}

/** Canonical weapon skill trees (v3.1.0 feed). */
export function fetchWeaponSkillsFeed<T = unknown>(): Promise<T> {
  return cachedObjectStoreFetch<T>("weaponSkills", "/api/v1/weaponSkills.json");
}