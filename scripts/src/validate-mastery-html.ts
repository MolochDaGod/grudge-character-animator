/**
 * Staleness gate for the shareable Weapons-Mastery spec page.
 *
 * Re-runs the SAME renderer used by `gen-mastery-html` and compares its output
 * to the committed `artifacts/grudge-game/public/mastery.html`. Fails (non-zero)
 * if they differ, so the page can never drift from the shipped game-content defs.
 *
 *     pnpm --filter @workspace/scripts run validate-mastery-html
 *
 * Fix a failure by regenerating:
 *
 *     pnpm --filter @workspace/scripts run gen-mastery-html
 */
import { readFileSync } from "node:fs";
import { relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { OUTPUT, renderMasteryHtml } from "./gen-mastery-html.js";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "../../..");

/** Ignore CRLF vs LF drift on Windows — content must match, not raw bytes. */
function normalizeHtml(s: string): string {
  return s.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
}

function main(): void {
  const expected = normalizeHtml(renderMasteryHtml());
  let actual: string;
  try {
    actual = normalizeHtml(readFileSync(OUTPUT, "utf8"));
  } catch {
    console.error(
      `[validate-mastery-html] ✗ ${relative(REPO_ROOT, OUTPUT)} is missing — run: pnpm --filter @workspace/scripts run gen-mastery-html`,
    );
    process.exit(1);
  }
  if (actual !== expected) {
    console.error(
      `[validate-mastery-html] ✗ ${relative(REPO_ROOT, OUTPUT)} is stale — run: pnpm --filter @workspace/scripts run gen-mastery-html`,
    );
    process.exit(1);
  }
  console.log("[validate-mastery-html] ✓ mastery.html is up to date with game-content defs.");
}

main();
