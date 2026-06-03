import { Router, type IRouter, type Request, type Response, type NextFunction } from "express";
import multer from "multer";
import path from "node:path";
import { promises as fs } from "node:fs";
import {
  ATTACHED_ASSETS_DIR,
  scanClips,
  writeOverrides,
  startImportJob,
  getJob,
  getActiveJob,
  runVerify,
  readContent,
  writeContent,
} from "../lib/adminPipeline";

const router: IRouter = Router();

// Soft dev gate. The admin pipeline writes to the repo filesystem, so it is
// ONLY available in development (production has no writable FS) and behind a
// shared password. This is intentionally a low-stakes gate, not real auth.
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? "admin123";
const IS_PROD = process.env.NODE_ENV === "production";

function requireDevAndAuth(req: Request, res: Response, next: NextFunction): void {
  if (IS_PROD) {
    res.status(403).json({ error: "Admin pipeline is disabled in production." });
    return;
  }
  const provided = req.header("x-admin-password");
  if (provided !== ADMIN_PASSWORD) {
    res.status(401).json({ error: "Invalid admin password." });
    return;
  }
  next();
}

router.use("/admin", requireDevAndAuth);

// Confirm credentials / dev availability.
router.post("/admin/login", (_req, res) => {
  res.json({ ok: true, devMode: !IS_PROD });
});

// ── Upload FBX into attached_assets (timestamped so dedupe keeps newest) ───────
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 100 * 1024 * 1024, files: 100 },
});

function slug(base: string): string {
  return base
    .replace(/\.fbx$/i, "")
    .replace(/[^A-Za-z0-9_]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "");
}

router.post(
  "/admin/upload",
  upload.array("files"),
  async (req: Request, res: Response) => {
    const files = (req.files as Express.Multer.File[] | undefined) ?? [];
    if (files.length === 0) {
      res.status(400).json({ error: "No files uploaded." });
      return;
    }
    await fs.mkdir(ATTACHED_ASSETS_DIR, { recursive: true });
    const saved: { name: string; savedAs: string }[] = [];
    const rejected: string[] = [];
    const stamp = Date.now();
    for (const f of files) {
      if (!/\.fbx$/i.test(f.originalname)) {
        rejected.push(f.originalname);
        continue;
      }
      const clean = slug(f.originalname);
      const savedAs = `${clean}_${stamp}.fbx`;
      await fs.writeFile(path.join(ATTACHED_ASSETS_DIR, savedAs), f.buffer);
      saved.push({ name: f.originalname, savedAs });
    }
    req.log.info({ saved: saved.length, rejected: rejected.length }, "admin upload");
    res.json({ saved, rejected });
  },
);

// ── Scan staged clips (with resolved categories) ──────────────────────────────
router.get("/admin/scan", async (req: Request, res: Response) => {
  try {
    const clips = await scanClips();
    res.json({ clips });
  } catch (err) {
    req.log.error({ err }, "admin scan failed");
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

// ── Start the import pipeline (returns a job id to poll) ───────────────────────
router.post("/admin/import", async (req: Request, res: Response) => {
  try {
    const active = getActiveJob();
    if (active) {
      res.status(409).json({ error: "An import is already running.", jobId: active.id });
      return;
    }
    const overrides = (req.body?.overrides ?? {}) as Record<string, string>;
    await writeOverrides(overrides);
    const job = startImportJob();
    res.status(202).json({ jobId: job.id });
  } catch (err) {
    req.log.error({ err }, "admin import failed to start");
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

router.get("/admin/import/:jobId", (req: Request, res: Response) => {
  const job = getJob(String(req.params.jobId));
  if (!job) {
    res.status(404).json({ error: "Job not found." });
    return;
  }
  res.json(job);
});

// ── Game content authoring (read/write committed repo config) ─────────────────
router.get("/admin/content", async (req: Request, res: Response) => {
  try {
    const content = await readContent();
    res.json(content);
  } catch (err) {
    req.log.error({ err }, "admin content read failed");
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

router.put("/admin/content", async (req: Request, res: Response) => {
  try {
    await writeContent(req.body);
    res.json({ ok: true });
  } catch (err) {
    req.log.error({ err }, "admin content write failed");
    res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

// ── Run existing validators ───────────────────────────────────────────────────
router.post("/admin/verify", async (req: Request, res: Response) => {
  try {
    const result = await runVerify();
    res.json(result);
  } catch (err) {
    req.log.error({ err }, "admin verify failed");
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

export default router;
