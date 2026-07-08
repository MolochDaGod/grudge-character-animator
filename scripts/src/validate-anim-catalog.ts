/**
 * Fail on drift between the animation catalogs and the baked clips on disk.
 *
 * Four surfaces must stay honest, or the game/codex silently references clips
 * that don't exist (empty mixer, 404 fetch):
 *   • ANIM_PACK_CLIPS  (lib/character-kit/src/anims.ts) — what /world LOADS.
 *   • SPRINT_CLIP      (lib/character-kit/src/anims.ts) — dedicated sprint clip.
 *   • ANIM_LIBRARY[].baked (lib/game-content/src/animations.ts) — codex/preview.
 *   • WEAPON_ATTACK_ANIM (lib/game-content/src/animations.ts) — weapon → attack
 *     anim KEY (resolved via ANIM_BY_KEY by /world prefabs + Weapons codex). Each
 *     value must name a real ANIM_LIBRARY key, or a renamed key silently breaks
 *     the weapon's attack lookup.
 * Plus the runtime manifest (`anim-manifest.json`) must match the baked tree, or
 * the codex shows a stale list.
 *
 * The real TS modules are imported directly (mirrors validate-character-kit;
 * `three` runs fine under tsx in node) and compared against a filesystem walk of
 * the baked tree. Exits non-zero on drift.
 *
 * Run:
 *
 *     pnpm --filter @workspace/scripts run validate-anim-catalog
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "../../..");
const BAKED_ROOT = join(REPO_ROOT, "artifacts/character-viewer/public/anims/baked");
const MANIFEST_NAME = "anim-manifest.json";
const MANIFEST = join(BAKED_ROOT, MANIFEST_NAME);

function modUrl(rel: string): string {
  return pathToFileURL(resolve(REPO_ROOT, rel)).href;
}

function walk(dir: string, out: string[]): void {
  for (const ent of readdirSync(dir)) {
    const full = join(dir, ent);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (ent.endsWith(".json") && ent !== MANIFEST_NAME) out.push(full);
  }
}

interface AnimClipDef {
  key: string;
  baked?: string;
}
type WeaponAttackAnim = Record<string, string>;
interface LoadoutClips {
  idle: string;
  walk: string;
  run: string;
  attack: string;
}

const errors: string[] = [];

/** World runtime must not reference Marvel/Venom baked clip trees. */
function isForbiddenAnimPath(rel: string): boolean {
  const n = rel.replace(/\\/g, "/").toLowerCase();
  return (
    n.includes("/marvel/") ||
    n.includes("/venom/") ||
    n.startsWith("marvel/") ||
    n.startsWith("venom/")
  );
}

async function main(): Promise<void> {
  if (!existsSync(BAKED_ROOT)) {
    console.error(`[validate] ERROR baked clip root missing: ${relative(REPO_ROOT, BAKED_ROOT)}`);
    process.exit(1);
  }

  // ── disk truth ──────────────────────────────────────────────────────────
  const files: string[] = [];
  walk(BAKED_ROOT, files);
  const disk = new Set(
    files.map((f) => relative(BAKED_ROOT, f).replace(/\\/g, "/").replace(/\.json$/, "")),
  );

  // ── real catalogs (imported live) ────────────────────────────────────────
  const gc = (await import(modUrl("lib/game-content/src/animations.ts"))) as {
    ANIM_LIBRARY: AnimClipDef[];
    WEAPON_ATTACK_ANIM: WeaponAttackAnim;
  };
  const kit = (await import(modUrl("lib/character-kit/src/anims.ts"))) as {
    ANIM_PACK_CLIPS: Record<string, LoadoutClips>;
    SPRINT_CLIP: string;
  };
  const ws = (await import(modUrl("lib/game-content/src/worldSkills.ts"))) as {
    attackComboFor: (pack: string) => string[];
    attackComboForWeapon: (apiWeaponId: string | null | undefined, pack: string) => string[];
  };
  const meta = (await import(modUrl("lib/game-content/src/classSkillMeta.ts"))) as {
    CLASS_SKILL_META: Record<string, { animKey: string }>;
  };

  // ANIM_PACK_CLIPS — every slot must resolve to a baked JSON.
  const slots: Array<keyof LoadoutClips> = ["idle", "walk", "run", "attack"];
  for (const [pack, clips] of Object.entries(kit.ANIM_PACK_CLIPS)) {
    for (const slot of slots) {
      const rel = clips[slot];
      if (!disk.has(rel)) {
        errors.push(`ANIM_PACK_CLIPS[${pack}].${slot} → "${rel}" has no baked JSON on disk`);
      }
    }
  }

  // SPRINT_CLIP.
  if (!disk.has(kit.SPRINT_CLIP)) {
    errors.push(`SPRINT_CLIP → "${kit.SPRINT_CLIP}" has no baked JSON on disk`);
  }

  // ANIM_LIBRARY[].baked — opt-in references must resolve.
  for (const a of gc.ANIM_LIBRARY) {
    if (a.baked && !disk.has(a.baked)) {
      errors.push(`ANIM_LIBRARY["${a.key}"].baked → "${a.baked}" has no baked JSON on disk`);
    }
  }

  // Forbidden Marvel/Venom clip trees — world uses Mixamo→Bip001 baked library only.
  const animByKey = Object.fromEntries(gc.ANIM_LIBRARY.map((a) => [a.key, a]));
  const forbid = (rel: string, ctx: string) => {
    if (isForbiddenAnimPath(rel)) errors.push(`${ctx} → "${rel}" references Marvel/Venom clip tree`);
  };
  for (const a of gc.ANIM_LIBRARY) {
    if (a.baked) forbid(a.baked, `ANIM_LIBRARY["${a.key}"].baked`);
  }
  for (const [pack, clips] of Object.entries(kit.ANIM_PACK_CLIPS)) {
    for (const slot of slots) forbid(clips[slot], `ANIM_PACK_CLIPS[${pack}].${slot}`);
  }
  forbid(kit.SPRINT_CLIP, "SPRINT_CLIP");
  for (const [skillId, m] of Object.entries(meta.CLASS_SKILL_META)) {
    const baked = animByKey[m.animKey]?.baked;
    if (baked) forbid(baked, `CLASS_SKILL_META["${skillId}"].animKey → "${m.animKey}"`);
  }
  const packs = ["unarmed", "magic", "sword_shield", "longbow"] as const;
  for (const pack of packs) {
    for (const rel of ws.attackComboFor(pack)) {
      forbid(rel, `attackComboFor("${pack}")`);
    }
  }
  for (const weapon of ["SWORD", "STAFF", "SCYTHE", "GUN", "BOW"] as const) {
    for (const rel of ws.attackComboForWeapon(weapon, "unarmed")) {
      forbid(rel, `attackComboForWeapon("${weapon}")`);
    }
  }

  // WEAPON_ATTACK_ANIM — every weapon's attack anim must name a real ANIM_LIBRARY
  // key (resolved at runtime via ANIM_BY_KEY). A dangling key silently breaks the
  // weapon's attack lookup in /world prefabs + the Weapons codex.
  const animKeys = new Set(gc.ANIM_LIBRARY.map((a) => a.key));
  for (const [weapon, key] of Object.entries(gc.WEAPON_ATTACK_ANIM)) {
    if (!animKeys.has(key)) {
      errors.push(`WEAPON_ATTACK_ANIM["${weapon}"] → "${key}" is not a key in ANIM_LIBRARY`);
    }
  }

  // ── manifest freshness ────────────────────────────────────────────────────
  if (!existsSync(MANIFEST)) {
    errors.push(
      `${MANIFEST_NAME} missing — run: pnpm --filter @workspace/scripts run extract-anim-manifest`,
    );
  } else {
    const m = JSON.parse(readFileSync(MANIFEST, "utf8")) as { clips?: Array<{ rel: string }> };
    const man = new Set((m.clips ?? []).map((c) => c.rel));
    for (const rel of disk) {
      if (!man.has(rel)) {
        errors.push(`baked clip "${rel}" is missing from ${MANIFEST_NAME} (stale — re-run extract-anim-manifest)`);
      }
    }
    for (const rel of man) {
      if (!disk.has(rel)) {
        errors.push(`${MANIFEST_NAME} lists "${rel}" but no baked JSON exists (stale — re-run extract-anim-manifest)`);
      }
    }
  }

  if (errors.length) {
    for (const e of errors) console.error(`[validate] ERROR ${e}`);
    console.error(`\n[validate] ${errors.length} anim catalog drift error(s).`);
    console.error(
      `[validate] Fix: bake the missing clip, correct the path, or re-run extract-anim-manifest.`,
    );
    process.exit(1);
  }
  console.log(
    `[validate] OK — ${disk.size} baked clip(s); ANIM_PACK_CLIPS + SPRINT_CLIP + ANIM_LIBRARY.baked all resolve; WEAPON_ATTACK_ANIM keys valid; manifest fresh.`,
  );
}

main().catch((err) => {
  console.error(`[validate] fatal: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(2);
});
