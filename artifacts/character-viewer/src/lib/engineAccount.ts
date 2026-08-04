/**
 * Engine Account Database — fleet SSOT client for character.grudge-studio.com
 *
 * ───────────────────────────────────────────────────────────────────────────
 * ONE TRUTH (grudge-production-wiring + gameDataContract)
 *
 *   Identity UI     → https://id.grudge-studio.com
 *   Account DB      → Railway Postgres (grudge-api-production) via same-origin /api/*
 *                     users · accounts · characters · account_inventory · resources
 *   NOT SSOT        → localStorage alone · D1 · Puter KV · per-game private character DBs
 *
 * Scope rules
 *   Account  → bag, resources, GBUX, characterTokens, eraSlots, wallet
 *   Character→ UUID row, equipment, model3d/mesh, professions XP, attributes
 *   Shared   → all games that proxy /api/characters + /api/account hit THIS db
 *              (character.* · client.* · grudgewarlords.com · id.* · Railway direct)
 *
 * Token keys (read all, write all): grudge_auth_token · grudge_session_token ·
 *   grudge.token · sso_token
 *
 * Best practices
 *   1. Browser always uses same-origin /api (Pages worker → Railway)
 *   2. Bearer JWT on every mutating call
 *   3. One grudge_id per human → many character UUIDs
 *   4. Activate character before play handoff
 *   5. Never invent a second roster store on Foundry
 * ───────────────────────────────────────────────────────────────────────────
 */

import {
  getAuthToken,
  getGrudgeId,
  getDisplayName,
  isAuthenticated,
  ensureFleetSession,
} from "./fleetAuth";
import type { GameEra } from "./gameEras";
import { productSlotCap } from "./eraCharacterContract";

/** Canonical Engine game-data host (accounts + characters Postgres). */
export const ENGINE_ACCOUNTS_API =
  "https://grudge-api-production-0d46.up.railway.app" as const;

/** Public Grudge ID gateway — login UI only; never put passwords on satellites. */
export const ENGINE_IDENTITY_GATEWAY = "https://id.grudge-studio.com" as const;

/**
 * Browser API base: empty = same-origin `/api/*` (Pages _worker → Railway).
 * SSR/dev fallback hits Railway direct.
 */
export const ENGINE_API_BASE =
  import.meta.env.VITE_GRUDGE_API ||
  (typeof window !== "undefined" ? "" : ENGINE_ACCOUNTS_API);

/** Account-scoped paths (shared bag / profile). */
export const ENGINE_ACCOUNT_PATHS = {
  me: "/api/auth/me",
  account: "/api/account",
  inventory: "/api/account/inventory",
  resources: "/api/account/resources",
  resourcesAdd: "/api/account/resources/add",
  wallet: "/api/wallet",
  health: "/api/health",
} as const;

/** Character-scoped paths (per hero UUID). */
export const ENGINE_CHARACTER_PATHS = {
  list: "/api/characters",
  create: "/api/characters",
  detail: (id: string) => `/api/characters/${encodeURIComponent(id)}`,
  activate: (id: string) => `/api/characters/${encodeURIComponent(id)}/activate`,
  progress: (id: string) => `/api/characters/${encodeURIComponent(id)}/progress`,
  equip: (id: string) => `/api/characters/${encodeURIComponent(id)}/equip`,
  mint: (id: string) => `/api/characters/${encodeURIComponent(id)}/mint`,
} as const;

export interface EngineAccount {
  id: string;
  userId?: string;
  grudgeId?: string;
  displayName?: string | null;
  characterTokens?: number;
  gbuxBalance?: number;
  gold?: number;
  /** 4 eras × 4 slots: warlords/grudge6 · nexus/toon · voxel · armada */
  eraSlots?: Record<
    string,
    { max: number; activeCharacterId: string | null }
  >;
  walletAddress?: string | null;
  homeIslandId?: string | null;
}

export interface EngineCharacter {
  id: string;
  name: string;
  raceId: string;
  classId: string;
  level?: number;
  gameEra?: string;
  grudgeCode?: string;
  uuid?: string;
  model3d?: Record<string, unknown> | null;
  equipment?: Record<string, unknown> | null;
  inventory?: unknown[];
  accountId?: string | null;
  userId?: string;
}

export interface EngineSession {
  authenticated: boolean;
  grudgeId: string;
  displayName: string;
  account: EngineAccount | null;
  characters: EngineCharacter[];
  inventory: unknown[];
  resources: Record<string, unknown>;
  /** Same account id every fleet game should see for this JWT. */
  engineAccountId: string | null;
}

function authHeaders(): Record<string, string> {
  const token = getAuthToken();
  return token
    ? { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }
    : { "Content-Type": "application/json" };
}

async function engineFetch<T = unknown>(
  path: string,
  options: RequestInit = {},
): Promise<{ ok: boolean; status: number; data: T | null; error?: string }> {
  try {
    const res = await fetch(`${ENGINE_API_BASE}${path}`, {
      ...options,
      credentials: "include",
      headers: { ...authHeaders(), ...(options.headers as Record<string, string>) },
    });
    const data = (await res.json().catch(() => null)) as T | null;
    if (!res.ok) {
      const err =
        data && typeof data === "object" && "error" in (data as object)
          ? String((data as { error?: unknown }).error)
          : `HTTP ${res.status}`;
      return { ok: false, status: res.status, data, error: err };
    }
    return { ok: true, status: res.status, data };
  } catch (e) {
    return {
      ok: false,
      status: 0,
      data: null,
      error: e instanceof Error ? e.message : "network",
    };
  }
}

/** GET Engine account row (shared across all Grudge Studio games). */
export async function fetchEngineAccount(): Promise<EngineAccount | null> {
  const r = await engineFetch<EngineAccount>(ENGINE_ACCOUNT_PATHS.account);
  return r.ok && r.data ? r.data : null;
}

/** GET shared account bag. */
export async function fetchEngineInventory(): Promise<unknown[]> {
  const r = await engineFetch<unknown[]>(ENGINE_ACCOUNT_PATHS.inventory);
  if (!r.ok || !r.data) return [];
  return Array.isArray(r.data) ? r.data : [];
}

/** GET account resources (wood/stone/food pool). */
export async function fetchEngineResources(): Promise<Record<string, unknown>> {
  const r = await engineFetch<Record<string, unknown>>(ENGINE_ACCOUNT_PATHS.resources);
  if (!r.ok || !r.data) return {};
  return typeof r.data === "object" ? r.data : {};
}

/**
 * List characters for this Grudge ID from Engine Postgres.
 * Same roster as client.grudge-studio.com / grudgewarlords.com.
 */
export async function fetchEngineCharacters(
  era?: GameEra,
): Promise<EngineCharacter[]> {
  const q = era ? `?era=${encodeURIComponent(era)}` : "?envelope=1";
  const r = await engineFetch<
    EngineCharacter[] | { characters?: EngineCharacter[] }
  >(`${ENGINE_CHARACTER_PATHS.list}${q}`);
  if (!r.ok || !r.data) return [];
  if (Array.isArray(r.data)) return r.data;
  return r.data.characters ?? [];
}

/** Persist grudge_account_id from Engine so all fleet apps share active-character keys. */
export function bindEngineAccountLocal(account: EngineAccount | null): void {
  if (!account) return;
  const gid = account.grudgeId || account.userId || account.id;
  if (gid) {
    localStorage.setItem("grudge_id", gid);
    localStorage.setItem("grudge_account_id", gid);
    localStorage.setItem("grudge_user_id", gid);
  }
  if (account.id) {
    localStorage.setItem("grudge_engine_account_uuid", account.id);
  }
  if (account.displayName) {
    localStorage.setItem("grudge_username", account.displayName);
  }
  const warlordsSlot = account.eraSlots?.warlords?.activeCharacterId;
  if (warlordsSlot) {
    localStorage.setItem("grudge_active_character", warlordsSlot);
    localStorage.setItem(`gruda_active_character_${gid || "guest"}`, warlordsSlot);
  }
}

/**
 * Full Engine session bootstrap for Foundry hub.
 * Call after ensureFleetSession() so JWT is present.
 */
export async function loadEngineSession(era?: GameEra): Promise<EngineSession> {
  await ensureFleetSession();

  const authenticated = isAuthenticated();
  const empty: EngineSession = {
    authenticated,
    grudgeId: getGrudgeId(),
    displayName: getDisplayName(),
    account: null,
    characters: [],
    inventory: [],
    resources: {},
    engineAccountId: null,
  };

  if (!authenticated) return empty;

  const [account, characters, inventory, resources] = await Promise.all([
    fetchEngineAccount(),
    fetchEngineCharacters(era),
    fetchEngineInventory(),
    fetchEngineResources(),
  ]);

  bindEngineAccountLocal(account);

  return {
    authenticated: true,
    grudgeId: account?.grudgeId || getGrudgeId(),
    displayName: account?.displayName || getDisplayName(),
    account,
    characters,
    inventory,
    resources,
    engineAccountId: account?.id ?? null,
  };
}

/**
 * Health of the Engine account DB path (for hub diagnostics).
 */
export async function probeEngineAccountDb(): Promise<{
  ok: boolean;
  service?: string;
  database?: string;
  error?: string;
}> {
  const r = await engineFetch<{
    status?: string;
    service?: string;
    database?: string;
  }>(ENGINE_ACCOUNT_PATHS.health);
  if (!r.ok || !r.data) return { ok: false, error: r.error || "unreachable" };
  return {
    ok: r.data.status === "healthy" || r.status === 200,
    service: r.data.service,
    database: r.data.database,
  };
}

/** Active character for era from Engine eraSlots (authoritative). */
export function activeCharacterIdFromAccount(
  account: EngineAccount | null,
  era: GameEra = "warlords",
): string | null {
  return account?.eraSlots?.[era]?.activeCharacterId ?? null;
}

/**
 * Max hero slots for era.
 * Product law = puter.com/app/grudgewar **4** pedestals for Warlords;
 * Engine eraSlots.max is upper bound only (never exceed product cap).
 */
export function maxSlotsForEra(
  account: EngineAccount | null,
  era: GameEra = "warlords",
): number {
  const engineMax = account?.eraSlots?.[era]?.max;
  return productSlotCap(era, engineMax);
}

