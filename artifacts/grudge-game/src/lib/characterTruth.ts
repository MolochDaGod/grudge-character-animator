/* ============================================================================
 * Character truth API — load/save player heroes via /api/characters (proxied to
 * api.grudge-studio.com on grudge-character-studio.vercel.app).
 * ========================================================================== */

import { apiUrl } from "@/lib/apiOrigin";
import {
  authHeaders,
  getActiveCharacterId,
  getGrudgeToken,
  setActiveCharacterId,
} from "@/lib/grudgeAuth";
import {
  API_RACE_TO_KIT,
  unarmedModel3d,
  gearToTruth,
  KIT_RACE_TO_API,
  parseModel3d,
  truthToGear,
  type Model3DField,
} from "@/lib/model3dBridge";
import type { RaceId } from "@workspace/character-kit";
import type { GearState } from "@/lib/inventory";
import { gearToInventoryRows } from "@/lib/catalogInventory";
import { BARE_HAND_TOOL, clampCharacterLevel } from "@workspace/game-content";
import type { LoadoutSelection } from "@/state/panelStore";

export interface CharacterRecord {
  id: string;
  name: string;
  raceId: string;
  classId: string;
  level: number;
  equipment: Record<string, string | null>;
  inventory: Array<{ itemId: string; quantity: number; tier?: number }>;
  model3d?: Partial<Model3DField> | null;
  gameEra?: string;
  activeForEra?: boolean;
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(apiUrl(path), {
    credentials: "include",
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...authHeaders(),
      ...init?.headers,
    },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || `API ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export function kitRaceFromApi(raceId: string): RaceId {
  return API_RACE_TO_KIT[raceId] ?? "barbarians";
}

export function apiRaceFromKit(race: RaceId): string {
  return KIT_RACE_TO_API[race] ?? "barbarian";
}

export async function listCharacters(era = "warlords"): Promise<CharacterRecord[]> {
  const data = await apiFetch<CharacterRecord[] | { characters: CharacterRecord[] }>(
    `/api/characters?era=${era}&envelope=1`,
  );
  return Array.isArray(data) ? data : data.characters;
}

export async function getCharacter(id: string): Promise<CharacterRecord> {
  return apiFetch<CharacterRecord>(`/api/characters/${id}`);
}

export async function createUnarmedCharacter(opts: {
  race: RaceId;
  name?: string;
  classId?: string;
  gameEra?: string;
}): Promise<CharacterRecord> {
  const apiRace = apiRaceFromKit(opts.race);
  const model3d = unarmedModel3d(opts.race);
  return apiFetch<CharacterRecord>("/api/characters", {
    method: "POST",
    body: JSON.stringify({
      name: opts.name ?? "Hero",
      raceId: apiRace,
      classId: opts.classId ?? "warrior",
      gameEra: opts.gameEra ?? "warlords",
      skipStartingGear: true,
      skipAvatarGeneration: true,
      equipment: {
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
      },
      inventory: [],
      model3d: {
        ...model3d,
        renderPipeline: "grudge6",
        grudge6: true,
      },
      attributes: { str: 10, dex: 10, int: 10, vit: 10, wis: 10, lck: 10, cha: 10, end: 10 },
    }),
  });
}

export async function patchCharacter(
  id: string,
  patch: Partial<{
    raceId: string;
    classId: string;
    equipment: Record<string, string | null>;
    inventory: Array<{ itemId: string; quantity: number; tier?: number }>;
    model3d: Model3DField;
    level: number;
  }>,
): Promise<CharacterRecord> {
  return apiFetch<CharacterRecord>(`/api/characters/${id}`, {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
}

/** Apply a character row onto panel state slices. */
export function applyCharacterToPanel(
  char: CharacterRecord,
  setters: {
    setRace: (r: RaceId, opts?: { resetLoadout?: boolean }) => void;
    setGear: (g: GearState) => void;
    setSelectedLoadout: (s: LoadoutSelection) => void;
    setLevel: (n: number) => void;
  },
): { race: RaceId; model3d: Model3DField } {
  const race = kitRaceFromApi(char.raceId);
  const model3d = parseModel3d(race, char.model3d, char.equipment);
  const gear = truthToGear(char.equipment, char.inventory);

  setters.setRace(race, { resetLoadout: false });
  setters.setGear(gear);
  setters.setLevel(clampCharacterLevel(char.level ?? 1));

  const hasEquipped = Object.values(gear.equipped).some(Boolean);
  const hasWeapon = Object.keys(model3d.weaponSlots).length > 0;
  if (hasEquipped && hasWeapon && char.classId) {
    setters.setSelectedLoadout({ kind: "class", classId: char.classId });
  } else {
    setters.setSelectedLoadout({ kind: "harvest", toolId: BARE_HAND_TOOL.id });
  }

  return { race, model3d };
}

/** Serialize current panel gear into a character PATCH payload. */
export function panelToCharacterPatch(
  race: RaceId,
  gear: GearState,
  classId?: string,
): { equipment: Record<string, string | null>; inventory: Array<{ itemId: string; quantity: number }>; model3d: Model3DField; raceId: string; classId?: string } {
  const { equipment, model3d } = gearToTruth(race, gear);
  const inventory = gearToInventoryRows(gear);
  return {
    raceId: apiRaceFromKit(race),
    ...(classId ? { classId } : {}),
    equipment,
    inventory,
    model3d,
  };
}

export function isTruthAuthReady(): boolean {
  return !!getGrudgeToken();
}

export async function loadOrCreateActiveCharacter(
  race: RaceId,
  preferredId?: string | null,
): Promise<CharacterRecord | null> {
  if (!isTruthAuthReady()) return null;

  try {
    const chars = await listCharacters("warlords");
    const storedId = preferredId ?? getActiveCharacterId();
    let char =
      (storedId ? chars.find((c) => c.id === storedId) : null) ??
      chars.find((c) => c.activeForEra) ??
      chars[0];

    if (!char) {
      char = await createUnarmedCharacter({ race });
    }

    setActiveCharacterId(char.id);
    return char;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/\b404\b/.test(msg)) {
      console.error(
        "[characterTruth] /api/characters returned 404 — grudge6 is missing /api/* proxies. " +
          "Redeploy grudge-game with vercel.json / _redirects API rewrites.",
        err,
      );
    } else {
      console.warn("[characterTruth] load failed:", err);
    }
    return null;
  }
}