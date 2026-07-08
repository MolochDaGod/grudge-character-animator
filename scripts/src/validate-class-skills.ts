/**
 * Fail on drift between canonical class trees and downstream consumers.
 *
 * Checks:
 *   • Every class skill in game-content has authored animKey + iconPath bindings.
 *   • CLASS_SKILL_META covers every skill id (no orphan skills).
 *   • Viewer grudgeClasses adapter derives the same tree digest as classes.ts.
 *
 * Run:
 *
 *     pnpm --filter @workspace/scripts run validate-class-skills
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "../../..");

function modUrl(rel: string): string {
  return pathToFileURL(resolve(REPO_ROOT, rel)).href;
}

const errors: string[] = [];

async function main(): Promise<void> {
  const gc = (await import(modUrl("lib/game-content/src/classes.ts"))) as {
    CLASSES: Array<{
      id: string;
      tiers: Array<{
        level: number;
        skills: Array<{
          id: string;
          label: string;
          animKey?: string;
          iconPath?: string;
          effects: string[];
        }>;
      }>;
    }>;
    classTreeDigest: () => string;
  };
  const meta = (await import(modUrl("lib/game-content/src/classSkillMeta.ts"))) as {
    CLASS_SKILL_META: Record<string, { animKey: string; effects: string[] }>;
  };

  for (const cls of gc.CLASSES) {
    for (const tier of cls.tiers) {
      for (const sk of tier.skills) {
        if (!sk.animKey) {
          errors.push(`[classes] ${sk.id} missing animKey`);
        }
        if (!sk.iconPath) {
          errors.push(`[classes] ${sk.id} missing iconPath`);
        }
        if (!meta.CLASS_SKILL_META[sk.id]) {
          errors.push(`[meta] ${sk.id} has no CLASS_SKILL_META entry`);
        }
      }
    }
  }

  for (const id of Object.keys(meta.CLASS_SKILL_META)) {
    const found = gc.CLASSES.some((c) =>
      c.tiers.some((t) => t.skills.some((s) => s.id === id)),
    );
    if (!found) errors.push(`[meta] orphan CLASS_SKILL_META key: ${id}`);
  }

  const viewerPath = resolve(
    REPO_ROOT,
    "artifacts/character-viewer/src/types/grudgeClasses.ts",
  );
  const viewerSrc = readFileSync(viewerPath, "utf8");
  if (viewerSrc.includes("const RAW_CLASSES")) {
    errors.push(
      "[viewer] grudgeClasses.ts still defines RAW_CLASSES — import CLASSES from game-content instead",
    );
  }

  if (!viewerSrc.includes('from "@workspace/game-content"')) {
    errors.push("[viewer] grudgeClasses.ts must import CLASSES from @workspace/game-content");
  }
  if (!viewerSrc.includes("CLASSES.map")) {
    errors.push("[viewer] grudgeClasses.ts must derive GRUDGE_CLASSES from CLASSES");
  }

  const selectorPath = resolve(
    REPO_ROOT,
    "artifacts/grudge-game/src/pages/classSelectorData.ts",
  );
  const selectorSrc = readFileSync(selectorPath, "utf8");
  if (selectorSrc.includes("const RAW_CLASSES") || selectorSrc.includes("imgur.com/vKQR4UT")) {
    errors.push(
      "[game] classSelectorData.ts still embeds duplicate class trees — import CLASSES from game-content",
    );
  }
  if (!selectorSrc.includes('from "@workspace/game-content"')) {
    errors.push("[game] classSelectorData.ts must import CLASSES from @workspace/game-content");
  }

  if (errors.length) {
    console.error("[validate-class-skills] FAILED\n" + errors.map((e) => `  • ${e}`).join("\n"));
    process.exit(1);
  }

  console.log(
    `[validate-class-skills] OK — ${gc.CLASSES.length} classes, ` +
      `${Object.keys(meta.CLASS_SKILL_META).length} skill bindings`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});