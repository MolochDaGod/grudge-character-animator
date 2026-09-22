/**
 * Viewer URL contract — one query language, no second identity system.
 *
 *   ?race=human&class=warrior&era=warlords&characterId=<uuid>
 *
 * characterId = Railway characters.id (RFC UUID). GRDG-… is display only.
 */
import { RACES, type RaceConfig } from "../types/races";
import { repoRaceIdFor, type ClassId } from "../types/grudgeClasses";
import { bookIdFromClass, type ClassBookId } from "../types/classBooks";

function findRaceConfig(id: string | null | undefined): RaceConfig | undefined {
  if (!id) return undefined;
  const direct = RACES.find((r) => r.id === id);
  if (direct) return direct;
  const repo = repoRaceIdFor(id);
  return RACES.find((r) => r.id === repo);
}

const CLASS_ALIASES: Record<string, ClassId> = {
  warrior: "warrior",
  raider: "raider",
  berserker: "raider",
  mage: "mage",
  priest: "priest",
  healer: "priest",
  ranger: "ranger",
  archer: "ranger",
  thief: "thief",
  rogue: "thief",
  outlaw: "thief",
  knight: "worge",
  worge: "worge",
  worg: "worge",
  verduror: "verduror",
  mistweaver: "verduror",
};

export interface ViewerQuery {
  race: RaceConfig | null;
  classId: ClassId | null;
  rawClass: string | null;
  bookId: ClassBookId;
  era: string;
  characterId: string | null;
  sex: "male" | "female";
}

function isRfcUuid(raw: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    raw.trim(),
  );
}

export function parseViewerQuery(search = typeof window !== "undefined" ? window.location.search : ""): ViewerQuery {
  const q = new URLSearchParams(search.startsWith("?") ? search : `?${search}`);
  const raceRaw = q.get("race") || q.get("raceId");
  const classRaw = q.get("class") || q.get("classId") || q.get("role");
  const era = (q.get("era") || "warlords").toLowerCase();
  const idRaw = (q.get("characterId") || q.get("char") || "").trim();
  const sexRaw = (q.get("sex") || q.get("gender") || "male").toLowerCase();

  const rawClass = classRaw ? classRaw.toLowerCase() : null;
  const classId = rawClass ? CLASS_ALIASES[rawClass] ?? null : null;
  const sex = sexRaw === "female" || sexRaw === "f" ? "female" : "male";
  return {
    race: findRaceConfig(raceRaw) ?? null,
    classId,
    rawClass,
    bookId: bookIdFromClass(classId, rawClass),
    era,
    characterId: isRfcUuid(idRaw) ? idRaw : null,
    sex,
  };
}

export function readActiveCharacterId(): string | null {
  if (typeof window === "undefined") return null;
  const fromUrl = parseViewerQuery().characterId;
  if (fromUrl) return fromUrl;
  try {
    const ls = localStorage.getItem("grudge_active_character")?.trim();
    return ls && isRfcUuid(ls) ? ls : null;
  } catch {
    return null;
  }
}
