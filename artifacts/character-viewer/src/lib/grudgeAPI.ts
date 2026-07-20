import type { GameEra } from "./gameEras";
import { ATTRIBUTE_NAMES, type AttributePoints } from "../types/grudgeStats";

const API_BASE =
  import.meta.env.VITE_GRUDGE_API ||
  (typeof window !== "undefined" ? "" : "https://grudge-api-production-0d46.up.railway.app");

function authHeaders(): Record<string, string> {
  const token =
    localStorage.getItem("grudge_auth_token") || localStorage.getItem("access_token") || "";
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

const STARTING_EQUIPMENT = {
  mainHand: null,
  offHand: null,
  head: null,
  chest: null,
  legs: null,
  feet: null,
  back: null,
};

const STARTING_INVENTORY = [
  { itemId: "tool_stone_axe", quantity: 1, tier: 1 },
  { itemId: "food_bread", quantity: 3, tier: 1 },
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
}

export interface SavedCharacter {
  id: string;
  name: string;
  raceId: string;
  classId: string;
  uuid?: string;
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

export async function createCharacter(params: {
  name: string;
  raceId: string;
  classId: string;
  model3d: Model3dPayload;
  attributePoints?: AttributePoints;
  gameEra?: GameEra;
}): Promise<SavedCharacter> {
  const gameEra = params.gameEra ?? "warlords";
  const character = await apiFetch<SavedCharacter>("/api/characters", {
    method: "POST",
    body: JSON.stringify({
      name: params.name,
      raceId: params.raceId,
      classId: params.classId,
      gameEra,
      // Production SSOT: new Warlords heroes start at level 20 so home-island / open play unlock.
      level: 20,
      attributes: attributesFromPoints(params.attributePoints ?? params.model3d.attributePoints as AttributePoints | undefined),
      skipStartingGear: true,
      equipment: STARTING_EQUIPMENT,
      inventory: STARTING_INVENTORY,
      professionLevels: {},
      model3d: {
        ...params.model3d,
        gameEra,
        grudge6: true,
        renderPipeline: "grudge6",
        sourceUrl: params.model3d.sourceUrl ?? "https://character.grudge-studio.com/foundry",
      },
      // Class skill picks live in model3d — Railway schema expects weapon-slot loadouts.
      skillLoadouts: {},
      equippedWeaponId: null,
      skipAvatarGeneration: true,
    }),
  });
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

async function mintCharacterCNFT(characterId: string): Promise<void> {
  await apiFetch(`/api/characters/${characterId}/mint`, {
    method: "POST",
    body: JSON.stringify({}),
  });
}

export { isAuthenticated } from "./fleetAuth";