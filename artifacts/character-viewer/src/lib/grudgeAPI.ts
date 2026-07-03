import type { GameEra } from "./gameEras";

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

async function apiFetch<T = unknown>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: { ...authHeaders(), ...(options.headers as Record<string, string> | undefined) },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error((body as { error?: string }).error || `API ${res.status}: ${path}`);
  }
  return res.json() as Promise<T>;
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

export async function createCharacter(params: {
  name: string;
  raceId: string;
  classId: string;
  model3d: Model3dPayload;
  skillLoadouts?: Record<string, unknown>;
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
      equipment: STARTING_EQUIPMENT,
      inventory: STARTING_INVENTORY,
      model3d: {
        ...params.model3d,
        gameEra,
        grudge6: true,
        renderPipeline: "grudge6",
        sourceUrl: params.model3d.sourceUrl ?? "https://character.grudge-studio.com/viewer",
      },
      skillLoadouts: params.skillLoadouts ?? params.model3d.skillLoadouts ?? {},
      equippedWeaponId: null,
      skipAvatarGeneration: false,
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