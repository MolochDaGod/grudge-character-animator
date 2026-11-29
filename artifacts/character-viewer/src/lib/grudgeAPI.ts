import type { GameEra } from "./gameEras";
import { ATTRIBUTE_NAMES, type AttributePoints } from "../types/grudgeStats";
import { getAuthToken } from "./fleetAuth";
import {
  ENGINE_API_BASE,
  ENGINE_CHARACTER_PATHS,
  ENGINE_ACCOUNT_PATHS,
  type EngineCharacter,
} from "./engineAccount";
import {
  ERA_WARLORDS_CLASSES,
  ERA_WARLORDS_RACES,
  ERA_CHARACTER_PARTS,
  pipelineForEra,
} from "./eraCharacterContract";
import { eraAllowsCharacters, type GameEra } from "./gameEras";

/** Engine Account DB (Railway Postgres) via same-origin /api or direct Railway. */
const API_BASE = ENGINE_API_BASE;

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
  /** Canonical 24-hero prefab slug (race × class starting kit). */
  prefabId?: string | null;
  startingPrefabId?: string | null;
  /** Weapon anim pack bound at bake (sword_shield / longbow / magic / …). */
  animPack?: string | null;
  /** Canonical weapon-skill ids on the 1–6 hotbar at bake. */
  weaponSkillIds?: string[];
  hotbar?: Array<{ id: string; animKey: string; baked: string; label: string }>;
}

export type SavedCharacter = EngineCharacter & {
  model3d?: Model3dPayload | null;
};

/** Playtest unblock — Engine account characterTokens via boss-clear. */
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
  // Account bag is Engine-shared — all heroes on this grudge_id see the same items.
  for (const item of ACCOUNT_STARTER_BAG) {
    try {
      await apiFetch(ENGINE_ACCOUNT_PATHS.inventory, {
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
    await apiFetch(ENGINE_ACCOUNT_PATHS.resourcesAdd, {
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
  slotIndex?: number;
  grudgeDisplayId?: string | null;
  grudgeUuid?: string | null;
  /** When true (default for harvest/tutorial), empty panel equipment — mesh from model3d. */
  unarmedStart?: boolean;
}): Promise<SavedCharacter> {
  const gameEra = (params.gameEra ?? "warlords") as GameEra;
  if (!eraAllowsCharacters(gameEra)) {
    throw new Error(`${gameEra} characters are not enabled.`);
  }

  const grudgeCode =
    params.grudgeDisplayId ||
    params.grudgeUuid ||
    params.model3d.grudgeDisplayId ||
    params.model3d.grudgeCode ||
    null;

  const unarmed = params.unarmedStart !== false && Object.keys(params.model3d.weaponSlots || {}).length === 0;
  const pipeline = pipelineForEra(gameEra);

  // Era-correct race/class (warlords: grudgewar 4-slot camp canon)
  if (gameEra === "warlords") {
    const raceOk = (ERA_WARLORDS_RACES as readonly string[]).includes(params.raceId);
    const classOk = (ERA_WARLORDS_CLASSES as readonly string[]).includes(params.classId);
    if (!raceOk) {
      console.warn("[grudgeAPI] non-canon warlords raceId", params.raceId, "— still saving");
    }
    if (!classOk && !params.unarmedStart) {
      console.warn("[grudgeAPI] non-canon warlords classId", params.classId, "— still saving");
    }
  }

  // Full part envelope — never strip model3d mesh/equip/skills (era gameplay needs them).
  void ERA_CHARACTER_PARTS;

  // POST → Engine Account DB (same characters table as client / warlords / id / grudgewar)
  const character = await apiFetch<SavedCharacter>(ENGINE_CHARACTER_PATHS.create, {
    method: "POST",
    body: JSON.stringify({
      name: params.name,
      raceId: params.raceId,
      classId: params.classId,
      gameEra,
      ...(typeof params.slotIndex === "number" ? { slotIndex: params.slotIndex, slot: params.slotIndex } : {}),
      config: {
        gameEra,
        baseId: params.classId,
        renderPipeline: pipeline,
      },
      // New hero = level 1 (skills/attrs grow in play, not at create)
      level: 1,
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
        grudge6: pipeline === "grudge6",
        renderPipeline: pipeline,
        grudgeDisplayId: grudgeCode,
        grudgeCode: grudgeCode,
        sourceUrl:
          params.model3d.sourceUrl ??
          (gameEra === "voxel"
            ? "https://character.grudge-studio.com/?era=voxel"
            : "https://character.grudge-studio.com/foundry"),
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
  await apiFetch(ENGINE_CHARACTER_PATHS.activate(id), {
    method: "PUT",
    body: JSON.stringify({ gameEra }),
  });
}

export async function getCharactersEnvelope(era?: GameEra) {
  try {
    const query = era ? `?era=${encodeURIComponent(era)}` : "?envelope=1";
    return await apiFetch<{ characters: SavedCharacter[] }>(
      `${ENGINE_CHARACTER_PATHS.list}${query}`,
    );
  } catch {
    return { characters: [] as SavedCharacter[] };
  }
}

/** Account shared bag (all characters) — Engine Account DB. */
export async function getAccountInventory(): Promise<unknown[]> {
  try {
    return await apiFetch<unknown[]>(ENGINE_ACCOUNT_PATHS.inventory);
  } catch {
    return [];
  }
}

export async function getAccountResources(): Promise<Record<string, unknown>> {
  try {
    return await apiFetch<Record<string, unknown>>(ENGINE_ACCOUNT_PATHS.resources);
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
    await apiFetch(ENGINE_CHARACTER_PATHS.detail(characterId), {
      method: "PATCH",
      body: JSON.stringify({ model3d }),
    });
  } catch {
    /* non-blocking — create already persisted model3d */
  }
}

async function mintCharacterCNFT(characterId: string): Promise<void> {
  await apiFetch(ENGINE_CHARACTER_PATHS.mint(characterId), {
    method: "POST",
    body: JSON.stringify({}),
  });
}

export { isAuthenticated } from "./fleetAuth";
