/**
 * Fail when a weapon skill node lacks any icon fallback (bundled, CDN, or animKey).
 *
 * Run:
 *
 *     pnpm --filter @workspace/scripts run validate-weapon-skill-icons
 */
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "../../..");

function modUrl(rel: string): string {
  return pathToFileURL(resolve(REPO_ROOT, rel)).href;
}

const errors: string[] = [];

async function main(): Promise<void> {
  const catalog = (await import(modUrl("lib/game-content/src/weaponSkillCatalog.ts"))) as {
    mergedWeaponSkillNodes: () => Array<{
      id: string;
      label: string;
      animKey?: string;
    }>;
  };
  const icons = (await import(modUrl("lib/game-content/src/weaponSkillIcons.ts"))) as {
    hasWeaponSkillIconFallback: (id: string, animKey?: string) => boolean;
    WEAPON_SKILL_ICON_ALIAS: Record<string, string>;
  };

  const nodes = catalog.mergedWeaponSkillNodes();
  for (const node of nodes) {
    if (!icons.hasWeaponSkillIconFallback(node.id, node.animKey)) {
      errors.push(`[icons] ${node.id} (${node.label}) has no icon fallback`);
    }
  }

  const aliasCount = Object.keys(icons.WEAPON_SKILL_ICON_ALIAS).length;
  if (aliasCount < 10) {
    errors.push(`[icons] WEAPON_SKILL_ICON_ALIAS suspiciously small (${aliasCount})`);
  }

  if (errors.length) {
    console.error(
      "[validate-weapon-skill-icons] FAILED\n" + errors.map((e) => `  • ${e}`).join("\n"),
    );
    process.exit(1);
  }

  console.log(
    `[validate-weapon-skill-icons] OK — ${nodes.length} skills, ${aliasCount} API aliases`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});