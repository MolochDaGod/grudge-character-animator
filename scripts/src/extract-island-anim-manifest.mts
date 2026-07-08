/**
 * Extract embedded GLB animation catalogs for island animals (worge-forms + ranger pets).
 * Writes manifests/*.controller.json with clip names, durations, and gameplay wiring.
 *
 *   pnpm --filter @workspace/scripts exec tsx ./src/extract-island-anim-manifest.mts
 *   pnpm --filter @workspace/scripts exec tsx ./src/extract-island-anim-manifest.mts -- --root "C:/path/grudge6-baked-characters"
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { NodeIO, type Animation } from "@gltf-transform/core";

const DEFAULT_ROOT = "C:/Users/david/Downloads/grudge6-baked-characters";

type EntityKind = "worge-form" | "ranger-pet" | "island-animal";

interface EntitySpec {
  id: string;
  kind: EntityKind;
  glb: string;
  /** Optional source file to copy when staging canonical pet paths. */
  sourceGlb?: string;
  clipPrefix?: string | null;
  locomotion: {
    idle: string;
    walk: string;
    run: string;
    canter?: string;
  };
  combat?: {
    attack?: string;
    hit?: string;
    dead?: string;
    alert?: string;
  };
  abilities?: string[];
}

const WORGE_FORMS: EntitySpec[] = [
  {
    id: "bear",
    kind: "worge-form",
    glb: "worge-forms/bear.glb",
    locomotion: {
      idle: "bear_idle_static_pose_01",
      walk: "black_bear_walk_fwd",
      run: "bear_run_fwd_01",
      canter: "bear_canter_fwd_01",
    },
    combat: {
      attack: "bear_attack_01",
      hit: "bear_hit_chest_front_01",
      dead: "bear_dead_reaction_lft_01",
      alert: "bear_idle_alerted_bark_01",
    },
    abilities: [
      "bear_attack_01",
      "bear_idle_alerted_bark_01",
      "bear_idle_smell_01",
      "bear_low_pose_to_jump_fwd_01",
    ],
  },
  {
    id: "boar",
    kind: "worge-form",
    glb: "worge-forms/boar.glb",
    clipPrefix: "wild_boar_walk_fwd_bank_rgt.001|",
    locomotion: {
      idle: "wild_boar_idle_pose_01 static",
      walk: "wild_boar_walk_fwd_01",
      run: "wild_boar_run_fwd_01",
      canter: "wild_boar_trot_fwd_01",
    },
    combat: {
      attack: "wild_boar_attack_02",
      hit: "wild_boar_hit_hip_lft_01",
      dead: "wild_boar_dead_reaction_lft_01",
      alert: "wild_boar_idle_alerted_bark_01",
    },
    abilities: [
      "wild_boar_attack_02",
      "wild_boar_idle_shake_head_01",
      "wild_boar_sprint_fwd_01",
      "wild_boar_low_pose_to_jump_135_rgt",
      "wild_boar_idle_bark_01",
    ],
  },
  {
    id: "goat",
    kind: "worge-form",
    glb: "worge-forms/goat.glb",
    locomotion: {
      idle: "beceite_ibex_rest_01",
      walk: "beceite_ibex_walk_fwd_01",
      run: "beceite_ibex_run_fwd_01",
      canter: "beceite_ibex_canter_fwd_01",
    },
    combat: {
      hit: "beceite_ibex_hit_chest_front_01",
    },
    abilities: [
      "beceite_ibex_low_pose_to_jump_fwd_01",
      "beceite_ibex_low_pose_to_mantle_high",
      "beceite_ibex_shimmy_fwd_01",
    ],
  },
];

const RANGER_PETS: EntitySpec[] = [
  {
    id: "wolf",
    kind: "ranger-pet",
    glb: "pets/wolf/wolf.glb",
    sourceGlb: "Pets/gray_wolf_from_cotw_game (1).glb",
    clipPrefix: "Gray.Wolf|",
    locomotion: {
      idle: "idlepose",
      walk: "walk fwd",
      run: "run fwd",
    },
    combat: {
      attack: "attack fwd",
      hit: "hit chest front 2",
      alert: "idle bark",
    },
  },
  {
    id: "gorilla",
    kind: "ranger-pet",
    glb: "pets/gorilla/gorilla.glb",
    sourceGlb: "Pets/bigfoot.glb",
    clipPrefix: "Bigfoot_Mesh|",
    locomotion: {
      idle: "BigFoot_Idle",
      walk: "Bigfoot_Walk_v4",
      run: "Bigfoot_Run_v6",
    },
    combat: {
      attack: "B_SavageHits_Stepico_Fix_v7",
      hit: "B_TP_Hit_L_v88",
      dead: "B_Death_1",
    },
  },
  {
    id: "kangaroo",
    kind: "ranger-pet",
    glb: "pets/kangaroo/kangaroo.glb",
    sourceGlb: "Pets/male_kangaroo_from_cotw_game.glb",
    clipPrefix: "Armature.001|",
    locomotion: {
      idle: "kangaroo_idle_01",
      walk: "kangaroo_walk_fwd_01",
      run: "kangaroo_sprint_fwd_01",
    },
    combat: {
      attack: "kangaroo_aggressive_attack_stomping_01",
      hit: "kangaroo_hit_chest_front_01",
      dead: "kangaroo_dead_pose_lft_01",
      alert: "kangaroo_idle_alerted_shared_bark_01",
    },
  },
];

function parseArgs(): { root: string; stagePets: boolean } {
  const argv = process.argv.slice(2);
  let root = DEFAULT_ROOT;
  let stagePets = true;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--root" && argv[i + 1]) {
      root = argv[++i];
    } else if (argv[i] === "--no-stage-pets") {
      stagePets = false;
    }
  }
  return { root, stagePets };
}

function clipSuffix(name: string): string {
  const bar = name.lastIndexOf("|");
  return (bar >= 0 ? name.slice(bar + 1) : name).trim();
}

function normalizeClip(name: string): string {
  return clipSuffix(name).toLowerCase();
}

function animDurationSec(anim: Animation): number {
  let max = 0;
  for (const sampler of anim.listSamplers()) {
    const input = sampler.getInput();
    const arr = input?.getArray();
    if (arr && arr.length > 0) max = Math.max(max, arr[arr.length - 1]!);
  }
  return Math.round(max * 100) / 100;
}

function categorize(name: string): string {
  const n = normalizeClip(name);
  if (/dead|death/.test(n)) return "dead";
  if (/attack|gore|savage|stomp/.test(n)) return "attack";
  if (/hit/.test(n)) return "hit";
  if (/alert|bark|aggressive/.test(n)) return "alert";
  if (/eat|graz|drink/.test(n)) return "ambient";
  if (/smell|shake|scratch|groom|rest/.test(n)) return "ambient";
  if (/jump|leap|mantle|shimmy/.test(n)) return "ability";
  if (/sprint|run/.test(n)) return "run";
  if (/canter|trot/.test(n)) return "canter";
  if (/walk/.test(n)) return "walk";
  if (/turn/.test(n)) return "turn";
  if (/idle|pose|static|sleep|sit/.test(n)) return "idle";
  if (/transition|to_/.test(n)) return "transition";
  return "other";
}

function resolveClipKey(want: string, available: string[]): string | null {
  const target = normalizeClip(want);
  for (const n of available) {
    if (normalizeClip(n) === target) return n;
  }
  for (const n of available) {
    const segs = n.split("|").map((s) => s.trim().toLowerCase()).filter(Boolean);
    if (segs.includes(target)) return n;
  }
  for (const n of available) {
    const segs = n.split("|").map((s) => s.trim().toLowerCase()).filter(Boolean);
    if (segs.some((seg) => seg.includes(target))) return n;
  }
  return null;
}

function stagePetGlb(root: string, spec: EntitySpec): void {
  if (!spec.sourceGlb) return;
  const src = join(root, spec.sourceGlb);
  const dest = join(root, spec.glb);
  if (!existsSync(src)) {
    console.warn(`  ! missing source ${spec.sourceGlb}`);
    return;
  }
  mkdirSync(dirname(dest), { recursive: true });
  if (!existsSync(dest) || statSync(src).mtimeMs > statSync(dest).mtimeMs) {
    copyFileSync(src, dest);
    console.log(`  staged ${spec.glb} ← ${spec.sourceGlb}`);
  }
}

async function extractEntity(root: string, spec: EntitySpec, io: NodeIO): Promise<Record<string, unknown>> {
  const glbPath = join(root, spec.glb);
  if (!existsSync(glbPath)) throw new Error(`missing GLB: ${spec.glb}`);

  const doc = await io.read(glbPath);
  const anims = doc.getRoot().listAnimations();
  const clipNames = anims.map((a) => a.getName()).sort();

  const clips = anims
    .map((a) => {
      const name = a.getName();
      const dur = animDurationSec(a);
      return {
        name,
        suffix: clipSuffix(name),
        normalized: normalizeClip(name),
        durationSec: dur,
        loop: dur > 0.2 && !/to_|transition|dead|attack|hit|jump|mantle|shake_head/.test(normalizeClip(name)),
        category: categorize(name),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  const resolve = (key: string | undefined) =>
    key ? resolveClipKey(key, clipNames) : null;

  const locomotionResolved = Object.fromEntries(
    Object.entries(spec.locomotion).map(([k, v]) => [k, resolve(v)]),
  );
  const combatResolved = spec.combat
    ? Object.fromEntries(Object.entries(spec.combat).map(([k, v]) => [k, resolve(v)]))
    : undefined;
  const abilitiesResolved = spec.abilities?.map((k) => ({
    key: k,
    clip: resolve(k),
  }));

  const missing: string[] = [];
  for (const [k, v] of Object.entries(spec.locomotion)) {
    if (!resolve(v)) missing.push(`locomotion.${k}: ${v}`);
  }
  if (spec.combat) {
    for (const [k, v] of Object.entries(spec.combat)) {
      if (v && !resolve(v)) missing.push(`combat.${k}: ${v}`);
    }
  }
  for (const k of spec.abilities ?? []) {
    if (!resolve(k)) missing.push(`ability: ${k}`);
  }

  return {
    id: spec.id,
    kind: spec.kind,
    glb: spec.glb,
    clipPrefix: spec.clipPrefix ?? null,
    clipCount: clips.length,
    locomotion: spec.locomotion,
    locomotionResolved,
    combat: spec.combat,
    combatResolved,
    abilities: abilitiesResolved,
    controller: {
      profile: "embedded-glb",
      locomotion: spec.locomotion,
      combat: spec.combat ?? {},
      abilities: spec.abilities ?? [],
    },
    clips,
    validation: {
      ok: missing.length === 0,
      missing,
    },
    generatedAt: new Date().toISOString(),
  };
}

function listIslandAnimals(root: string): { id: string; glb: string; bytes: number }[] {
  const petsDir = join(root, "Pets");
  if (!existsSync(petsDir)) return [];
  return readdirSync(petsDir)
    .filter((f) => f.toLowerCase().endsWith(".glb"))
    .map((f) => {
      const full = join(petsDir, f);
      const id = basename(f, ".glb").replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase();
      return { id, glb: `Pets/${f}`, bytes: statSync(full).size };
    })
    .sort((a, b) => a.id.localeCompare(b.id));
}

function listExtraWorgeForms(root: string): { id: string; glb: string; bytes: number }[] {
  const dir = join(root, "worge-forms");
  const starters = new Set(["bear", "boar", "goat"]);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.toLowerCase().endsWith(".glb"))
    .filter((f) => !starters.has(basename(f, ".glb")))
    .map((f) => {
      const full = join(dir, f);
      const id = basename(f, ".glb").replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase();
      return { id, glb: `worge-forms/${f}`, bytes: statSync(full).size };
    })
    .sort((a, b) => a.id.localeCompare(b.id));
}

function patchIndex(root: string, manifests: Record<string, string>): void {
  const indexPath = join(root, "index.json");
  const index = JSON.parse(readFileSync(indexPath, "utf8")) as Record<string, unknown>;

  index.worgeForms = WORGE_FORMS.map((f) => ({
    id: f.id,
    glb: f.glb,
    manifest: manifests[`worge-forms/${f.id}`],
    role: f.id === "bear" ? "tank" : f.id === "boar" ? "dps" : "travel",
  }));

  index.rangerPets = {
    note: "Three starter companions for trapped-beast rangers. Canonical GLBs under pets/<id>/<id>.glb.",
    starters: RANGER_PETS.map((p) => ({
      id: p.id,
      glb: p.glb,
      manifest: manifests[`pets/${p.id}`],
      source: p.sourceGlb,
    })),
  };

  index.islandAnimals = {
    note: "Call of the Wild island fauna — trap on islands; extend rangerPets.starters to add more.",
    pool: listIslandAnimals(root),
  };

  index.islandWorgeForms = {
    note: "Extra shapeshift candidates staged beside starter bear/boar/goat.",
    pool: listExtraWorgeForms(root),
  };

  writeFileSync(indexPath, JSON.stringify(index, null, 2) + "\n");
  console.log(`✓ patched ${indexPath}`);
}

async function main(): Promise<void> {
  const { root, stagePets } = parseArgs();
  if (!existsSync(root)) {
    console.error(`root not found: ${root}`);
    process.exit(1);
  }

  const io = new NodeIO();
  const manifestPaths: Record<string, string> = {};

  if (stagePets) {
    console.log("staging ranger pet GLBs…");
    for (const pet of RANGER_PETS) stagePetGlb(root, pet);
  }

  console.log("extracting worge-form manifests…");
  const worgeDir = join(root, "manifests", "worge-forms");
  mkdirSync(worgeDir, { recursive: true });
  for (const spec of WORGE_FORMS) {
    const manifest = await extractEntity(root, spec, io);
    const rel = `manifests/worge-forms/${spec.id}.controller.json`;
    const out = join(root, rel);
    writeFileSync(out, JSON.stringify(manifest, null, 2) + "\n");
    manifestPaths[`worge-forms/${spec.id}`] = rel;
    const v = manifest.validation as { ok: boolean; missing: string[] };
    const flag = v.ok ? "✓" : "!";
    console.log(`  ${flag} ${spec.id} — ${manifest.clipCount} clips${v.ok ? "" : ` (missing: ${v.missing.join(", ")})`}`);
  }

  console.log("extracting ranger-pet manifests…");
  const petsDir = join(root, "manifests", "pets");
  mkdirSync(petsDir, { recursive: true });
  for (const spec of RANGER_PETS) {
    const manifest = await extractEntity(root, spec, io);
    const rel = `manifests/pets/${spec.id}.controller.json`;
    const out = join(root, rel);
    writeFileSync(out, JSON.stringify(manifest, null, 2) + "\n");
    manifestPaths[`pets/${spec.id}`] = rel;
    const v = manifest.validation as { ok: boolean; missing: string[] };
    const flag = v.ok ? "✓" : "!";
    console.log(`  ${flag} ${spec.id} — ${manifest.clipCount} clips${v.ok ? "" : ` (missing: ${v.missing.join(", ")})`}`);
  }

  patchIndex(root, manifestPaths);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});