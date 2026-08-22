/**
 * Viewer → game launch bridge. Pure transforms shared by the character-viewer
 * (serialize) and grudge-game (hydrate panelStore). No DOM / zustand here.
 */

import { CLASS_BY_ID, type ClassId } from "./classes";
import { CLASS_DEFAULT_WEAPON } from "./classSkillMeta";
import {
  encodeSpawnCode,
  makeEntitySpec,
  specGrudgeId,
  type EntityRaceId,
} from "./entitySpec";
import { masteryTreeForApiWeapon } from "./masteryMap";
import { prefabBakedGlbUrl } from "./prefabBaked";
import { PREFAB_BY_ID, prefabGrudgeId, type PrefabCharacter } from "./prefabs";
import { raceKitId } from "./raceKitMap";
import {
  offhandBagForLoadout,
  prefabLoadout,
  weaponBagForLoadout,
} from "./prefabLoadouts";
import type { WeaponType } from "./index";

/** sessionStorage key — one-shot payload written by the viewer, consumed by /world. */
export const VIEWER_LAUNCH_KEY = "grudge:launch-build:v1";

/**
 * URL-hash prefix for cross-origin handoff (character.* → grudge-studio.com/game).
 * sessionStorage is origin-scoped; the hash survives navigation across subdomains.
 */
export const VIEWER_LAUNCH_HASH_PREFIX = "grudge-launch=";

/** Set by the launcher so /world loads the production tutorial HUD preset. */
export const TUTORIAL_MODE_KEY = "grudge:tutorial-mode";

export type ViewerLaunchMode = "world" | "tutorial";

export { GRUDGE_RACE_TO_KIT } from "./raceKitMap";

/** Viewer tier picks: tier level → chosen skill display names. */
export type ViewerClassPicks = Record<string, Record<number, string[]>>;

/** Class skill bar slot ids (null = empty) — ⇧1..⇧5 in combat HUD. */
export type ClassBarSlots = [
  string | null,
  string | null,
  string | null,
  string | null,
  string | null,
];

export interface ViewerLaunchBuild {
  v: 1;
  mode: ViewerLaunchMode;
  kitRace: string;
  classId: ClassId | null;
  harvestMode: boolean;
  grudgeId: string | null;
  activePrefabId: string | null;
  /** panelStore skillStore slice (`classId:tier` → skill ids). */
  skillStore: Record<string, string[]>;
  /** panelStore attrStore entry for the active class. */
  attributePoints: Record<string, number> | null;
  /** STARTER_BAG item id to equip as mainhand (from prefab weapon). */
  weaponBagId: string | null;
  /** Optional offhand bag item (tome for casters). */
  offhandBagId: string | null;
  /** Full class starter loadout — bag ids to equip in order (slot from item). */
  gearBagIds: string[];
  /** Suggested player level for skill unlocks in tutorial testing. */
  level: number;
  /** panelStore worldClassBar slice for the active class. */
  worldClassBar: ClassBarSlots | null;
  /** Compact EntitySpec spawn code (`GRDG1.…`) for API / save hydration. */
  spawnCode: string | null;
  /** panelStore activeMasteryTree for the entity's primary weapon. */
  activeMasteryTree: string | null;
  /** Pre-baked hero GLB url when a roster prefab is active. */
  bakedGlbUrl: string | null;
}

/** Map prefab primary weapon → a bag item the game inventory already seeds. */
export const PREFAB_WEAPON_BAG: Partial<Record<WeaponType, string>> = {
  sword: "bag-wraithfang",
  axe: "bag-gorehowl",
  bow: "bag-shadowflight",
  staff: "bag-emberwrath",
  mace: "bag-gorehowl",
  hammer: "bag-gorehowl",
  spear: "bag-wraithfang",
  dagger: "bag-wraithfang",
  shield: "bag-aegis",
  pick: "bag-gorehowl",
  fishing: "bag-shadowflight",
  other: "bag-wraithfang",
};

const CASTER_OFFHAND: Partial<Record<ClassId, string>> = {
  mage: "bag-arcane-grimoire",
  priest: "bag-arcane-grimoire",
  verduror: "bag-arcane-grimoire",
};

/**
 * Per-class bag item ids to equip on viewer → game launch. Each id must exist in
 * grudge-game STARTER_BAG; slot is implied by the item definition.
 */
export const CLASS_STARTER_GEAR: Record<ClassId, readonly string[]> = {
  mage: [
    "bag-emberwrath",
    "bag-arcane-grimoire",
    "bag-shadowweave",
    "bag-archergloves",
    "bag-eagleeye",
    "bag-soullantern",
  ],
  warrior: [
    "bag-wraithfang",
    "bag-aegis",
    "bag-ironpauldron",
    "bag-shadowweave",
    "bag-padded",
    "bag-tracker",
    "bag-hawkring",
  ],
  ranger: [
    "bag-shadowflight",
    "bag-camocloak",
    "bag-scouthood",
    "bag-archergloves",
    "bag-padded",
    "bag-tracker",
    "bag-eagleeye",
  ],
  worge: [
    "bag-gorehowl",
    "bag-ironpauldron",
    "bag-shadowweave",
    "bag-padded",
    "bag-tracker",
    "bag-hawkring",
  ],
  priest: [
    "bag-emberwrath",
    "bag-arcane-grimoire",
    "bag-shadowweave",
    "bag-archergloves",
    "bag-eagleeye",
    "bag-soullantern",
  ],
  raider: [
    "bag-wraithfang",
    "bag-aegis",
    "bag-ironpauldron",
    "bag-shadowweave",
    "bag-padded",
    "bag-tracker",
    "bag-hawkring",
  ],
  thief: [
    "bag-shadowflight",
    "bag-camocloak",
    "bag-scouthood",
    "bag-archergloves",
    "bag-padded",
    "bag-tracker",
    "bag-eagleeye",
  ],
  verduror: [
    "bag-emberwrath",
    "bag-arcane-grimoire",
    "bag-shadowweave",
    "bag-archergloves",
    "bag-eagleeye",
    "bag-soullantern",
  ],
};

export function kitRaceForGrudgeRace(raceId: string): string {
  return raceKitId(raceId);
}

/** Convert viewer skill *names* into game-content skill *ids* for panelStore. */
const CLASS_BAR_SLOTS = 5;

/** First N playable class skills for the Z/X/C bar from picks + unlock level. */
export function defaultClassBarForBuild(
  classId: ClassId,
  skillStore: Record<string, string[]>,
  entityLevel: number,
): ClassBarSlots {
  const cls = CLASS_BY_ID[classId];
  const playable: string[] = [];
  for (const tier of cls.tiers) {
    if (entityLevel < tier.level) continue;
    for (const sk of tier.skills) {
      if (!sk.animKey) continue;
      if (tier.auto) {
        playable.push(sk.id);
      } else {
        const key = `${classId}:${tier.level}`;
        const chosen = skillStore[key];
        if (chosen?.includes(sk.id)) playable.push(sk.id);
      }
      if (playable.length >= CLASS_BAR_SLOTS) break;
    }
    if (playable.length >= CLASS_BAR_SLOTS) break;
  }
  return [
    playable[0] ?? null,
    playable[1] ?? null,
    playable[2] ?? null,
    playable[3] ?? null,
    playable[4] ?? null,
  ];
}

export function viewerPicksToSkillStore(
  classId: ClassId,
  picks: Record<number | string, string[]> | undefined,
): Record<string, string[]> {
  const cls = CLASS_BY_ID[classId];
  const out: Record<string, string[]> = {};
  if (!picks) return out;
  for (const tier of cls.tiers) {
    const names = picks[tier.level] ?? picks[String(tier.level)];
    if (!names?.length) continue;
    const ids = names.map((name) => {
      const sk = tier.skills.find((s) => s.label === name);
      return sk?.id ?? name.toLowerCase().replace(/\s+/g, "-");
    });
    out[`${classId}:${tier.level}`] = ids;
  }
  return out;
}

export interface ViewerBuildInput {
  mode: ViewerLaunchMode;
  raceId: string;
  classId: ClassId | null;
  harvestMode: boolean;
  picks: ViewerClassPicks;
  attributePoints: Record<string, number>;
  grudgeId: string | null;
  activePrefabId: string | null;
}

export function buildLaunchPayload(input: ViewerBuildInput): ViewerLaunchBuild {
  const kitRace = kitRaceForGrudgeRace(input.raceId);
  const classId = input.harvestMode ? null : input.classId;
  const prefab = input.activePrefabId ? PREFAB_BY_ID[input.activePrefabId] : undefined;

  let grudgeId = input.grudgeId;
  if (prefab && !grudgeId) grudgeId = prefabGrudgeId(prefab);

  const level = 20;
  const skillStore = classId
    ? viewerPicksToSkillStore(classId, input.picks[classId])
    : {};

  const loadout = prefab ? prefabLoadout(prefab) : null;
  const primaryWeapon =
    loadout?.weapon ?? (classId ? CLASS_DEFAULT_WEAPON[classId] : "sword");
  const apiWeapon = loadout?.apiWeapon ?? null;
  let spawnCode: string | null = null;
  let activeMasteryTree: string | null = null;

  if (classId && input.raceId) {
    const spec = makeEntitySpec({
      race: input.raceId as EntityRaceId,
      class: classId,
      level,
      weapon: primaryWeapon,
      apiWeapon: apiWeapon ?? undefined,
      offhand: loadout?.offhand,
    });
    if (!grudgeId) grudgeId = specGrudgeId(spec);
    spawnCode = encodeSpawnCode(spec);
    activeMasteryTree = masteryTreeForApiWeapon(apiWeapon) ?? null;
  }

  const weaponBagId = loadout
    ? weaponBagForLoadout(loadout)
    : classId === "mage"
    ? "bag-emberwrath"
    : classId === "ranger"
    ? "bag-shadowflight"
    : classId === "worge"
    ? "bag-gorehowl"
    : "bag-wraithfang";

  const offhandBagId = loadout
    ? offhandBagForLoadout(loadout)
    : classId
    ? (CASTER_OFFHAND[classId] ?? null)
    : null;

  const gearBagIds = classId ? [...CLASS_STARTER_GEAR[classId]] : [];
  if (weaponBagId && !gearBagIds.includes(weaponBagId)) {
    gearBagIds.unshift(weaponBagId);
  }
  if (offhandBagId && !gearBagIds.includes(offhandBagId)) {
    gearBagIds.push(offhandBagId);
  }

  return {
    v: 1,
    mode: input.mode,
    kitRace,
    classId,
    harvestMode: input.harvestMode,
    grudgeId,
    activePrefabId: input.activePrefabId,
    skillStore,
    attributePoints: classId ? input.attributePoints : null,
    weaponBagId,
    offhandBagId,
    gearBagIds,
    level,
    worldClassBar: classId
      ? defaultClassBarForBuild(classId, skillStore, level)
      : null,
    spawnCode,
    activeMasteryTree,
    bakedGlbUrl: prefab ? prefabBakedGlbUrl(prefab.id) : null,
  };
}

export function weaponBagForPrefab(p: PrefabCharacter): string {
  return weaponBagForLoadout(prefabLoadout(p));
}

const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function utf8ToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i]!;
    const b = bytes[i + 1] ?? 0;
    const c = bytes[i + 2] ?? 0;
    const triple = (a << 16) | (b << 8) | c;
    out += B64[(triple >> 18) & 63];
    out += B64[(triple >> 12) & 63];
    out += i + 1 < bytes.length ? B64[(triple >> 6) & 63] : "=";
    out += i + 2 < bytes.length ? B64[triple & 63] : "=";
  }
  return out;
}

function base64ToUtf8(b64: string): string {
  const bytes: number[] = [];
  const pad = b64.endsWith("==") ? 2 : b64.endsWith("=") ? 1 : 0;
  for (let i = 0; i < b64.length; i += 4) {
    const a = B64.indexOf(b64[i]!);
    const b = B64.indexOf(b64[i + 1]!);
    const c = B64.indexOf(b64[i + 2]!);
    const d = B64.indexOf(b64[i + 3]!);
    const triple = (a << 18) | (b << 12) | ((c >= 0 ? c : 0) << 6) | (d >= 0 ? d : 0);
    bytes.push((triple >> 16) & 255);
    if (c >= 0) bytes.push((triple >> 8) & 255);
    if (d >= 0) bytes.push(triple & 255);
  }
  if (pad) bytes.length -= pad;
  return new TextDecoder().decode(new Uint8Array(bytes));
}

/** Base64url JSON — compact enough for a URL hash on cross-subdomain launch. */
export function encodeLaunchHandoff(payload: ViewerLaunchBuild): string {
  const json = JSON.stringify(payload);
  const b64 = utf8ToBase64(json);
  return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export function decodeLaunchHandoff(encoded: string): ViewerLaunchBuild | null {
  try {
    let b64 = encoded.replace(/-/g, "+").replace(/_/g, "/");
    while (b64.length % 4) b64 += "=";
    const json = base64ToUtf8(b64);
    const build = JSON.parse(json) as ViewerLaunchBuild;
    return build?.v === 1 ? build : null;
  } catch {
    return null;
  }
}

/** Append the one-shot launch hash to a grudge-game /world or /tutorial URL. */
export function withLaunchHandoffHash(url: string, payload: ViewerLaunchBuild): string {
  const base = url.split("#")[0] ?? url;
  return `${base}#${VIEWER_LAUNCH_HASH_PREFIX}${encodeLaunchHandoff(payload)}`;
}