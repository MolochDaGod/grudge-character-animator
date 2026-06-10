import { useEffect, useMemo, useState } from "react";
import { ANIM_LIBRARY } from "@workspace/game-content";
import { ANIM_PACK_CLIPS, resolveAssetUrl, SPRINT_CLIP } from "@workspace/character-kit";
import {
  useListAnimations,
  useUpsertAnimation,
  useDeleteAnimation,
  getListAnimationsQueryKey,
  type AnimationClip,
  type AnimationInput,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  AlertTriangle,
  Circle,
  Gamepad2,
  BookOpen,
  Plus,
  Pencil,
  Trash2,
  Undo2,
  Server,
  Loader2,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";

interface BakedEntry {
  rel: string;
  category: string;
  name: string;
  duration: number;
  tracks: number;
}
interface AnimManifest {
  generatedAt: string;
  count: number;
  clips: BakedEntry[];
}

// Clips the GAME actually loads in /world (locomotion packs + dedicated sprint).
const GAME_WIRED: Set<string> = new Set<string>([
  ...Object.values(ANIM_PACK_CLIPS).flatMap((p) => [p.idle, p.walk, p.run, p.attack]),
  SPRINT_CLIP,
]);
// Baked clips referenced by the codex / in-world preview panel (ANIM_LIBRARY.baked).
const LIB_BAKED: Set<string> = new Set(
  ANIM_LIBRARY.filter((a) => a.baked).map((a) => a.baked as string),
);

const CATEGORIES: string[] = [
  "locomotion",
  "traversal",
  "swimming",
  "survival",
  "combat",
  "combat_sword",
  "combat_shield",
  "combat_unarmed",
  "combat_throw",
  "idle_variant",
  "interaction",
  "social",
  "enemy",
];

function matches(c: AnimationClip, q: string): boolean {
  if (!q) return true;
  const s = q.toLowerCase();
  return (
    c.key.toLowerCase().includes(s) ||
    c.clip.toLowerCase().includes(s) ||
    (c.label?.toLowerCase().includes(s) ?? false) ||
    (c.baked?.toLowerCase().includes(s) ?? false)
  );
}

interface FormState {
  key: string;
  clip: string;
  label: string;
  category: string;
  loop: boolean;
  duration: string;
  baked: string;
}

const EMPTY_FORM: FormState = {
  key: "",
  clip: "",
  label: "",
  category: "locomotion",
  loop: true,
  duration: "",
  baked: "",
};

function clipToForm(c: AnimationClip): FormState {
  return {
    key: c.key,
    clip: c.clip,
    label: c.label ?? "",
    category: c.category,
    loop: c.loop,
    duration: c.duration != null ? String(c.duration) : "",
    baked: c.baked ?? "",
  };
}

function formToInput(f: FormState): AnimationInput {
  const dur = f.duration.trim() === "" ? null : Number(f.duration);
  return {
    clip: f.clip.trim(),
    category: f.category.trim(),
    loop: f.loop,
    duration: dur != null && Number.isFinite(dur) ? dur : null,
    label: f.label.trim() === "" ? null : f.label.trim(),
    baked: f.baked.trim() === "" ? null : f.baked.trim(),
  };
}

const ENDPOINTS: Array<{ method: string; path: string; desc: string }> = [
  { method: "GET", path: "/api/animations", desc: "Merged catalog (baseline + overrides + additions)." },
  { method: "PUT", path: "/api/animations/:animKey", desc: "Create or edit an override / addition." },
  { method: "DELETE", path: "/api/animations/:animKey", desc: "Delete an addition or revert an edit to baseline." },
];

export default function Animations() {
  const [search, setSearch] = useState("");
  const [manifest, setManifest] = useState<AnimManifest | null>(null);
  const [manifestError, setManifestError] = useState<string | null>(null);
  const [dialogMode, setDialogMode] = useState<"add" | "edit" | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);

  const qc = useQueryClient();
  const { data: catalog = [], isLoading, isError, error } = useListAnimations();

  const invalidate = () =>
    qc.invalidateQueries({ queryKey: getListAnimationsQueryKey() });

  const upsert = useUpsertAnimation({
    mutation: {
      onSuccess: (clip) => {
        void invalidate();
        toast({ title: `Saved "${clip.key}"`, description: `Source: ${clip.source}.` });
        setDialogMode(null);
      },
      onError: (e) =>
        toast({ title: "Save failed", description: String(e), variant: "destructive" }),
    },
  });
  const del = useDeleteAnimation({
    mutation: {
      onSuccess: () => {
        void invalidate();
        toast({ title: "Removed" });
      },
      onError: (e) =>
        toast({ title: "Delete failed", description: String(e), variant: "destructive" }),
    },
  });

  useEffect(() => {
    const controller = new AbortController();
    fetch(resolveAssetUrl("/anims/baked/anim-manifest.json"), { signal: controller.signal })
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json() as Promise<AnimManifest>;
      })
      .then(setManifest)
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setManifestError(err instanceof Error ? err.message : String(err));
      });
    return () => controller.abort();
  }, []);

  const bakedOnDisk = useMemo(
    () => new Set((manifest?.clips ?? []).map((c) => c.rel)),
    [manifest],
  );

  const bakedByCategory = useMemo(() => {
    const map = new Map<string, BakedEntry[]>();
    for (const c of manifest?.clips ?? []) {
      if (search && !c.rel.toLowerCase().includes(search.toLowerCase())) continue;
      const arr = map.get(c.category) ?? [];
      arr.push(c);
      map.set(c.category, arr);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [manifest, search]);

  // Group the merged catalog by category, known categories first.
  const catalogByCategory = useMemo(() => {
    const map = new Map<string, AnimationClip[]>();
    for (const c of catalog) {
      if (!matches(c, search)) continue;
      const arr = map.get(c.category) ?? [];
      arr.push(c);
      map.set(c.category, arr);
    }
    const ordered: Array<[string, AnimationClip[]]> = [];
    for (const cat of CATEGORIES) {
      const arr = map.get(cat);
      if (arr && arr.length) ordered.push([cat, arr]);
      map.delete(cat);
    }
    for (const [cat, arr] of [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
      ordered.push([cat, arr]);
    }
    return ordered;
  }, [catalog, search]);

  const totalBaked = manifest?.clips.length ?? 0;
  const wiredCount = manifest ? manifest.clips.filter((c) => GAME_WIRED.has(c.rel)).length : 0;
  const overrideCount = catalog.filter((c) => c.source === "override").length;
  const additionCount = catalog.filter((c) => c.source === "addition").length;

  const openAdd = () => {
    setForm(EMPTY_FORM);
    setDialogMode("add");
  };
  const openEdit = (c: AnimationClip) => {
    setForm(clipToForm(c));
    setDialogMode("edit");
  };
  const submitForm = () => {
    const key = form.key.trim();
    if (!key || !form.clip.trim()) {
      toast({ title: "Key and source clip are required.", variant: "destructive" });
      return;
    }
    upsert.mutate({ animKey: key, data: formToInput(form) });
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-serif font-bold text-foreground">Animation Library</h1>
          <p className="text-muted-foreground mt-2">
            {catalog.length} catalog clips · {overrideCount} edited · {additionCount} added ·{" "}
            {totalBaked} baked on disk · {wiredCount} wired into the 3D world.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Input
            placeholder="Search keys, clips, or baked paths..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="bg-card w-64"
          />
          <Button onClick={openAdd} className="gap-1.5">
            <Plus className="h-4 w-4" /> Add Clip
          </Button>
        </div>
      </header>

      <Tabs defaultValue="library" className="space-y-6">
        <TabsList>
          <TabsTrigger value="library" className="gap-1.5">
            <BookOpen className="h-4 w-4" /> Library
          </TabsTrigger>
          <TabsTrigger value="api" className="gap-1.5">
            <Server className="h-4 w-4" /> API
          </TabsTrigger>
        </TabsList>

        {/* ── LIBRARY TAB ──────────────────────────────────────────────────── */}
        <TabsContent value="library" className="space-y-8">
          {/* Legend */}
          <div className="flex flex-wrap gap-4 rounded-md border border-border bg-card px-4 py-3 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <Gamepad2 className="h-4 w-4 text-emerald-400" /> Wired into /world
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-sky-400" /> Baked asset on disk
            </span>
            <span className="flex items-center gap-1.5">
              <Circle className="h-4 w-4 text-muted-foreground" /> Catalog only (no asset yet)
            </span>
            <span className="flex items-center gap-1.5">
              <AlertTriangle className="h-4 w-4 text-red-400" /> Drift — declared baked file missing
            </span>
          </div>

          {isError && (
            <div className="flex items-start gap-2 rounded-md border border-red-500/40 bg-red-950/40 px-4 py-3 text-sm text-red-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>Could not load the animation catalog from the API ({String(error)}).</span>
            </div>
          )}
          {manifestError && (
            <div className="flex items-start gap-2 rounded-md border border-amber-500/40 bg-amber-950/40 px-4 py-3 text-sm text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Could not load the baked-clip manifest ({manifestError}). The catalog still renders,
                but "on disk" status is unavailable. In dev, the character-viewer artifact must be
                running to serve <code>/anims/baked/anim-manifest.json</code>; regenerate it with{" "}
                <code>pnpm --filter @workspace/scripts run extract-anim-manifest</code>.
              </span>
            </div>
          )}

          {isLoading && (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading catalog…
            </p>
          )}

          {/* Catalog (merged baseline + overrides) */}
          <section className="space-y-8">
            {catalogByCategory.map(([cat, clips]) => (
              <div key={cat} className="space-y-3" data-testid={`anim-cat-${cat}`}>
                <h3 className="text-lg font-serif font-bold capitalize text-primary border-b border-border pb-2">
                  {cat.replace(/_/g, " ")}
                </h3>
                <div className="rounded-md border border-border bg-card">
                  <Table>
                    <TableHeader>
                      <TableRow className="border-border hover:bg-transparent">
                        <TableHead className="w-[170px]">Key</TableHead>
                        <TableHead>Source Clip</TableHead>
                        <TableHead>Label</TableHead>
                        <TableHead className="w-[80px]">Type</TableHead>
                        <TableHead className="w-[70px] text-right">Dur</TableHead>
                        <TableHead className="w-[130px]">Status</TableHead>
                        <TableHead className="w-[100px]">Source</TableHead>
                        <TableHead className="w-[110px] text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {clips.map((clip) => {
                        const hasBaked = !!clip.baked;
                        const onDisk = hasBaked && bakedOnDisk.has(clip.baked as string);
                        const wired = hasBaked && GAME_WIRED.has(clip.baked as string);
                        const missing = hasBaked && manifest != null && !onDisk;
                        return (
                          <TableRow
                            key={clip.key}
                            className="border-border hover:bg-accent/50 transition-colors"
                          >
                            <TableCell className="font-mono font-medium">{clip.key}</TableCell>
                            <TableCell>
                              <code className="text-xs bg-black/30 px-1.5 py-0.5 rounded text-primary/80">
                                {clip.clip}
                              </code>
                            </TableCell>
                            <TableCell>{clip.label || "-"}</TableCell>
                            <TableCell>
                              {clip.loop ? (
                                <Badge
                                  variant="outline"
                                  className="bg-blue-900/20 text-blue-400 border-blue-900/50"
                                >
                                  Loop
                                </Badge>
                              ) : (
                                <Badge
                                  variant="outline"
                                  className="bg-orange-900/20 text-orange-400 border-orange-900/50"
                                >
                                  1-Shot
                                </Badge>
                              )}
                            </TableCell>
                            <TableCell className="text-right text-muted-foreground">
                              {clip.duration ? `${clip.duration}s` : "-"}
                            </TableCell>
                            <TableCell>
                              {missing ? (
                                <span className="flex items-center gap-1.5 text-xs text-red-400">
                                  <AlertTriangle className="h-3.5 w-3.5" /> Missing file
                                </span>
                              ) : wired ? (
                                <span className="flex items-center gap-1.5 text-xs text-emerald-400">
                                  <Gamepad2 className="h-3.5 w-3.5" /> In game
                                </span>
                              ) : hasBaked ? (
                                <span className="flex items-center gap-1.5 text-xs text-sky-400">
                                  <CheckCircle2 className="h-3.5 w-3.5" /> Baked
                                </span>
                              ) : (
                                <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                  <Circle className="h-3.5 w-3.5" /> No asset
                                </span>
                              )}
                            </TableCell>
                            <TableCell>
                              {clip.source === "addition" ? (
                                <Badge className="bg-violet-900/30 text-violet-300 border-violet-700/50">
                                  Added
                                </Badge>
                              ) : clip.source === "override" ? (
                                <Badge className="bg-amber-900/30 text-amber-300 border-amber-700/50">
                                  Edited
                                </Badge>
                              ) : (
                                <Badge
                                  variant="outline"
                                  className="text-muted-foreground border-border"
                                >
                                  Baseline
                                </Badge>
                              )}
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="flex justify-end gap-1">
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="h-7 w-7"
                                  onClick={() => openEdit(clip)}
                                  title="Edit"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </Button>
                                {clip.source === "addition" ? (
                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    className="h-7 w-7 text-red-400 hover:text-red-300"
                                    onClick={() => del.mutate({ animKey: clip.key })}
                                    title="Delete addition"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </Button>
                                ) : clip.source === "override" ? (
                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    className="h-7 w-7 text-amber-400 hover:text-amber-300"
                                    onClick={() => del.mutate({ animKey: clip.key })}
                                    title="Revert to baseline"
                                  >
                                    <Undo2 className="h-3.5 w-3.5" />
                                  </Button>
                                ) : null}
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              </div>
            ))}
          </section>

          {/* Baked clips on disk (manifest diagnostic) */}
          <section className="space-y-6">
            <h2 className="flex items-center gap-2 text-2xl font-serif font-bold text-foreground">
              <CheckCircle2 className="h-5 w-5 text-sky-400" /> Baked Clips on Disk
              {manifest && (
                <span className="text-sm font-sans font-normal text-muted-foreground">
                  ({totalBaked} total)
                </span>
              )}
            </h2>
            {!manifest && !manifestError && (
              <p className="text-sm text-muted-foreground">Loading baked-clip manifest…</p>
            )}
            {bakedByCategory.map(([cat, clips]) => (
              <div key={cat} className="space-y-3">
                <h3 className="font-mono text-sm font-bold text-muted-foreground border-b border-border pb-2">
                  {cat}
                </h3>
                <div className="rounded-md border border-border bg-card">
                  <Table>
                    <TableHeader>
                      <TableRow className="border-border hover:bg-transparent">
                        <TableHead>Clip</TableHead>
                        <TableHead className="w-[90px] text-right">Dur</TableHead>
                        <TableHead className="w-[90px] text-right">Tracks</TableHead>
                        <TableHead className="w-[140px]">Usage</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {clips.map((c) => {
                        const inGame = GAME_WIRED.has(c.rel);
                        const inCodex = LIB_BAKED.has(c.rel);
                        return (
                          <TableRow
                            key={c.rel}
                            className="border-border hover:bg-accent/50 transition-colors"
                          >
                            <TableCell className="font-mono text-xs">{c.name}</TableCell>
                            <TableCell className="text-right text-muted-foreground">
                              {c.duration ? `${c.duration}s` : "-"}
                            </TableCell>
                            <TableCell className="text-right text-muted-foreground">
                              {c.tracks}
                            </TableCell>
                            <TableCell>
                              {inGame ? (
                                <span className="flex items-center gap-1.5 text-xs text-emerald-400">
                                  <Gamepad2 className="h-3.5 w-3.5" /> In game
                                </span>
                              ) : inCodex ? (
                                <span className="flex items-center gap-1.5 text-xs text-sky-400">
                                  <CheckCircle2 className="h-3.5 w-3.5" /> Preview
                                </span>
                              ) : (
                                <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                  <Circle className="h-3.5 w-3.5" /> Lab only
                                </span>
                              )}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              </div>
            ))}
          </section>
        </TabsContent>

        {/* ── API TAB ──────────────────────────────────────────────────────── */}
        <TabsContent value="api" className="space-y-6">
          <div className="rounded-md border border-border bg-card p-5 space-y-2">
            <h2 className="flex items-center gap-2 text-xl font-serif font-bold text-foreground">
              <Server className="h-5 w-5 text-primary" /> Live Animation API
            </h2>
            <p className="text-sm text-muted-foreground">
              The catalog above is served by the Express + Drizzle backend. game-content's{" "}
              <code>ANIM_LIBRARY</code> is the read-only baseline; edits and additions are stored in
              Postgres and layered on top by <code>animKey</code>. Deleting an addition removes it;
              deleting an edit reverts that clip to baseline.
            </p>
            <div className="flex flex-wrap gap-3 pt-2 text-sm">
              <span className="rounded bg-black/30 px-2.5 py-1">
                Baseline: <strong>{ANIM_LIBRARY.length}</strong>
              </span>
              <span className="rounded bg-black/30 px-2.5 py-1">
                Edited: <strong className="text-amber-300">{overrideCount}</strong>
              </span>
              <span className="rounded bg-black/30 px-2.5 py-1">
                Added: <strong className="text-violet-300">{additionCount}</strong>
              </span>
              <span className="rounded bg-black/30 px-2.5 py-1">
                Merged total: <strong>{catalog.length}</strong>
              </span>
            </div>
          </div>

          <div className="rounded-md border border-border bg-card">
            <Table>
              <TableHeader>
                <TableRow className="border-border hover:bg-transparent">
                  <TableHead className="w-[90px]">Method</TableHead>
                  <TableHead className="w-[280px]">Path</TableHead>
                  <TableHead>Description</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {ENDPOINTS.map((e) => (
                  <TableRow key={`${e.method} ${e.path}`} className="border-border">
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={
                          e.method === "GET"
                            ? "border-sky-700/50 text-sky-300"
                            : e.method === "PUT"
                              ? "border-amber-700/50 text-amber-300"
                              : "border-red-700/50 text-red-300"
                        }
                      >
                        {e.method}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-xs">{e.path}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{e.desc}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <div className="space-y-2">
            <h3 className="text-sm font-bold text-muted-foreground">
              Live response · GET /api/animations
            </h3>
            <pre className="max-h-96 overflow-auto rounded-md border border-border bg-black/40 p-4 text-xs text-emerald-200/90">
              {JSON.stringify(catalog, null, 2)}
            </pre>
          </div>
        </TabsContent>
      </Tabs>

      {/* ── Edit / Add dialog ──────────────────────────────────────────────── */}
      <Dialog open={dialogMode !== null} onOpenChange={(o) => !o && setDialogMode(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{dialogMode === "add" ? "Add Animation Clip" : "Edit Clip"}</DialogTitle>
            <DialogDescription>
              {dialogMode === "add"
                ? "Create a brand-new catalog entry stored in the backend."
                : "Edit this clip. Baseline edits can be reverted; additions can be deleted."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="anim-key">Key</Label>
              <Input
                id="anim-key"
                value={form.key}
                disabled={dialogMode === "edit"}
                placeholder="e.g. spin_attack"
                onChange={(e) => setForm((f) => ({ ...f, key: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="anim-clip">Source Clip</Label>
              <Input
                id="anim-clip"
                value={form.clip}
                placeholder="UPPER_SNAKE_CASE"
                onChange={(e) => setForm((f) => ({ ...f, clip: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="anim-label">Label</Label>
              <Input
                id="anim-label"
                value={form.label}
                onChange={(e) => setForm((f) => ({ ...f, label: e.target.value }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Category</Label>
                <Select
                  value={form.category}
                  onValueChange={(v) => setForm((f) => ({ ...f, category: v }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c.replace(/_/g, " ")}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="anim-dur">Duration (s)</Label>
                <Input
                  id="anim-dur"
                  type="number"
                  step="0.1"
                  value={form.duration}
                  placeholder="loop = blank"
                  onChange={(e) => setForm((f) => ({ ...f, duration: e.target.value }))}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="anim-baked">Baked path</Label>
              <Input
                id="anim-baked"
                value={form.baked}
                placeholder="e.g. locomotion/idle (no .json)"
                onChange={(e) => setForm((f) => ({ ...f, baked: e.target.value }))}
              />
            </div>
            <div className="flex items-center justify-between rounded-md border border-border px-3 py-2">
              <Label htmlFor="anim-loop" className="cursor-pointer">
                Looping clip
              </Label>
              <Switch
                id="anim-loop"
                checked={form.loop}
                onCheckedChange={(v) => setForm((f) => ({ ...f, loop: v }))}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogMode(null)}>
              Cancel
            </Button>
            <Button onClick={submitForm} disabled={upsert.isPending} className="gap-1.5">
              {upsert.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
