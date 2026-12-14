/**
 * Headless tests for studio anim bank, blend graph, Spar AI, and era roster.
 *
 *   pnpm --filter @workspace/scripts run test:studio-blend-spar
 */
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const REPO_ROOT = resolve(import.meta.dirname, "../..");

function modUrl(rel: string): string {
  return pathToFileURL(resolve(REPO_ROOT, rel)).href;
}

let failed = 0;
function assert(cond: unknown, msg: string): void {
  if (!cond) {
    failed++;
    console.error(`[fail] ${msg}`);
  } else {
    console.log(`[ok] ${msg}`);
  }
}

async function main(): Promise<void> {
  const bank = (await import(modUrl("lib/game-content/src/studioAnimBank.ts"))) as typeof import("@workspace/game-content");
  const blend = (await import(modUrl("lib/game-content/src/animBlendGraph.ts"))) as typeof import("@workspace/game-content");
  const spar = (await import(modUrl("lib/game-content/src/sparAi.ts"))) as typeof import("@workspace/game-content");
  const roster = (await import(modUrl("lib/game-content/src/eraCharacterRoster.ts"))) as typeof import("@workspace/game-content");

  assert(bank.STUDIO_ANIM_BANK.length >= 20, `bank has ${bank.STUDIO_ANIM_BANK.length} roles`);
  assert(bank.bakedForStudioRole("idle").length > 0, "idle baked path");
  assert(bank.bakedForStudioRole("attack_light").includes("slash") || bank.bakedForStudioRole("attack_light").includes("sword"), "light attack path");
  assert(!bank.bakedForStudioRole("death").startsWith("marvel/"), "death avoids marvel tree");
  assert(!bank.bakedForStudioRole("knockdown").startsWith("venom/"), "knockdown avoids venom tree");

  assert(blend.sampleBlend1D(0) === "idle", "1D idle");
  assert(blend.sampleBlend1D(0.34) === "walk", "1D walk");
  assert(blend.sampleBlend1D(1) === "sprint", "1D sprint");
  assert(blend.sampleBlend2D(-Math.PI / 2, 0.4) === "strafe_l", "2D strafe left");
  assert(blend.crossfadeFor("idle", "attack") > 0, "crossfade idle→attack");
  assert(
    blend.evaluateAnimState({ ...blend.EMPTY_ANIM_CONDITIONS, dead: true }) === "dead",
    "state dead wins",
  );
  assert(
    blend.evaluateAnimState({ ...blend.EMPTY_ANIM_CONDITIONS, moving: true, speed: 0.5 }) ===
      "loco",
    "state loco when moving",
  );
  assert(
    blend.evaluateAnimState(
      { ...blend.EMPTY_ANIM_CONDITIONS },
      { forceState: "cast" },
    ) === "cast",
    "forceState override",
  );

  assert(spar.SPAR_AI_PROFILES.length === 6, "six AI profiles");
  const passive = spar.tickSparAi(spar.SPAR_AI_BY_ID.passive_dummy, {
    distance: 2,
    angleToPlayer: 0,
    playerThreatening: false,
    hp: 1,
    sinceDecision: 1,
    difficulty: "easy",
  }, 1);
  assert(passive.action === "wait" || passive.role === "idle", "passive prefers wait/idle");

  const rush = spar.tickSparAi(spar.SPAR_AI_BY_ID.aggressive_rush, {
    distance: 1.5,
    angleToPlayer: 0,
    playerThreatening: false,
    hp: 1,
    sinceDecision: 1,
    difficulty: "hard",
  }, 2.5);
  assert(
    ["approach", "attack_light", "attack_heavy", "strafe"].includes(rush.action),
    `rush action=${rush.action}`,
  );

  const cond = spar.conditionsFromSparIntent(rush);
  assert(typeof cond.moving === "boolean", "intent→conditions");

  const eras = new Set(roster.ERA_CHARACTER_ROSTER.map((e) => e.era));
  assert(eras.has("warlords") && eras.has("nexus") && eras.has("voxel") && eras.has("armada"), "all eras in roster");
  assert(roster.ERA_ROSTER_BY_ID["nexus:mage"]?.pipeline === "toon", "nexus uses toon pipeline");
  assert(roster.usesSharedBip001Bank(roster.ERA_ROSTER_BY_ID["nexus:striker"]!), "nexus shared bip001");
  assert(roster.usesSharedBip001Bank(roster.ERA_ROSTER_BY_ID["warlords:orc"]!), "warlords shared bip001");
  assert(
    roster.ERA_CHARACTER_ROSTER.some((e) => e.slug.includes("toon")),
    "toon aliases present under nexus",
  );

  if (failed) {
    console.error(`\n${failed} assertion(s) failed`);
    process.exit(1);
  }
  console.log("\n[test:studio-blend-spar] all passed");
}

main().catch((err) => {
  console.error(err);
  process.exit(2);
});
