/**
 * Friendly pirate talk — E when near a lord (GrudgeWar interact pattern).
 */
import * as THREE from "three";

export interface TalkablePirate {
  id: string;
  name: string;
  title: string;
  root: THREE.Object3D;
  lines: string[];
}

export const PIRATE_GREETINGS: Record<string, string[]> = {
  "captain-john-wayne": [
    "Steady as she goes — wheel's mine until we make landfall.",
    "Welcome aboard The Grudge. Keep your boots on the deck planks.",
    "Sky's clear. Jump careful — water's a long way down.",
  ],
  scourge: [
    "Bow watch. I see islands and trouble in equal measure.",
    "Practice your dodge on the beach hogs — not on me.",
    "Blazeheart holds the fore. Need steel? Find a boar first.",
  ],
  "racalvin-king": [
    "Pirate King of this sky. Trade fair, fight cleaner.",
    "Cape on? Hold Space in the air — you'll float like a sail.",
    "The islands below are yours to harvest. Trees, rocks… and bacon.",
  ],
};

export const TALK_RANGE_M = 2.6;

export function nearestTalkable(
  from: THREE.Vector3,
  pirates: TalkablePirate[],
  range = TALK_RANGE_M,
): TalkablePirate | null {
  let best: TalkablePirate | null = null;
  let bestD = range;
  const p = new THREE.Vector3();
  for (const lord of pirates) {
    lord.root.getWorldPosition(p);
    const d = p.distanceTo(from);
    if (d < bestD) {
      bestD = d;
      best = lord;
    }
  }
  return best;
}

export function nextGreeting(pirate: TalkablePirate, tick: number): string {
  const lines =
    pirate.lines.length > 0
      ? pirate.lines
      : PIRATE_GREETINGS[pirate.id] || [`${pirate.name} nods.`];
  return lines[Math.abs(tick) % lines.length]!;
}
