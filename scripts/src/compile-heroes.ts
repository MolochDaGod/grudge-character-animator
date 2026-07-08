/**
 * Compile the 24 prefab Warlords into authored NpcSpec rows + a deterministic
 * seed file for the Cloudflare D1 hero table.
 *
 * Each PrefabCharacter (the single roster source of truth in
 * `@workspace/game-content`) is mapped to a full NpcSpec: its combat/identity
 * payload (race/class/level/weapon/ai/equipment) plus the world-authoring layer
 * (levelMode, faction, aggro/protect radii, inventory, missions, aiChat). Every
 * derived id — the deterministic GRUDGE ID and the portable NPC code — is
 * resolved here so the seed is self-contained and reproducible.
 *
 * Run:
 *
 *     pnpm --filter @workspace/scripts run compile-heroes
 *
 * Output: `lib/game-content/src/generated/heroes.seed.json`.
 */
import { writeFileSync, mkdirSync } from "node:fs";
import { resolve, join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  PREFABS,
  makeEntitySpec,
  makeNpcSpec,
  describeNpc,
  type PrefabCharacter,
  type ClassId,
  type SpecItem,
  type NpcSpec,
  type AiDifficulty,
  type AiBehavior,
} from "@workspace/game-content";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "../../..");
const OUT_PATH = join(
  REPO_ROOT,
  "lib/game-content/src/generated/heroes.seed.json",
);

/** 1★ = level 5 … 5★ = level 25. */
function levelForStars(stars: number): number {
  return 5 + (Math.max(1, stars) - 1) * 5;
}

/** Rarity drives AI competence. */
function difficultyForStars(stars: number): AiDifficulty {
  if (stars >= 5) return "elite";
  if (stars >= 4) return "hard";
  if (stars >= 2) return "medium";
  return "easy";
}

/** Class drives default battlefield behavior. */
function behaviorForClass(classId: ClassId): AiBehavior {
  switch (classId) {
    case "warrior":
      return "defensive";
    case "worge":
      return "aggressive";
    case "mage":
      return "support";
    case "ranger":
      return "patrol";
  }
}

/** First sentence of a lore blurb (scripted dialog seed, no emoji). */
function firstSentence(text: string): string {
  const i = text.indexOf(". ");
  return i === -1 ? text : text.slice(0, i + 1);
}

function prefabToNpcSpec(p: PrefabCharacter): NpcSpec {
  const tier = Math.max(0, p.stars - 1);
  const equipment: Record<string, SpecItem> = {
    mainHand: {
      id: `item.weapon.${p.apiWeapon.toLowerCase()}`,
      tier,
      enhancements: [],
      enchantments: [],
    },
  };
  if (p.offhand) {
    equipment.offHand = {
      id: `item.weapon.${p.offhand.toLowerCase()}`,
      tier,
      enhancements: [],
      enchantments: [],
    };
  }

  const base = makeEntitySpec({
    race: p.raceId,
    class: p.classId,
    level: levelForStars(p.stars),
    weapon: p.weapon,
    apiWeapon: p.apiWeapon,
    offhand: p.offhand,
    faction: p.faction,
    ai: {
      difficulty: difficultyForStars(p.stars),
      behavior: behaviorForClass(p.classId),
    },
    equipment,
  });

  return makeNpcSpec({
    id: p.id,
    name: p.name,
    title: p.title,
    base,
    levelMode: "player",
    faction: p.faction,
    aggroRadius: 12,
    protectRadius: 8,
    inventory: [],
    missions: [],
    aiChat: {
      persona: `${p.name}, ${p.title}`,
      lines: [firstSentence(p.lore)],
    },
    lore: p.lore,
  });
}

function main(): void {
  const heroes = PREFABS.map((p) => {
    const spec = prefabToNpcSpec(p);
    const desc = describeNpc(spec);
    return {
      id: p.id,
      name: p.name,
      title: p.title,
      raceId: p.raceId,
      classId: p.classId,
      faction: p.faction,
      stars: p.stars,
      grudgeId: desc.grudgeId,
      code: desc.code,
      spec: desc.spec,
    };
  });

  const out = {
    version: 1,
    generatedFrom: "prefabs",
    count: heroes.length,
    heroes,
  };

  mkdirSync(dirname(OUT_PATH), { recursive: true });
  writeFileSync(OUT_PATH, JSON.stringify(out, null, 2) + "\n");
  console.log(`compiled ${heroes.length} heroes -> ${OUT_PATH}`);
}

main();
