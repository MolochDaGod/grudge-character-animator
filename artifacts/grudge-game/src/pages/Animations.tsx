import { useEffect, useMemo, useState } from "react";
import {
  ANIM_LIBRARY,
  animsByCategory,
  type AnimCategory,
  type AnimClipDef,
} from "@workspace/game-content";
import { ANIM_PACK_CLIPS, resolveAssetUrl, SPRINT_CLIP } from "@workspace/character-kit";
import { CheckCircle2, AlertTriangle, Circle, Gamepad2, BookOpen } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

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

const CATEGORIES: AnimCategory[] = [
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

function matches(c: AnimClipDef, q: string): boolean {
  if (!q) return true;
  const s = q.toLowerCase();
  return (
    c.key.toLowerCase().includes(s) ||
    c.clip.toLowerCase().includes(s) ||
    (c.label?.toLowerCase().includes(s) ?? false) ||
    (c.baked?.toLowerCase().includes(s) ?? false)
  );
}

export default function Animations() {
  const [search, setSearch] = useState("");
  const [manifest, setManifest] = useState<AnimManifest | null>(null);
  const [manifestError, setManifestError] = useState<string | null>(null);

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

  const totalBaked = manifest?.clips.length ?? 0;
  const wiredCount = manifest ? manifest.clips.filter((c) => GAME_WIRED.has(c.rel)).length : 0;

  return (
    <div className="space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-serif font-bold text-foreground">Animation Library</h1>
          <p className="text-muted-foreground mt-2">
            {ANIM_LIBRARY.length} catalog clips · {totalBaked} baked on disk · {wiredCount} wired
            into the 3D world.
          </p>
        </div>
        <div className="w-72">
          <Input
            placeholder="Search keys, clips, or baked paths..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="bg-card"
          />
        </div>
      </header>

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

      {manifestError && (
        <div className="flex items-start gap-2 rounded-md border border-amber-500/40 bg-amber-950/40 px-4 py-3 text-sm text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Could not load the baked-clip manifest ({manifestError}). The catalog still renders, but
            "on disk" status is unavailable. In dev, the character-viewer artifact must be running to
            serve <code>/anims/baked/anim-manifest.json</code>; regenerate it with{" "}
            <code>pnpm --filter @workspace/scripts run extract-anim-manifest</code>.
          </span>
        </div>
      )}

      {/* ── Section 1: Catalog (ANIM_LIBRARY) ─────────────────────────────── */}
      <section className="space-y-8">
        <h2 className="flex items-center gap-2 text-2xl font-serif font-bold text-foreground">
          <BookOpen className="h-5 w-5 text-primary" /> Catalog
        </h2>
        {CATEGORIES.map((cat) => {
          const clips = animsByCategory(cat).filter((c) => matches(c, search));
          if (clips.length === 0) return null;
          return (
            <div key={cat} className="space-y-3" data-testid={`anim-cat-${cat}`}>
              <h3 className="text-lg font-serif font-bold capitalize text-primary border-b border-border pb-2">
                {cat.replace(/_/g, " ")}
              </h3>
              <div className="rounded-md border border-border bg-card">
                <Table>
                  <TableHeader>
                    <TableRow className="border-border hover:bg-transparent">
                      <TableHead className="w-[180px]">Key</TableHead>
                      <TableHead>Source Clip</TableHead>
                      <TableHead>Label</TableHead>
                      <TableHead className="w-[90px]">Type</TableHead>
                      <TableHead className="w-[80px] text-right">Dur</TableHead>
                      <TableHead className="w-[150px]">Status</TableHead>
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
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </div>
          );
        })}
      </section>

      {/* ── Section 2: Baked clips on disk (manifest) ─────────────────────── */}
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
                        <TableCell className="text-right text-muted-foreground">{c.tracks}</TableCell>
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
    </div>
  );
}
