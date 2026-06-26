import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promises as fs } from "node:fs";
import { gameContentSchema } from "@workspace/game-content";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// At runtime this module lives in artifacts/api-server/dist, so:
//   ../../character-viewer  → artifacts/character-viewer
//   ../../../attached_assets → <workspace>/attached_assets
export const WORKSPACE_ROOT = path.resolve(__dirname, "../../..");
export const CHAR_VIEWER_DIR = path.resolve(__dirname, "../../character-viewer");
export const ATTACHED_ASSETS_DIR = path.resolve(WORKSPACE_ROOT, "attached_assets");
export const OVERRIDES_PATH = path.resolve(CHAR_VIEWER_DIR, "tools/category-overrides.json");
export const CONTENT_PATH = path.resolve(CHAR_VIEWER_DIR, "public/content/gameContent.json");

export const VALID_CATEGORIES = ["locomotion", "action", "combat", "special"] as const;
export type Category = (typeof VALID_CATEGORIES)[number];

export interface ScannedClip {
  clean: string;
  name: string;
  category: Category;
  suggested: Category;
  loop: boolean;
  overridden: boolean;
  ts: number;
}

interface RunResult {
  code: number;
  stdout: string;
  stderr: string;
}

function run(
  command: string,
  args: string[],
  cwd: string,
): Promise<RunResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd, env: process.env });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (d) => (stdout += d.toString()));
    child.stderr.on("data", (d) => (stderr += d.toString()));
    child.on("error", reject);
    child.on("close", (code) => resolve({ code: code ?? -1, stdout, stderr }));
  });
}

const runTool = (args: string[]) => run(process.execPath, args, CHAR_VIEWER_DIR);

// ── Scan (read-only) ──────────────────────────────────────────────────────────
export async function scanClips(): Promise<ScannedClip[]> {
  const { code, stdout, stderr } = await runTool(["tools/uploads.mjs", "scan"]);
  if (code !== 0) {
    throw new Error(`scan failed (exit ${code}): ${stderr || stdout}`);
  }
  const parsed = JSON.parse(stdout) as { clips: ScannedClip[] };
  return parsed.clips;
}

// ── Overrides ─────────────────────────────────────────────────────────────────
export async function writeOverrides(
  overrides: Record<string, string>,
): Promise<void> {
  const clean: Record<string, string> = {};
  for (const [k, v] of Object.entries(overrides ?? {})) {
    if ((VALID_CATEGORIES as readonly string[]).includes(v)) clean[k] = v;
  }
  if (Object.keys(clean).length === 0) {
    await fs.rm(OVERRIDES_PATH, { force: true });
    return;
  }
  await fs.writeFile(OVERRIDES_PATH, JSON.stringify(clean, null, 2));
}

// ── Game content (read/write committed repo config) ───────────────────────────
export async function readContent(): Promise<unknown> {
  const raw = await fs.readFile(CONTENT_PATH, "utf8");
  return JSON.parse(raw);
}

export async function writeContent(data: unknown): Promise<void> {
  // Enforce the single source-of-truth schema at the write boundary so malformed
  // content can never be persisted. Referential integrity (orphan refs, slot
  // fillability, valid sockets) is checked by the `validate-content` step exposed
  // via the admin Validate panel; structural correctness is enforced here.
  const parsed = gameContentSchema.safeParse(data);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .slice(0, 10)
      .map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`)
      .join("; ");
    throw new Error(`content failed schema validation: ${issues}`);
  }
  await fs.mkdir(path.dirname(CONTENT_PATH), { recursive: true });
  await fs.writeFile(CONTENT_PATH, `${JSON.stringify(parsed.data, null, 2)}\n`);
}

// ── Verification (existing validators) ────────────────────────────────────────
export interface VerifyCheck {
  name: string;
  ok: boolean;
  exitCode: number;
  output: string;
}

export interface VerifyResult {
  ok: boolean;
  checks: VerifyCheck[];
}

export async function runVerify(): Promise<VerifyResult> {
  // 1. Mesh-catalog validator (workspace script).
  const mesh = await run(
    "pnpm",
    ["--filter", "@workspace/scripts", "run", "validate-mesh-catalog"],
    WORKSPACE_ROOT,
  );
  // 2. Animation sanity check (numeric check on baked Bip001 clips), run from
  //    the character-viewer dir where the baked clips + reference FBX live.
  const anims = await runTool(["tools/validate-bake.mjs"]);
  // 3. Game-content production-readiness validator (workspace script).
  const content = await run(
    "pnpm",
    ["--filter", "@workspace/scripts", "run", "validate-content"],
    WORKSPACE_ROOT,
  );

  const checks: VerifyCheck[] = [
    {
      name: "Mesh catalog",
      ok: mesh.code === 0,
      exitCode: mesh.code,
      output: `${mesh.stdout}\n${mesh.stderr}`.trim(),
    },
    {
      name: "Animation sanity",
      ok: anims.code === 0,
      exitCode: anims.code,
      output: `${anims.stdout}\n${anims.stderr}`.trim(),
    },
    {
      name: "Game content",
      ok: content.code === 0,
      exitCode: content.code,
      output: `${content.stdout}\n${content.stderr}`.trim(),
    },
  ];

  return { ok: checks.every((c) => c.ok), checks };
}

// ── Import job (copy → bake per category → gen) ───────────────────────────────
export type StepStatus = "pending" | "running" | "done" | "error";

export interface JobStep {
  name: string;
  status: StepStatus;
  detail?: string;
}

export interface ImportResult {
  copied: number;
  baked: number;
  skipped: number;
  failed: number;
  entries: number;
  perCategory: Record<string, { baked: number; skipped: number; failed: number }>;
}

export interface ImportJob {
  id: string;
  status: "running" | "done" | "error";
  steps: JobStep[];
  result?: ImportResult;
  error?: string;
  startedAt: number;
  finishedAt?: number;
}

const jobs = new Map<string, ImportJob>();
// Each run wipes and rebuilds shared upload/baked directories, so only one
// import may run at a time — overlapping runs would corrupt each other.
let activeJobId: string | null = null;

export function getJob(id: string): ImportJob | undefined {
  return jobs.get(id);
}

export function getActiveJob(): ImportJob | undefined {
  return activeJobId ? jobs.get(activeJobId) : undefined;
}

function num(re: RegExp, text: string, group = 1): number {
  const m = text.match(re);
  return m ? Number(m[group]) : 0;
}

async function listUploadCategories(): Promise<string[]> {
  const uploadsDir = path.resolve(CHAR_VIEWER_DIR, "public/anims/uploads");
  try {
    const entries = await fs.readdir(uploadsDir, { withFileTypes: true });
    return entries
      .filter((e) => e.isDirectory())
      .map((e) => e.name)
      .filter((n) => (VALID_CATEGORIES as readonly string[]).includes(n));
  } catch {
    return [];
  }
}

export function startImportJob(): ImportJob {
  const id = `imp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const job: ImportJob = {
    id,
    status: "running",
    steps: [{ name: "copy", status: "pending" }],
    startedAt: Date.now(),
  };
  jobs.set(id, job);
  activeJobId = id;
  void runPipeline(job).finally(() => {
    if (activeJobId === id) activeJobId = null;
  });
  return job;
}

async function runPipeline(job: ImportJob): Promise<void> {
  const result: ImportResult = {
    copied: 0,
    baked: 0,
    skipped: 0,
    failed: 0,
    entries: 0,
    perCategory: {},
  };

  const fail = (step: JobStep, msg: string) => {
    step.status = "error";
    step.detail = msg;
    job.status = "error";
    job.error = msg;
    job.finishedAt = Date.now();
  };

  try {
    // 1. copy / dedupe / categorize
    const copyStep = job.steps[0]!;
    copyStep.status = "running";
    const copy = await runTool(["tools/uploads.mjs", "copy"]);
    if (copy.code !== 0) return fail(copyStep, copy.stderr || copy.stdout);
    result.copied = num(/copied (\d+) unique clips/, copy.stdout);
    copyStep.status = "done";
    copyStep.detail = `${result.copied} unique clips staged`;

    // 2. bake each category that has staged uploads (per-category avoids timeouts)
    const categories = await listUploadCategories();
    for (const cat of categories) {
      const step: JobStep = { name: `bake:${cat}`, status: "running" };
      job.steps.push(step);
      const bake = await runTool(["tools/bake-anims.mjs", `uploads/${cat}`]);
      if (bake.code !== 0) return fail(step, bake.stderr || bake.stdout);
      const baked = num(/done: (\d+) baked/, bake.stdout);
      const skipped = num(/(\d+) skipped/, bake.stdout);
      const failed = num(/(\d+) failed/, bake.stdout);
      result.perCategory[cat] = { baked, skipped, failed };
      result.baked += baked;
      result.skipped += skipped;
      result.failed += failed;
      step.status = "done";
      step.detail = `${baked} baked, ${skipped} skipped, ${failed} failed`;
    }

    // 3. regenerate the typed registry
    const genStep: JobStep = { name: "gen", status: "running" };
    job.steps.push(genStep);
    const gen = await runTool(["tools/uploads.mjs", "gen"]);
    if (gen.code !== 0) return fail(genStep, gen.stderr || gen.stdout);
    result.entries = num(/wrote (\d+) entries/, gen.stdout);
    genStep.status = "done";
    genStep.detail = `${result.entries} registry entries`;

    job.result = result;
    job.status = "done";
    job.finishedAt = Date.now();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const running = job.steps.find((s) => s.status === "running");
    if (running) fail(running, msg);
    else {
      job.status = "error";
      job.error = msg;
      job.finishedAt = Date.now();
    }
  }
}
