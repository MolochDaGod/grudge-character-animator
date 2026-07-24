import type { GameEra } from "./gameEras";
import { ATTRIBUTE_NAMES, type AttributePoints } from "../types/grudgeStats";
import { getAuthToken } from "./fleetAuth";

const API_BASE =
  import.meta.env.VITE_GRUDGE_API ||
  (typeof window !== "undefined" ? "" : "https://grudge-api-production-0d46.up.railway.app");

function authHeaders(): Record<string, string> {
  const token = getAuthToken();
  return token
    ? { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }
    : { "Content-Type": "application/json" };
}

function formatApiError(body: unknown, status: number, path: string): string {
  if (!body || typeof body !== "object") return `API ${status}: ${path}`;
  const record = body as Record<string, unknown>;
  const err = record.error ?? record.message;
  if (typeof err === "string" && err.trim()) return err;
  if (Array.isArray(err)) {
    const lines = err
      .map((issue) => {
        if (!issue || typeof issue !== "object") return String(issue);
        const i = issue as { path?: unknown[]; message?: string };
        const where = Array.isArray(i.path) && i.path.length ? i.path.join(".") : "field";
        return `${where}: ${i.message ?? "invalid"}`;
      })
      .filter(Boolean);
    if (lines.length) return lines.join("; ");
  }
  if (err && typeof err === "object") {
    try {
      return JSON.stringify(err);
    } catch {
      return `API ${status}: ${path}`;
    }
  }
  return `API ${status}: ${path}`;
}

async function apiFetch<T = unknown>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    credentials: "include",
    headers: { ...authHeaders(), ...(options.headers as Record<string, string> | undefined) },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(formatApiError(body, res.status, path));
  }
  return res.json() as Promise<T>;
}

const ATTR_BASE = 10;

/** Railway insertCharacterSchema expects attributes — base 10 + Foundry allocation. */
export function attributesFromPoints(points?: AttributePoints): Record<string, number> {
  const out: Record<string, number> = {};
  for (const name of ATTRIBUTE_NAMES) {
    out[name] = ATTR_BASE + (points?.[name] ?? 0);
  }
  return out;
}

/**
 * Panel equipment slots (Railway character.equipment).
 * Empty for unarmed/harvest; mesh visuals live in model3d.equippedMeshes / weaponSlots.
 */
const EMPTY_PANEL_EQUIPMENT = {
  Head: null,
  Chest: null,
  Hands: null,
  Legs: null,
  Feet: null,
  Shoulder: null,
  Back: null,
  MainHand: null,
  OffHand: null,
  Accessory1: null,
  Accessory2: null,
};

/** Character-scoped starter bag (tutorial loop). Account bag is seeded separately. */
const STARTING_CHARACTER_INVENTORY = [
  { itemId: "tool_stone_axe", quantity: 1, tier: 1 },
  { itemId: "food_bread", quantity: 3, tier: 1 },
];

/** Account-level shared bag seeds (all characters on this Grudge ID). */
const ACCOUNT_STARTER_BAG = [
  { itemId: "tool_stone_axe", quantity: 1, tier: 1, slot: "tool" },
  { itemId: "mat_wood_scrap", quantity: 10, tier: 1, slot: "material" },
  { itemId: "mat_stone_scrap", quantity: 10, tier: 1, slot: "material" },
  { itemId: "food_bread", quantity: 5, tier: 1, slot: "consumable" },
];

export interface Model3dPayload {
  baseModelId: string;
  equippedMeshes: Record<string, boolean | string>;
  weaponSlots: Record<string, unknown>;
  faceVariant?: string;
  skinColor?: string;
  armorColor?: string;
  capeEnabled?: boolean;
  scale?: number;
  gameEra?: GameEra;
  sourceUrl?: string;
  grudge6?: boolean;
  renderPipeline?: string;
  skillLoadouts?: Record<string, unknown>;
  attributePoints?: Record<string, number>;
  grudgeDisplayId?: string | null;
  grudgeCode?: string | null;
}

export interface SavedCharacter {
  id: string;
  name: string;
  raceId: string;
  classId: string;
  uuid?: string;
  grudgeCode?: string;
  level?: number;
  model3d?: Model3dPayload | null;
  equipment?: Record<string, unknown>;
  inventory?: unknown[];
}

/** Playtest unblock — mirrors POST /api/island/boss-clear on Warlords. */
export async function grantCharacterCreationToken(): Promise<void> {
  await apiFetch("/api/island/boss-clear", {
    method: "POST",
    body: JSON.stringify({ zoneX: 0, zoneY: 0 }),
  });
}

export function isCharacterTokenError(message: string): boolean {
  return /character tokens|defeat a boss/i.test(message);
}

/**
 * Seed shared account inventory after create (account-level bag, not character PATCH).
 * Best-effort — never fails the create handoff.
 */
export async function seedAccountStarterInventory(characterId?: string): Promise<void> {
  for (const item of ACCOUNT_STARTER_BAG) {
    try {
      await apiFetch("/api/account/inventory", {
        method: "POST",
        body: JSON.stringify({
          itemId: item.itemId,
          quantity: item.quantity,
          tier: item.tier,
          slot: item.slot,
          ...(characterId ? { boundToCharacterId: null } : {}),
        }),
      });
    } catch {
      /* already owned / schema variance — non-blocking */
    }
  }
  try {
    await apiFetch("/api/account/resources/add", {
      method: "POST",
      body: JSON.stringify({
        resources: {
          wood: 10,
          stone: 10,
          food: 5,
        },
      }),
    });
  } catch {
    /* resources endpoint shape may vary */
  }
}

export async function createCharacter(params: {
  name: string;
  raceId: string;
  classId: string;
  model3d: Model3dPayload;
  attributePoints?: AttributePoints;
  gameEra?: GameEra;
  grudgeDisplayId?: string | null;
  grudgeUuid?: string | null;
  /** When true (default for harvest/tutorial), empty panel equipment — mesh from model3d. */
  unarmedStart?: boolean;
}): Promise<SavedCharacter> {
  const gameEra = params.gameEra ?? "warlords";
  const grudgeCode =
    params.grudgeDisplayId ||
    params.grudgeUuid ||
    params.model3d.grudgeDisplayId ||
    params.model3d.grudgeCode ||
    null;

  const unarmed = params.unarmedStart !== false && Object.keys(params.model3d.weaponSlots || {}).length === 0;

  const character = await apiFetch<SavedCharacter>("/api/characters", {
    method: "POST",
    body: JSON.stringify({
      name: params.name,
      raceId: params.raceId,
      classId: params.classId,
      gameEra,
      // Production SSOT: new Warlords heroes start at level 20 so home-island / open play unlock.
      level: 20,
      attributes: attributesFromPoints(
        params.attributePoints ?? (params.model3d.attributePoints as AttributePoints | undefined),
      ),
      // Character-scoped inventory (tools/food for tutorial). Account bag seeded after.
      skipStartingGear: true,
      equipment: EMPTY_PANEL_EQUIPMENT,
      inventory: unarmed ? STARTING_CHARACTER_INVENTORY : STARTING_CHARACTER_INVENTORY,
      professionLevels: {},
      grudgeDisplayId: grudgeCode,
      grudgeCode: grudgeCode,
      grudgeUuid: grudgeCode,
      model3d: {
        ...params.model3d,
        gameEra,
        grudge6: true,
        renderPipeline: "grudge6",
        grudgeDisplayId: grudgeCode,
        grudgeCode: grudgeCode,
        sourceUrl: params.model3d.sourceUrl ?? "https://character.grudge-studio.com/foundry",
      },
      // Class skill picks live in model3d — Railway schema expects weapon-slot loadouts.
      skillLoadouts: params.model3d.skillLoadouts ?? {},
      equippedWeaponId: null,
      skipAvatarGeneration: true,
    }),
  });

  // Account bag + resources (shared across heroes on this Grudge ID)
  void seedAccountStarterInventory(character.id);

  mintCharacterCNFT(character.id).catch(() => {});
  return character;
}

export async function activateCharacter(id: string, gameEra: GameEra): Promise<void> {
  await apiFetch(`/api/characters/${id}/activate`, {
    method: "PUT",
    body: JSON.stringify({ gameEra }),
  });
}

export async function getCharactersEnvelope(era?: GameEra) {
  try {
    const query = era ? `?era=${encodeURIComponent(era)}` : "?envelope=1";
    return await apiFetch<{ characters: SavedCharacter[] }>(`/api/characters${query}`);
  } catch {
    return { characters: [] as SavedCharacter[] };
  }
}

/** Account shared bag (all characters). */
export async function getAccountInventory(): Promise<unknown[]> {
  try {
    return await apiFetch<unknown[]>("/api/account/inventory");
  } catch {
    return [];
  }
}

export async function getAccountResources(): Promise<Record<string, unknown>> {
  try {
    return await apiFetch<Record<string, unknown>>("/api/account/resources");
  } catch {
    return {};
  }
}

/**
 * Sync grudge6 mesh slots onto character after create (equipment + model3d).
 * Games load mesh from model3d; panel equipment stays item-UUID based.
 */
export async function patchCharacterModel3d(
  characterId: string,
  model3d: Model3dPayload,
): Promise<void> {
  try {
    await apiFetch(`/api/characters/${characterId}`, {
      method: "PATCH",
      body: JSON.stringify({ model3d }),
    });
  } catch {
    /* non-blocking — create already persisted model3d */
  }
}

async function mintCharacterCNFT(characterId: string): Promise<void> {
  await apiFetch(`/api/characters/${characterId}/mint`, {
    method: "POST",
    body: JSON.stringify({}),
  });
}

export { isAuthenticated } from "./fleetAuth";
