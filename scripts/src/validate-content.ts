/**
 * Production-readiness validator for authored game content.
 *
 * Cross-checks `public/content/gameContent.json` against the viewer's
 * source-of-truth registries (`weapons.ts`, `animations.ts`) and the content's
 * own internal references. Exits non-zero on any error so it can gate CI and the
 * `/admin` Validate panel.
 *
 * Run:
 *
 *     pnpm --filter @workspace/scripts run validate-content
 *
 * Checks (errors are fatal, warnings are not):
 *   • every weapon's animPack is a real WEAPON_PACKS id
 *   • every weapon grants >=1 skill, and every referenced skill exists
 *   • every weapon.registryId exists in WEAPON_REGISTRY
 *   • every weapon.socket is a valid HAND_BONE key
 *   • every weapon.socket is consistent with its registry weapon (1H/2H/off-hand sanity)
 *   • every skill's effect ids exist
 *   • every skill.animClip is a real animation FBX path from animations.ts
 *   • every item.slot exists, and item.category is accepted by that slot
 *   • every item.weaponId exists
 *   • every item.meshId exists in mesh-manifest.json or WEAPON_REGISTRY
 *   • every gear slot is fillable (>=1 item with an accepted category)
 *   • harvest nodes reference real professions + items
 *   • professions reference real nodes + items
 *   • (warn) effects not referenced by any skill (orphan VFX)
 */
import { readFileSync, existsSync } from "node:fs";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gameContentSchema } from "@workspace/game-content";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "../../..");
const CONTENT_PATH = join(
  REPO_ROOT,
  "artifacts/character-viewer/public/content/gameContent.json",
);
const WEAPONS_PATH = join(
  REPO_ROOT,
  "artifacts/character-viewer/src/types/weapons.ts",
);
const ANIMS_PATH = join(
  REPO_ROOT,
  "artifacts/character-viewer/src/types/animations.ts",
);
const MESH_MANIFEST_PATH = join(
  REPO_ROOT,
  "artifacts/character-viewer/public/assets/mesh-manifest.json",
);

interface GearSlot {
  id: string;
  label: string;
  accepts: string[];
}
interface Effect {
  id: string;
}
interface Skill {
  id: string;
  effects: string[];
  animClip?: string;
}
interface Weapon {
  id: string;
  label: string;
  animPack: string;
  skills: string[];
  registryId?: string;
  socket: string;
}
interface Item {
  id: string;
  category: string;
  slot?: string;
  weaponId?: string;
  meshId?: string;
}
interface HarvestNode {
  id: string;
  profession: string;
  yields: string[];
}
interface Profession {
  id: string;
  nodes: string[];
  produces: string[];
}
interface GameContent {
  gearSlots: GearSlot[];
  effects: Effect[];
  skills: Skill[];
  weapons: Weapon[];
  items: Item[];
  harvestNodes: HarvestNode[];
  professions: Profession[];
}

function loadContent(): GameContent {
  if (!existsSync(CONTENT_PATH)) {
    console.error(`[validate-content] content not found: ${CONTENT_PATH}`);
    process.exit(2);
  }
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(CONTENT_PATH, "utf8"));
  } catch (err) {
    console.error(`[validate-content] invalid JSON: ${String(err)}`);
    process.exit(2);
  }
  // Structural validation against the single source-of-truth schema before any
  // referential cross-checks (matches the api-server write boundary).
  const parsed = gameContentSchema.safeParse(raw);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      console.error(
        `[validate-content] schema: ${issue.path.join(".") || "(root)"} — ${issue.message}`,
      );
    }
    process.exit(1);
  }
  return parsed.data as unknown as GameContent;
}

/** Extract the `id: "..."` values inside the WEAPON_PACKS array of animations.ts. */
function loadAnimPackIds(): Set<string> {
  const src = readFileSync(ANIMS_PATH, "utf8");
  const m = src.match(/WEAPON_PACKS[^=]*=\s*\[([\s\S]*?)\n\];/);
  const body = m ? m[1] : src;
  return new Set([...body.matchAll(/^\s*id:\s*"([^"]+)"/gm)].map((x) => x[1]!));
}

/** Extract all WEAPON_REGISTRY entry ids from weapons.ts. */
function loadRegistryIds(): Set<string> {
  const src = readFileSync(WEAPONS_PATH, "utf8");
  return new Set(
    [...src.matchAll(/^\s*id:\s*"([^"]+)"/gm)].map((x) => x[1]!),
  );
}

/** Extract the keys of HAND_BONE in weapons.ts (valid weapon sockets). */
function loadSocketKeys(): Set<string> {
  const src = readFileSync(WEAPONS_PATH, "utf8");
  const m = src.match(/HAND_BONE[^=]*=\s*\{([\s\S]*?)\n\};/);
  const body = m ? m[1] : "";
  return new Set([...body.matchAll(/^\s*(\w+)\s*:/gm)].map((x) => x[1]!));
}

/** Every animation FBX path declared anywhere in animations.ts (`file: "..."`). */
function loadAnimClipPaths(): Set<string> {
  const src = readFileSync(ANIMS_PATH, "utf8");
  return new Set([...src.matchAll(/file:\s*"([^"]+)"/g)].map((x) => x[1]!));
}

/**
 * Union of every mesh name across all races in mesh-manifest.json, plus any
 * `meshId: "..."` baked into WEAPON_REGISTRY entries. These are the only mesh
 * ids an authored item is allowed to point at.
 */
function loadKnownMeshIds(): Set<string> {
  const known = new Set<string>();
  if (existsSync(MESH_MANIFEST_PATH)) {
    try {
      const manifest = JSON.parse(readFileSync(MESH_MANIFEST_PATH, "utf8")) as {
        races?: Record<string, { meshes?: string[] }>;
      };
      for (const race of Object.values(manifest.races ?? {})) {
        for (const mesh of race.meshes ?? []) known.add(mesh);
      }
    } catch {
      /* manifest parse errors surface as orphan-mesh errors below */
    }
  }
  const weaponsSrc = readFileSync(WEAPONS_PATH, "utf8");
  for (const m of weaponsSrc.matchAll(/meshId:\s*"([^"]+)"/g)) known.add(m[1]!);
  return known;
}

/**
 * Map each WEAPON_REGISTRY id to its `hands`/`hand` so we can sanity-check that a
 * content weapon's authored socket is consistent with the registry weapon it
 * binds to (e.g. a 2H weapon must not be socketed into the off hand).
 */
function loadRegistryHands(): Map<string, { hands: string; hand: string }> {
  const src = readFileSync(WEAPONS_PATH, "utf8");
  const out = new Map<string, { hands: string; hand: string }>();
  for (const m of src.matchAll(/id:\s*"([^"]+)"/g)) {
    const id = m[1]!;
    const window = src.slice(m.index ?? 0, (m.index ?? 0) + 300);
    const hands = window.match(/hands:\s*([^,\n]+)/)?.[1]?.trim();
    const hand = window.match(/hand:\s*"([^"]+)"/)?.[1]?.trim();
    if (hands && hand) out.set(id, { hands, hand });
  }
  return out;
}

/** Expected content socket for a registry weapon's hand/hands semantics. */
function expectedSockets(reg: { hands: string; hand: string }): string[] {
  if (reg.hands === "2") return ["both"];
  if (reg.hand === "off") return ["off"];
  return ["right", "left"];
}

const errors: string[] = [];
const warnings: string[] = [];
const err = (m: string) => errors.push(m);
const warn = (m: string) => warnings.push(m);

function main(): void {
  const c = loadContent();
  const animPacks = loadAnimPackIds();
  const registryIds = loadRegistryIds();
  const socketKeys = loadSocketKeys();
  const animClipPaths = loadAnimClipPaths();
  const knownMeshIds = loadKnownMeshIds();
  const registryHands = loadRegistryHands();

  const effectIds = new Set(c.effects.map((e) => e.id));
  const skillIds = new Set(c.skills.map((s) => s.id));
  const itemIds = new Set(c.items.map((i) => i.id));
  const weaponIds = new Set(c.weapons.map((w) => w.id));
  const slotById = new Map(c.gearSlots.map((s) => [s.id, s]));
  const professionIds = new Set(c.professions.map((p) => p.id));
  const nodeIds = new Set(c.harvestNodes.map((n) => n.id));

  // ── Weapons ─────────────────────────────────────────────────────────────
  for (const w of c.weapons) {
    if (!animPacks.has(w.animPack)) {
      err(`weapon "${w.id}" → unknown animPack "${w.animPack}" (not in WEAPON_PACKS)`);
    }
    if (!w.skills || w.skills.length === 0) {
      err(`weapon "${w.id}" grants no skills (every weapon needs >=1 skill)`);
    }
    for (const sk of w.skills ?? []) {
      if (!skillIds.has(sk)) err(`weapon "${w.id}" → unknown skill "${sk}"`);
    }
    if (!socketKeys.has(w.socket)) {
      err(`weapon "${w.id}" → socket "${w.socket}" not a valid HAND_BONE key`);
    }
    if (w.registryId) {
      if (!registryIds.has(w.registryId)) {
        err(`weapon "${w.id}" → registryId "${w.registryId}" not in WEAPON_REGISTRY`);
      } else {
        // Socket sanity: the authored socket must agree with how the bound
        // registry weapon is actually held (1H / 2H / off-hand).
        const reg = registryHands.get(w.registryId);
        if (reg) {
          const ok = expectedSockets(reg);
          if (socketKeys.has(w.socket) && !ok.includes(w.socket)) {
            err(
              `weapon "${w.id}" → socket "${w.socket}" is inconsistent with registry weapon "${w.registryId}" (hands=${reg.hands}, hand=${reg.hand}; expected socket: ${ok.join(" | ")})`,
            );
          }
        }
      }
    }
  }

  // ── Skills ──────────────────────────────────────────────────────────────
  for (const s of c.skills) {
    for (const fx of s.effects ?? []) {
      if (!effectIds.has(fx)) err(`skill "${s.id}" → unknown effect "${fx}"`);
    }
    // Orphan animation: a bound clip must be a real FBX path from animations.ts.
    if (s.animClip && !animClipPaths.has(s.animClip)) {
      err(`skill "${s.id}" → animClip "${s.animClip}" not found in animations.ts`);
    }
  }

  // ── Items ───────────────────────────────────────────────────────────────
  for (const i of c.items) {
    if (i.slot) {
      const slot = slotById.get(i.slot);
      if (!slot) {
        err(`item "${i.id}" → unknown slot "${i.slot}"`);
      } else if (!slot.accepts.includes(i.category)) {
        err(
          `item "${i.id}" (category "${i.category}") not accepted by slot "${i.slot}" (accepts: ${slot.accepts.join(", ")})`,
        );
      }
    }
    if (i.weaponId && !weaponIds.has(i.weaponId)) {
      err(`item "${i.id}" → unknown weaponId "${i.weaponId}"`);
    }
    // Orphan mesh: an authored meshId must exist in some race FBX (mesh-manifest)
    // or be a registry weapon mesh.
    if (i.meshId && !knownMeshIds.has(i.meshId)) {
      err(`item "${i.id}" → meshId "${i.meshId}" not found in mesh-manifest.json or WEAPON_REGISTRY`);
    }
  }

  // ── Gear-slot fillability ───────────────────────────────────────────────
  for (const slot of c.gearSlots) {
    const fillable = c.items.some((i) => slot.accepts.includes(i.category));
    if (!fillable) {
      err(
        `gear slot "${slot.id}" (${slot.label}) is unfillable — no item with category in [${slot.accepts.join(", ")}]`,
      );
    }
  }

  // ── Harvesting + professions ────────────────────────────────────────────
  for (const n of c.harvestNodes) {
    if (!professionIds.has(n.profession)) {
      err(`harvest node "${n.id}" → unknown profession "${n.profession}"`);
    }
    for (const y of n.yields ?? []) {
      if (!itemIds.has(y)) err(`harvest node "${n.id}" → unknown yield item "${y}"`);
    }
  }
  for (const p of c.professions) {
    for (const n of p.nodes ?? []) {
      if (!nodeIds.has(n)) err(`profession "${p.id}" → unknown harvest node "${n}"`);
    }
    for (const it of p.produces ?? []) {
      if (!itemIds.has(it)) err(`profession "${p.id}" → unknown produced item "${it}"`);
    }
  }

  // ── Orphan VFX (warning only) ───────────────────────────────────────────
  const usedEffects = new Set(c.skills.flatMap((s) => s.effects ?? []));
  for (const e of c.effects) {
    if (!usedEffects.has(e.id)) warn(`effect "${e.id}" is not referenced by any skill (orphan VFX)`);
  }

  // ── Report ──────────────────────────────────────────────────────────────
  const counts =
    `${c.weapons.length} weapons, ${c.skills.length} skills, ${c.effects.length} effects, ` +
    `${c.items.length} items, ${c.gearSlots.length} slots, ${c.harvestNodes.length} nodes, ${c.professions.length} professions`;

  for (const w of warnings) console.warn(`[warn]  ${w}`);

  if (errors.length > 0) {
    for (const e of errors) console.error(`[error] ${e}`);
    console.error(
      `\n[validate-content] FAILED — ${errors.length} error(s), ${warnings.length} warning(s). (${counts})`,
    );
    process.exit(1);
  }

  console.log(
    `[validate-content] OK — all checks passed, ${warnings.length} warning(s). (${counts})`,
  );
}

main();
