import { useCallback, useEffect, useMemo, useState } from "react";
import { CLASSES, type ClassId } from "@workspace/game-content";
import { RACE_ASSETS, resolveAssetUrl, type RaceId } from "@workspace/character-kit";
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
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Circle,
  Gamepad2,
  Layers,
  Loader2,
  Pencil,
  Play,
  Plus,
  Search,
  Server,
  Trash2,
  Undo2,
  WifiOff,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "@/hooks/use-toast";
import { classEmblem } from "@/lib/emblems";
import { AnimViewerCanvas } from "@/components/animations/AnimViewerCanvas";
import {
  ANIM_CATEGORIES,
  baselineCatalog,
  catalogBakedPaths,
  gameWiredBakedPaths,
  groupCatalogByCategory,
  loadLocalOverrides,
  mergeCatalog,
  presetForClass,
  removeLocalOverride,
  saveLocalOverride,
  viewerEntriesForClass,
  type AnimManifest,
} from "@/lib/animationsCatalog";

const RACE_IDS = Object.keys(RACE_ASSETS) as RaceId[];
const CLASS_IDS = CLASSES.map((c) => c.id);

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

function formToInput(f: FormState, isAddition: boolean): AnimationInput {
  const dur = f.duration.trim() === "" ? null : Number(f.duration);
  return {
    clip: f.clip.trim(),
    category: f.category.trim(),
    loop: f.loop,
    duration: dur != null && Number.isFinite(dur) ? dur : null,
    label: f.label.trim() === "" ? null : f.label.trim(),
    baked: f.baked.trim() === "" ? null : f.baked.trim(),
    isAddition,
  };
}

function StatusBadge({
  clip,
  bakedOnDisk,
  wired,
}: {
  clip: AnimationClip;
  bakedOnDisk: Set<string>;
  wired: Set<string>;
}) {
  const hasBaked = !!clip.baked;
  const onDisk = hasBaked && bakedOnDisk.has(clip.baked as string);
  const inGame = hasBaked && wired.has(clip.baked as string);
  const missing = hasBaked && bakedOnDisk.size > 0 && !onDisk;

  if (missing) {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-red-400">
        <AlertTriangle className="h-3.5 w-3.5" /> Missing
      </span>
    );
  }
  if (inGame) {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-emerald-400">
        <Gamepad2 className="h-3.5 w-3.5" /> In world
      </span>
    );
  }
  if (hasBaked && onDisk) {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-sky-400">
        <CheckCircle2 className="h-3.5 w-3.5" /> Baked
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
      <Circle className="h-3.5 w-3.5" /> Catalog
    </span>
  );
}

export default function Animations() {
  const [search, setSearch] = useState("");
  const [manifest, setManifest] = useState<AnimManifest | null>(null);
  const [manifestError, setManifestError] = useState<string | null>(null);
  const [activeClass, setActiveClass] = useState<ClassId>("warrior");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [raceId, setRaceId] = useState<RaceId>("barbarians");
  const [dialogMode, setDialogMode] = useState<"add" | "edit" | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [localRev, setLocalRev] = useState(0);

  const qc = useQueryClient();
  const apiQ = useListAnimations({
    query: { queryKey: getListAnimationsQueryKey(), retry: 0, staleTime: 60_000 },
  });
  const apiOnline = !apiQ.isError && !!apiQ.data;

  const localOverrides = useMemo(() => loadLocalOverrides(), [localRev, apiQ.dataUpdatedAt]);

  const catalog = useMemo(
    () => mergeCatalog(baselineCatalog(), apiQ.data, localOverrides),
    [apiQ.data, localOverrides],
  );

  const catalogByKey = useMemo(
    () => new Map(catalog.map((c) => [c.key, c])),
    [catalog],
  );

  const invalidate = () => {
    if (apiOnline) void qc.invalidateQueries({ queryKey: getListAnimationsQueryKey() });
    else setLocalRev((v) => v + 1);
  };

  const upsert = useUpsertAnimation({
    mutation: {
      onSuccess: (clip) => {
        invalidate();
        toast({ title: `Saved "${clip.key}"`, description: `Source: ${clip.source}.` });
        setDialogMode(null);
      },
      onError: (e) => toast({ title: "API save failed", description: String(e), variant: "destructive" }),
    },
  });
  const del = useDeleteAnimation({
    mutation: {
      onSuccess: () => {
        invalidate();
        toast({ title: "Removed" });
      },
      onError: (e) => toast({ title: "API delete failed", description: String(e), variant: "destructive" }),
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
  const wired = useMemo(() => gameWiredBakedPaths(), []);
  const libBaked = useMemo(() => catalogBakedPaths(), []);

  const classEntries = useMemo(() => viewerEntriesForClass(activeClass), [activeClass]);
  const groupedClassEntries = useMemo(() => {
    const groups: Array<{ label: string; items: typeof classEntries }> = [];
    for (const g of ["Locomotion", "Combat", "Class skill"] as const) {
      const items = classEntries.filter((e) => e.group === g);
      if (items.length) groups.push({ label: g, items });
    }
    return groups;
  }, [classEntries]);

  useEffect(() => {
    const first = classEntries.find((e) => e.playable) ?? classEntries[0];
    if (first) setSelectedKey(first.key);
  }, [activeClass, classEntries]);

  const selectedEntry = classEntries.find((e) => e.key === selectedKey);
  const selectedClip = selectedKey ? catalogByKey.get(selectedKey) : undefined;
  const presetId = presetForClass(activeClass, raceId);

  const catalogGroups = useMemo(
    () => groupCatalogByCategory(catalog, search),
    [catalog, search],
  );

  const overrideCount = catalog.filter((c) => c.source === "override").length;
  const additionCount = catalog.filter((c) => c.source === "addition").length;
  const playableCount = catalog.filter((c) => c.baked).length;

  const openAdd = () => {
    setForm(EMPTY_FORM);
    setDialogMode("add");
  };
  const openEdit = (c: AnimationClip) => {
    setForm(clipToForm(c));
    setDialogMode("edit");
  };

  const saveClip = useCallback(() => {
    const key = form.key.trim();
    if (!key || !form.clip.trim()) {
      toast({ title: "Key and source clip are required.", variant: "destructive" });
      return;
    }
    const input = formToInput(form, dialogMode === "add");
    if (apiOnline) {
      upsert.mutate({ animKey: key, data: input });
    } else {
      saveLocalOverride(key, input, dialogMode === "add");
      setLocalRev((v) => v + 1);
      toast({
        title: `Saved "${key}" locally`,
        description: "Connect the API backend to persist edits to Postgres.",
      });
      setDialogMode(null);
    }
  }, [apiOnline, dialogMode, form, upsert]);

  const deleteClip = useCallback(
    (clip: AnimationClip) => {
      if (apiOnline) {
        del.mutate({ animKey: clip.key });
      } else if (clip.source !== "baseline") {
        removeLocalOverride(clip.key);
        setLocalRev((v) => v + 1);
        toast({ title: `Removed "${clip.key}"` });
      }
    },
    [apiOnline, del],
  );

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-serif font-bold text-foreground">Animation Studio</h1>
          <p className="text-muted-foreground mt-2 max-w-2xl">
            Preview class animations on a live 3D rig, browse the full baked catalog, and edit
            clip metadata. Baseline from game-content; overrides from API or local storage.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <Badge variant="outline" className="font-mono">
            {catalog.length} clips
          </Badge>
          <Badge variant="outline" className="font-mono text-sky-400 border-sky-800">
            {playableCount} baked
          </Badge>
          {manifest && (
            <Badge variant="outline" className="font-mono">
              {manifest.count} on disk
            </Badge>
          )}
          {apiOnline ? (
            <Badge variant="outline" className="text-emerald-400 border-emerald-800 gap-1">
              <Server className="h-3 w-3" /> API live
            </Badge>
          ) : (
            <Badge variant="outline" className="text-amber-400 border-amber-800 gap-1">
              <WifiOff className="h-3 w-3" /> Offline mode
            </Badge>
          )}
        </div>
      </header>

      <Tabs defaultValue="viewer" className="space-y-4">
        <TabsList className="h-auto flex-wrap">
          <TabsTrigger value="viewer" className="gap-1.5">
            <Play className="h-4 w-4" /> Viewer
          </TabsTrigger>
          <TabsTrigger value="all" className="gap-1.5">
            <Layers className="h-4 w-4" /> All
          </TabsTrigger>
          <TabsTrigger value="edit" className="gap-1.5">
            <Pencil className="h-4 w-4" /> Edit
          </TabsTrigger>
        </TabsList>

        {/* ── VIEWER ─────────────────────────────────────────────────────── */}
        <TabsContent value="viewer" className="space-y-4">
          <div className="grid grid-cols-1 xl:grid-cols-[320px_1fr] gap-4 min-h-[520px]">
            <div className="flex flex-col gap-4 rounded-xl border border-border/60 bg-card/50 p-4">
              <div>
                <div className="text-xs text-muted-foreground uppercase tracking-wide mb-2">
                  Class
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {CLASS_IDS.map((id) => {
                    const cls = CLASSES.find((c) => c.id === id)!;
                    const active = id === activeClass;
                    return (
                      <button
                        key={id}
                        onClick={() => setActiveClass(id)}
                        className={`flex items-center gap-2 p-2.5 rounded-lg border text-left transition-colors ${
                          active
                            ? "border-primary bg-primary/10"
                            : "border-border/50 hover:bg-accent/40"
                        }`}
                        style={active ? { borderColor: cls.color } : undefined}
                      >
                        <img
                          src={classEmblem(id)}
                          alt=""
                          width={32}
                          height={32}
                          className="rounded-full shrink-0"
                          onError={(e) => {
                            e.currentTarget.style.display = "none";
                          }}
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-medium truncate">{cls.name}</div>
                          <div className="text-[10px] text-muted-foreground truncate">{cls.role}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <Label className="text-xs text-muted-foreground">Preview race</Label>
                <Select value={raceId} onValueChange={(v) => setRaceId(v as RaceId)}>
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {RACE_IDS.map((r) => (
                      <SelectItem key={r} value={r}>
                        {r.replace(/-/g, " ")}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto space-y-4 pr-1">
                {groupedClassEntries.map((group) => (
                  <div key={group.label}>
                    <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1.5">
                      {group.label}
                    </div>
                    <div className="space-y-1">
                      {group.items.map((entry) => {
                        const active = entry.key === selectedKey;
                        const clip = catalogByKey.get(entry.key);
                        return (
                          <button
                            key={`${entry.skillId ?? entry.key}`}
                            onClick={() => setSelectedKey(entry.key)}
                            className={`w-full text-left px-3 py-2 rounded-md border transition-colors ${
                              active
                                ? "border-primary/60 bg-primary/5"
                                : "border-transparent hover:bg-accent/40"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-medium truncate">{entry.label}</span>
                              {!entry.playable && (
                                <Badge variant="outline" className="text-[9px] shrink-0">
                                  no clip
                                </Badge>
                              )}
                            </div>
                            <div className="text-[10px] font-mono text-muted-foreground truncate">
                              {entry.key}
                              {clip?.baked ? ` · ${clip.baked}` : ""}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <AnimViewerCanvas
              raceId={raceId}
              presetId={presetId}
              animKey={selectedEntry?.playable ? selectedKey : null}
              animLabel={selectedEntry?.label}
            />
          </div>

          {selectedClip && (
            <div className="rounded-lg border border-border/50 bg-muted/20 px-4 py-3 text-sm flex flex-wrap gap-4">
              <span>
                <span className="text-muted-foreground">Key </span>
                <code className="font-mono text-xs">{selectedClip.key}</code>
              </span>
              <span>
                <span className="text-muted-foreground">Clip </span>
                <code className="font-mono text-xs">{selectedClip.clip}</code>
              </span>
              <span>
                <span className="text-muted-foreground">Category </span>
                {selectedClip.category.replace(/_/g, " ")}
              </span>
              <StatusBadge clip={selectedClip} bakedOnDisk={bakedOnDisk} wired={wired} />
            </div>
          )}
        </TabsContent>

        {/* ── ALL ────────────────────────────────────────────────────────── */}
        <TabsContent value="all" className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px] max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search keys, clips, baked paths…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 bg-card"
              />
            </div>
            <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
              <span className="flex items-center gap-1">
                <Gamepad2 className="h-3.5 w-3.5 text-emerald-400" /> In world
              </span>
              <span className="flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5 text-sky-400" /> Baked
              </span>
              <span className="flex items-center gap-1">
                <Circle className="h-3.5 w-3.5" /> Catalog only
              </span>
            </div>
          </div>

          {manifestError && (
            <div className="flex items-start gap-2 rounded-md border border-amber-500/40 bg-amber-950/30 px-4 py-3 text-sm text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              Manifest unavailable ({manifestError}) — on-disk status hidden.
            </div>
          )}

          <div className="space-y-6">
            {catalogGroups.map(([cat, clips]) => (
              <section key={cat} className="space-y-2">
                <h3 className="text-lg font-serif font-medium capitalize text-primary border-b border-border pb-1">
                  {cat.replace(/_/g, " ")}
                  <Badge variant="secondary" className="ml-2 text-[10px]">
                    {clips.length}
                  </Badge>
                </h3>
                <div className="rounded-md border border-border overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="w-[140px]">Key</TableHead>
                        <TableHead>Label</TableHead>
                        <TableHead>Baked path</TableHead>
                        <TableHead className="w-[70px]">Loop</TableHead>
                        <TableHead className="w-[100px]">Status</TableHead>
                        <TableHead className="w-[80px]">Source</TableHead>
                        <TableHead className="w-[60px]" />
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {clips.map((clip) => (
                        <TableRow
                          key={clip.key}
                          className="cursor-pointer hover:bg-accent/40"
                          onClick={() => {
                            setSelectedKey(clip.key);
                            const cls = CLASS_IDS.find((id) =>
                              viewerEntriesForClass(id).some((e) => e.key === clip.key),
                            );
                            if (cls) setActiveClass(cls);
                          }}
                        >
                          <TableCell className="font-mono text-xs">{clip.key}</TableCell>
                          <TableCell className="text-sm">{clip.label ?? "—"}</TableCell>
                          <TableCell className="font-mono text-[10px] text-muted-foreground max-w-[200px] truncate">
                            {clip.baked ?? "—"}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className="text-[10px]">
                              {clip.loop ? "loop" : "1-shot"}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <StatusBadge clip={clip} bakedOnDisk={bakedOnDisk} wired={wired} />
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant="outline"
                              className={`text-[10px] ${
                                clip.source === "override"
                                  ? "text-amber-300"
                                  : clip.source === "addition"
                                    ? "text-violet-300"
                                    : ""
                              }`}
                            >
                              {clip.source}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedKey(clip.key);
                              }}
                            >
                              <Play className="h-3.5 w-3.5" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </section>
            ))}
          </div>

          {manifest && libBaked.size > 0 && (
            <section className="pt-4 border-t border-border">
              <h3 className="text-sm font-serif font-medium flex items-center gap-2 mb-3">
                <BookOpen className="h-4 w-4" />
                Baked manifest · {manifest.generatedAt?.slice(0, 10)}
              </h3>
              <p className="text-xs text-muted-foreground">
                {manifest.count} JSON clips indexed. {wired.size} wired into /world locomotion packs.
              </p>
            </section>
          )}
        </TabsContent>

        {/* ── EDIT ───────────────────────────────────────────────────────── */}
        <TabsContent value="edit" className="space-y-4">
          {!apiOnline && (
            <div className="flex items-start gap-2 rounded-md border border-amber-500/40 bg-amber-950/30 px-4 py-3 text-sm">
              <WifiOff className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <div>
                <p className="text-amber-100">
                  Animation API is offline on this host (no <code>/api/animations</code>).
                </p>
                <p className="text-amber-200/80 text-xs mt-1">
                  Edits save to browser local storage and merge with the baseline catalog. Deploy
                  the Express API for Postgres-backed overrides.
                </p>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm text-muted-foreground">
              {overrideCount} edited · {additionCount} added · baseline {baselineCatalog().length}
            </div>
            <Button onClick={openAdd} className="gap-1.5">
              <Plus className="h-4 w-4" /> Add clip
            </Button>
          </div>

          <div className="rounded-md border border-border">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Key</TableHead>
                  <TableHead>Clip</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Source</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {catalog
                  .filter((c) => c.source !== "baseline" || search === "")
                  .slice(0, 200)
                  .map((clip) => (
                    <TableRow key={clip.key} className="hover:bg-accent/40">
                      <TableCell className="font-mono text-xs">{clip.key}</TableCell>
                      <TableCell className="font-mono text-xs">{clip.clip}</TableCell>
                      <TableCell>{clip.category}</TableCell>
                      <TableCell>{clip.source}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7"
                            onClick={() => openEdit(clip)}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          {clip.source !== "baseline" && (
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7 text-red-400"
                              onClick={() => deleteClip(clip)}
                            >
                              {clip.source === "override" ? (
                                <Undo2 className="h-3.5 w-3.5" />
                              ) : (
                                <Trash2 className="h-3.5 w-3.5" />
                              )}
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
              </TableBody>
            </Table>
          </div>

          {apiOnline && (
            <div className="rounded-md border border-border bg-card/50 p-4 space-y-2">
              <h3 className="text-sm font-medium flex items-center gap-2">
                <Server className="h-4 w-4" /> API endpoints
              </h3>
              <ul className="text-xs font-mono text-muted-foreground space-y-1">
                <li>GET /api/animations</li>
                <li>PUT /api/animations/:animKey</li>
                <li>DELETE /api/animations/:animKey</li>
              </ul>
            </div>
          )}
        </TabsContent>
      </Tabs>

      <Dialog open={dialogMode !== null} onOpenChange={(o) => !o && setDialogMode(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{dialogMode === "add" ? "Add animation clip" : "Edit clip"}</DialogTitle>
            <DialogDescription>
              {apiOnline
                ? "Saved to the animation API and merged over baseline."
                : "Saved locally until the API is available."}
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
              <Label htmlFor="anim-clip">Source clip</Label>
              <Input
                id="anim-clip"
                value={form.clip}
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
                    {ANIM_CATEGORIES.map((c) => (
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
                  onChange={(e) => setForm((f) => ({ ...f, duration: e.target.value }))}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="anim-baked">Baked path</Label>
              <Input
                id="anim-baked"
                value={form.baked}
                placeholder="locomotion/idle"
                onChange={(e) => setForm((f) => ({ ...f, baked: e.target.value }))}
              />
            </div>
            <div className="flex items-center justify-between rounded-md border px-3 py-2">
              <Label htmlFor="anim-loop" className="cursor-pointer">
                Looping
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
            <Button
              onClick={saveClip}
              disabled={upsert.isPending}
              className="gap-1.5"
            >
              {upsert.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}