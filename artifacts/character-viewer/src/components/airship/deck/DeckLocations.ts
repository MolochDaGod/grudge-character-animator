/**
 * Airship deck navigation graph — mesh-anchored posts for The Grudge crew scene.
 *
 * Mesh SSOT (warlords_crew_scene.glb):
 *   wheel         → Cube063_65
 *   stairs_fore   → Cube012_8
 *   stairs_aft    → Cube001_9
 *   quarterdeck   → Cube029_30  (deck + stairs toward wheel)
 *   stairs_mid    → Cube011_7
 *   captain_door  → Cube005_2  (captain's room entry)
 *
 * Runtime world positions come from loadWarlordsSkyEnv().anchors / slotFeet.
 * These constants are fallbacks + graph topology only (SI metres, post-fit).
 */
import * as THREE from "three";

export type DeckLocId =
  | "wheel"
  | "quarterdeck"
  | "stairs_mid"
  | "captain_door"
  | "stairs_fore"
  | "stairs_aft";

export type DeckLocKind = "work" | "transit" | "scenic";

export interface DeckLocation {
  id: DeckLocId;
  label: string;
  /** Fallback position if GLB anchors missing */
  position: THREE.Vector3;
  facing: number;
  kind: DeckLocKind;
  workAnim?: "wheel" | "cannon" | "rope" | "idle";
  waitMinSec: number;
  waitMaxSec: number;
  links: DeckLocId[];
  /** Matching DECK_MESH key in loadWarlordsSkyEnv */
  meshKey?: string;
}

export const DECK_HALF_W = 5.4;
export const DECK_Y = 0;
export const CROW_Y = 1.55;
export const STAIRS_BASE_Y = 0.05;
export const STAIRS_TOP_Y = CROW_Y;

/**
 * Six posts along the real deck path: captain door → mid stairs → quarterdeck → wheel,
 * plus fore/aft stairs for wander.
 */
export const DECK_LOCATIONS: DeckLocation[] = [
  {
    id: "wheel",
    label: "Helm wheel",
    position: new THREE.Vector3(0, DECK_Y, -6.5),
    facing: 0,
    kind: "work",
    workAnim: "wheel",
    waitMinSec: 2.2,
    waitMaxSec: 5.5,
    links: ["quarterdeck", "stairs_fore"],
    meshKey: "wheel",
  },
  {
    id: "quarterdeck",
    label: "Quarterdeck",
    position: new THREE.Vector3(0, DECK_Y, -4.5),
    facing: 0.2,
    kind: "work",
    workAnim: "idle",
    waitMinSec: 1.8,
    waitMaxSec: 4.5,
    links: ["wheel", "stairs_mid", "stairs_fore", "captain_door"],
    meshKey: "deckToWheel",
  },
  {
    id: "stairs_mid",
    label: "Mid stairs",
    position: new THREE.Vector3(0, DECK_Y + 0.15, -1.5),
    facing: 0.1,
    kind: "transit",
    workAnim: "idle",
    waitMinSec: 0.45,
    waitMaxSec: 1.2,
    links: ["quarterdeck", "captain_door", "stairs_aft", "stairs_fore"],
    meshKey: "stairsMid",
  },
  {
    id: "captain_door",
    label: "Captain's door",
    position: new THREE.Vector3(0, DECK_Y, -1.2),
    facing: Math.PI,
    kind: "work",
    workAnim: "idle",
    waitMinSec: 2.0,
    waitMaxSec: 5.0,
    links: ["stairs_mid", "stairs_aft", "quarterdeck"],
    meshKey: "captainEntry",
  },
  {
    id: "stairs_fore",
    label: "Fore stairs",
    position: new THREE.Vector3(0, DECK_Y + 0.2, 2.5),
    facing: 0,
    kind: "transit",
    workAnim: "idle",
    waitMinSec: 0.4,
    waitMaxSec: 1.1,
    links: ["quarterdeck", "stairs_aft", "stairs_mid", "wheel"],
    meshKey: "stairsA",
  },
  {
    id: "stairs_aft",
    label: "Aft stairs",
    position: new THREE.Vector3(0, DECK_Y + 0.25, 4.5),
    facing: 0,
    kind: "transit",
    workAnim: "idle",
    waitMinSec: 0.4,
    waitMaxSec: 1.1,
    links: ["stairs_mid", "captain_door", "stairs_fore"],
    meshKey: "stairsB",
  },
];

const BY_ID = new Map(DECK_LOCATIONS.map((l) => [l.id, l]));

export function getDeckLocation(id: DeckLocId): DeckLocation {
  return BY_ID.get(id)!;
}

/** BFS shortest path on the deck graph. */
export function pathBetween(from: DeckLocId, to: DeckLocId): DeckLocId[] {
  if (from === to) return [to];
  const q: DeckLocId[] = [from];
  const prev = new Map<DeckLocId, DeckLocId | null>([[from, null]]);
  while (q.length) {
    const cur = q.shift()!;
    const loc = BY_ID.get(cur)!;
    for (const n of loc.links) {
      if (prev.has(n)) continue;
      prev.set(n, cur);
      if (n === to) {
        const out: DeckLocId[] = [to];
        let p: DeckLocId | null | undefined = cur;
        while (p != null) {
          out.unshift(p);
          p = prev.get(p) ?? null;
        }
        return out;
      }
      q.push(n);
    }
  }
  return [to];
}

export function randomDeckLocation(except?: DeckLocId): DeckLocation {
  const pool = except
    ? DECK_LOCATIONS.filter((l) => l.id !== except)
    : DECK_LOCATIONS;
  return pool[Math.floor(Math.random() * pool.length)]!;
}

/** Map crew slot index → home post (spawn / return). */
export const SLOT_HOME: DeckLocId[] = [
  "wheel",
  "quarterdeck",
  "stairs_mid",
  "captain_door",
];
