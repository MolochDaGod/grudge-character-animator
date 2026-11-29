/**
 * Product race ↔ author kit.
 * Human is Western Kingdoms (WK_ prefix, human.glb). Never a second human race.
 */
export const GRUDGE_RACE_TO_KIT: Record<string, string> = {
  human: "western-kingdoms",
  wk: "western-kingdoms",
  "western-kingdoms": "western-kingdoms",
  barbarian: "barbarians",
  barbarians: "barbarians",
  elf: "high-elves",
  "high-elves": "high-elves",
  dwarf: "dwarves",
  dwarves: "dwarves",
  orc: "orcs",
  orcs: "orcs",
  undead: "undead",
};

/** Author kit id → product race (human, not “western-kingdoms”). */
export const KIT_TO_GRUDGE_RACE: Record<string, string> = {
  "western-kingdoms": "human",
  barbarians: "barbarian",
  "high-elves": "elf",
  dwarves: "dwarf",
  orcs: "orc",
  undead: "undead",
};

export function raceKitId(raceId: string): string {
  const key = String(raceId || "human").toLowerCase();
  return GRUDGE_RACE_TO_KIT[key] ?? "western-kingdoms";
}

export function productRaceId(kitOrRaceId: string): string {
  const key = String(kitOrRaceId || "human").toLowerCase();
  if (KIT_TO_GRUDGE_RACE[key]) return KIT_TO_GRUDGE_RACE[key];
  if (GRUDGE_RACE_TO_KIT[key]) {
    const kit = GRUDGE_RACE_TO_KIT[key];
    return KIT_TO_GRUDGE_RACE[kit] ?? key;
  }
  return "human";
}