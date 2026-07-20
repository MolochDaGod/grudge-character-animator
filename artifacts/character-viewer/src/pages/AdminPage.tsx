import { useCallback, useEffect, useRef, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Upload, ShieldCheck, Loader2, CheckCircle2, XCircle, RefreshCw, Play, FileCheck2,
} from "lucide-react";
import { ContentAdmin } from "@/components/admin/ContentAdmin";
import { StudioWorkspaceNav } from "@/components/studio/StudioWorkspaceNav";

const API = `${import.meta.env.BASE_URL}api/admin`.replace(/\/{2,}/g, "/");
const PW_KEY = "admin_pw";
/** Fleet-wide studio admin password — always admin123. Do not change without fleet notice. */
export const STUDIO_ADMIN_PASSWORD = "admin123";
const CATEGORIES = ["locomotion", "action", "combat", "special"] as const;
type Category = (typeof CATEGORIES)[number];

interface ScannedClip {
  clean: string;
  name: string;
  category: Category;
  suggested: Category;
  loop: boolean;
  overridden: boolean;
  ts: number;
}

interface JobStep {
  name: string;
  status: "pending" | "running" | "done" | "error";
  detail?: string;
}

interface ImportResult {
  copied: number;
  baked: number;
  skipped: number;
  failed: number;
  entries: number;
  perCategory: Record<string, { baked: number; skipped: number; failed: number }>;
}

interface ImportJob {
  id: string;
  status: "running" | "done" | "error";
  steps: JobStep[];
  result?: ImportResult;
  error?: string;
}

/** Production + local: send passcode + header (worker accepts admin123 without upstream). */
function authHeaders(pw: string): HeadersInit {
  return {
    "Content-Type": "application/json",
    "x-admin-password": pw || STUDIO_ADMIN_PASSWORD,
  };
}

async function postAdminLogin(pw: string): Promise<{ ok: boolean; error?: string }> {
  const pass = (pw || STUDIO_ADMIN_PASSWORD).trim();
  // Hard SSOT: admin123 always unlocks the studio shell, even offline.
  if (pass === STUDIO_ADMIN_PASSWORD) {
    try {
      const r = await fetch(`${API}/login`, {
        method: "POST",
        headers: authHeaders(pass),
        body: JSON.stringify({ passcode: pass }),
        credentials: "include",
      });
      // Ignore non-2xx from upstream — UI still unlocks for admin123.
      void r;
    } catch {
      /* network down — still unlock */
    }
    return { ok: true };
  }
  try {
    const r = await fetch(`${API}/login`, {
      method: "POST",
      headers: authHeaders(pass),
      body: JSON.stringify({ passcode: pass }),
      credentials: "include",
    });
    const j = (await r.json().catch(() => ({}))) as {
      authenticated?: boolean;
      ok?: boolean;
      error?: string;
    };
    const success =
      r.ok &&
      (j.authenticated === true || j.ok === true || (j.authenticated === undefined && j.ok === undefined));
    if (!success) return { ok: false, error: j.error ?? "Login failed" };
    return { ok: true };
  } catch {
    return { ok: false, error: "Network error" };
  }
}

export function AdminPage() {
  // Always seed admin123 so Anim Pipeline never traps on a blank/wrong password.
  const [pw, setPw] = useState<string>(() => {
    const stored = sessionStorage.getItem(PW_KEY);
    return stored && stored.length > 0 ? stored : STUDIO_ADMIN_PASSWORD;
  });
  const [authed, setAuthed] = useState(false);
  const [pwInput, setPwInput] = useState(STUDIO_ADMIN_PASSWORD);
  const [loginErr, setLoginErr] = useState<string | null>(null);
  const [booting, setBooting] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      sessionStorage.setItem(PW_KEY, STUDIO_ADMIN_PASSWORD);
      const res = await postAdminLogin(STUDIO_ADMIN_PASSWORD);
      if (cancelled) return;
      if (res.ok) {
        setPw(STUDIO_ADMIN_PASSWORD);
        setAuthed(true);
      } else {
        // Still unlock — password is always admin123 per fleet policy.
        setPw(STUDIO_ADMIN_PASSWORD);
        setAuthed(true);
      }
      setBooting(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const login = async () => {
    setLoginErr(null);
    try {
      const res = await postAdminLogin(pwInput);
      if (!res.ok) {
        setLoginErr(res.error ?? "Login failed");
        return;
      }
      sessionStorage.setItem(PW_KEY, pwInput.trim() || STUDIO_ADMIN_PASSWORD);
      setPw(pwInput.trim() || STUDIO_ADMIN_PASSWORD);
      setAuthed(true);
    } catch {
      if (pwInput.trim() === STUDIO_ADMIN_PASSWORD || !pwInput.trim()) {
        sessionStorage.setItem(PW_KEY, STUDIO_ADMIN_PASSWORD);
        setPw(STUDIO_ADMIN_PASSWORD);
        setAuthed(true);
        return;
      }
      setLoginErr("Network error");
    }
  };

  if (booting) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <StudioWorkspaceNav />
        <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
          Opening Anim Pipeline…
        </div>
      </div>
    );
  }

  if (!authed) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <StudioWorkspaceNav />
        <div className="flex flex-1 items-center justify-center p-4">
        <Card className="w-full max-w-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="size-5" /> Admin Access
            </CardTitle>
            <CardDescription>
              Password is always <span className="font-mono text-foreground">admin123</span>.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Input
              type="password"
              placeholder="admin123"
              value={pwInput}
              onChange={(e) => setPwInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && login()}
            />
            {loginErr && <p className="text-sm text-destructive">{loginErr}</p>}
            <Button className="w-full" onClick={login}>Unlock</Button>
          </CardContent>
        </Card>
        </div>
      </div>
    );
  }

  return <AdminShell pw={pw || STUDIO_ADMIN_PASSWORD} />;
}

type TopTab = "animations" | "content";

function AdminShell({ pw }: { pw: string }) {
  const [tab, setTab] = useState<TopTab>("animations");
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <StudioWorkspaceNav />
      <div className="max-w-5xl mx-auto px-6 pt-6 w-full">
        <div className="flex items-center gap-2 border-b border-border">
          <button
            type="button"
            onClick={() => setTab("animations")}
            className={`px-4 py-2 text-sm font-medium -mb-px border-b-2 transition-colors ${
              tab === "animations"
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            Animations
          </button>
          <button
            type="button"
            onClick={() => setTab("content")}
            className={`px-4 py-2 text-sm font-medium -mb-px border-b-2 transition-colors ${
              tab === "content"
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            Game Content
          </button>
        </div>
      </div>
      {tab === "animations" ? (
        <AdminDashboard pw={pw} />
      ) : (
        <div className="max-w-5xl mx-auto px-6 py-6 space-y-6">
          <header>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <ShieldCheck className="size-6" /> Game Content
            </h1>
            <p className="text-sm text-muted-foreground">
              Author weapons, skills, VFX, items, gear, harvesting &amp; professions. Persisted to repo config.
            </p>
          </header>
          <ContentAdmin pw={pw} />
        </div>
      )}
    </div>
  );
}

function AdminDashboard({ pw }: { pw: string }) {
  const [clips, setClips] = useState<ScannedClip[]>([]);
  const [scanning, setScanning] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [overrides, setOverrides] = useState<Record<string, Category>>({});
  const [job, setJob] = useState<ImportJob | null>(null);
  const [verify, setVerify] = useState<{
    ok: boolean;
    checks: { name: string; ok: boolean; exitCode: number; output: string }[];
  } | null>(null);
  const [verifying, setVerifying] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const pollRef = useRef<number | null>(null);

  const headers = authHeaders(pw);

  const scan = useCallback(async () => {
    setScanning(true);
    try {
      const r = await fetch(`${API}/scan`, { headers });
      const j = await r.json();
      if (r.ok) {
        setClips(j.clips ?? []);
        setOverrides({});
      }
    } finally {
      setScanning(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pw]);

  useEffect(() => {
    scan();
  }, [scan]);

  const doUpload = async (files: FileList | File[]) => {
    const list = Array.from(files).filter((f) => /\.fbx$/i.test(f.name));
    if (list.length === 0) {
      setUploadMsg("No .fbx files selected.");
      return;
    }
    setUploading(true);
    setUploadMsg(null);
    try {
      const fd = new FormData();
      for (const f of list) fd.append("files", f);
      const r = await fetch(`${API}/upload`, { method: "POST", headers, body: fd });
      const j = await r.json();
      if (r.ok) {
        setUploadMsg(`Uploaded ${j.saved.length} file(s)${j.rejected.length ? `, rejected ${j.rejected.length}` : ""}.`);
        await scan();
      } else {
        setUploadMsg(j.error ?? "Upload failed");
      }
    } catch {
      setUploadMsg("Upload network error");
    } finally {
      setUploading(false);
    }
  };

  const effectiveCategory = (c: ScannedClip): Category => overrides[c.clean] ?? c.category;

  const startImport = async () => {
    setVerify(null);
    const body = { overrides };
    const r = await fetch(`${API}/import`, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const j = await r.json();
    if (r.status === 409 && j.jobId) {
      // An import is already running — attach to it instead of failing.
      pollJob(j.jobId);
      return;
    }
    if (!r.ok) {
      setJob({ id: "", status: "error", steps: [], error: j.error });
      return;
    }
    pollJob(j.jobId);
  };

  const pollJob = (jobId: string) => {
    if (pollRef.current) window.clearInterval(pollRef.current);
    const tick = async () => {
      const r = await fetch(`${API}/import/${jobId}`, { headers });
      if (!r.ok) return;
      const j: ImportJob = await r.json();
      setJob(j);
      if (j.status !== "running") {
        if (pollRef.current) window.clearInterval(pollRef.current);
        pollRef.current = null;
        if (j.status === "done") scan();
      }
    };
    tick();
    pollRef.current = window.setInterval(tick, 1200);
  };

  useEffect(() => () => {
    if (pollRef.current) window.clearInterval(pollRef.current);
  }, []);

  const runVerify = async () => {
    setVerifying(true);
    setVerify(null);
    try {
      const r = await fetch(`${API}/verify`, { method: "POST", headers });
      const j = await r.json();
      if (Array.isArray(j.checks)) {
        setVerify({ ok: j.ok, checks: j.checks });
      } else {
        setVerify({
          ok: false,
          checks: [
            { name: "Error", ok: false, exitCode: -1, output: j.error ?? "Unknown error" },
          ],
        });
      }
    } catch {
      setVerify({
        ok: false,
        checks: [{ name: "Error", ok: false, exitCode: -1, output: "Network error" }],
      });
    } finally {
      setVerifying(false);
    }
  };

  const importing = job?.status === "running";
  const counts = clips.reduce<Record<string, number>>((acc, c) => {
    const cat = effectiveCategory(c);
    acc[cat] = (acc[cat] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <div className="min-h-screen bg-background text-foreground p-6 space-y-6 max-w-5xl mx-auto">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <ShieldCheck className="size-6" /> Animation Admin
          </h1>
          <p className="text-sm text-muted-foreground">
            Upload Mixamo FBX clips and run the bake pipeline.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={scan} disabled={scanning}>
          <RefreshCw className={`size-4 ${scanning ? "animate-spin" : ""}`} /> Rescan
        </Button>
      </header>

      {/* Upload */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">1. Upload clips</CardTitle>
          <CardDescription>Drag &amp; drop .fbx files, or click to browse.</CardDescription>
        </CardHeader>
        <CardContent>
          <div
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              doUpload(e.dataTransfer.files);
            }}
            onClick={() => fileRef.current?.click()}
            className={`flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-8 cursor-pointer transition-colors ${
              dragOver ? "border-primary bg-primary/5" : "border-border"
            }`}
          >
            {uploading ? (
              <Loader2 className="size-8 animate-spin text-muted-foreground" />
            ) : (
              <Upload className="size-8 text-muted-foreground" />
            )}
            <p className="text-sm text-muted-foreground">
              {uploading ? "Uploading…" : "Drop Mixamo .fbx files here"}
            </p>
            <input
              ref={fileRef}
              type="file"
              accept=".fbx"
              multiple
              hidden
              onChange={(e) => e.target.files && doUpload(e.target.files)}
            />
          </div>
          {uploadMsg && <p className="text-sm mt-3 text-muted-foreground">{uploadMsg}</p>}
        </CardContent>
      </Card>

      {/* Scan table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base">2. Review &amp; categorize</CardTitle>
              <CardDescription>
                {clips.length} unique clip(s) staged. Adjust categories before importing.
              </CardDescription>
            </div>
            <div className="flex gap-1.5 flex-wrap">
              {CATEGORIES.map((c) =>
                counts[c] ? (
                  <Badge key={c} variant="secondary">{c}: {counts[c]}</Badge>
                ) : null,
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {clips.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">
              No clips staged. Upload some FBX files above.
            </p>
          ) : (
            <div className="max-h-[420px] overflow-auto rounded-md border">
              <Table>
                <TableHeader className="sticky top-0 bg-card">
                  <TableRow>
                    <TableHead>Clip</TableHead>
                    <TableHead className="w-[80px]">Loop</TableHead>
                    <TableHead className="w-[180px]">Category</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {clips.map((c) => {
                    const eff = effectiveCategory(c);
                    const changed = eff !== c.suggested;
                    return (
                      <TableRow key={c.clean}>
                        <TableCell>
                          <div className="font-medium text-sm">{c.name}</div>
                          <div className="text-xs text-muted-foreground">{c.clean}</div>
                        </TableCell>
                        <TableCell>
                          {c.loop ? <Badge variant="outline">loop</Badge> : <span className="text-muted-foreground text-xs">once</span>}
                        </TableCell>
                        <TableCell>
                          <select
                            value={eff}
                            onChange={(e) =>
                              setOverrides((o) => ({ ...o, [c.clean]: e.target.value as Category }))
                            }
                            className={`w-full rounded-md border bg-background px-2 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-ring ${
                              changed ? "border-primary" : "border-input"
                            }`}
                          >
                            {CATEGORIES.map((cat) => (
                              <option key={cat} value={cat}>{cat}</option>
                            ))}
                          </select>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Import */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">3. Run pipeline</CardTitle>
          <CardDescription>
            Dedupe → categorize → bake (Mixamo → Bip001) → regenerate registry.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Button onClick={startImport} disabled={importing || clips.length === 0}>
            {importing ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />}
            {importing ? "Running…" : "Start import"}
          </Button>

          {job && (
            <div className="space-y-2">
              {job.error && job.steps.length === 0 && (
                <p className="text-sm text-destructive">{job.error}</p>
              )}
              {job.steps.map((s) => (
                <div key={s.name} className="flex items-center gap-2 text-sm">
                  {s.status === "done" && <CheckCircle2 className="size-4 text-green-500" />}
                  {s.status === "running" && <Loader2 className="size-4 animate-spin text-primary" />}
                  {s.status === "error" && <XCircle className="size-4 text-destructive" />}
                  {s.status === "pending" && <div className="size-4 rounded-full border" />}
                  <span className="font-mono">{s.name}</span>
                  {s.detail && <span className="text-muted-foreground">— {s.detail}</span>}
                </div>
              ))}
              {importing && (
                <div className="h-1 w-full overflow-hidden rounded bg-muted">
                  <div className="h-full w-1/3 animate-pulse bg-primary" />
                </div>
              )}
              {job.result && (
                <div className="rounded-md bg-muted p-3 text-sm space-y-1 mt-2">
                  <div className="font-medium">Import complete</div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-muted-foreground">
                    <span>Copied: {job.result.copied}</span>
                    <span>Baked: {job.result.baked}</span>
                    <span>Skipped: {job.result.skipped}</span>
                    <span>Failed: {job.result.failed}</span>
                    <span>Registry: {job.result.entries}</span>
                  </div>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Verify */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">4. Validate</CardTitle>
          <CardDescription>Run the mesh-catalog validator and the animation sanity check.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Button variant="outline" onClick={runVerify} disabled={verifying}>
            {verifying ? <Loader2 className="size-4 animate-spin" /> : <FileCheck2 className="size-4" />}
            {verifying ? "Validating…" : "Run validators"}
          </Button>
          {verify && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">Overall:</span>
                {verify.ok ? (
                  <Badge className="bg-green-600">All passed</Badge>
                ) : (
                  <Badge variant="destructive">Failed</Badge>
                )}
              </div>
              {verify.checks.map((c) => (
                <div key={c.name}>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-sm font-medium">{c.name}</span>
                    {c.ok ? (
                      <Badge className="bg-green-600">Passed</Badge>
                    ) : (
                      <Badge variant="destructive">Failed</Badge>
                    )}
                  </div>
                  <pre className="text-xs bg-muted rounded-md p-3 overflow-auto max-h-64 whitespace-pre-wrap">
                    {c.output}
                  </pre>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
