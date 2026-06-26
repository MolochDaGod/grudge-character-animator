import { useEffect, useState } from "react";
import { CLASSES, WEAPON_SKILL_TREES, ANIM_LIBRARY, CAMERA_MODES, HARVEST_TOOLS, grudgeId } from "@workspace/game-content";
import { resolveAssetUrl } from "@workspace/character-kit";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { classEmblem } from "@/lib/emblems";

export default function Overview() {
  const seed = "default-seed";
  const gId = grudgeId(seed);

  // ANIM_LIBRARY is only the curated/wired catalog. The real animation count is
  // the full baked clip library indexed by anim-manifest.json (the same source
  // /game/animations reports). Fetch it at runtime; fall back to the catalog
  // length when the asset host is unreachable (e.g. offline / sandbox).
  const [bakedCount, setBakedCount] = useState<number | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch(resolveAssetUrl("/anims/baked/anim-manifest.json"), { signal: controller.signal })
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json() as Promise<{ count?: number; clips?: unknown[] }>;
      })
      .then((m) => setBakedCount(m.count ?? m.clips?.length ?? null))
      .catch(() => {
        /* keep fallback */
      });
    return () => controller.abort();
  }, []);
  const animCount = bakedCount ?? ANIM_LIBRARY.length;

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <header>
        <h1 className="text-4xl font-serif font-bold text-foreground">Foundation Codex</h1>
        <p className="text-muted-foreground mt-2">v0.1.0 • Deterministic Seed: {seed} ({gId})</p>
      </header>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="bg-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-3xl text-primary">{CLASSES.length}</CardTitle>
            <CardDescription>Hero Classes</CardDescription>
          </CardHeader>
        </Card>
        <Card className="bg-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-3xl text-primary">{WEAPON_SKILL_TREES.length}</CardTitle>
            <CardDescription>Weapon Trees</CardDescription>
          </CardHeader>
        </Card>
        <Card className="bg-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-3xl text-primary">{animCount}</CardTitle>
            <CardDescription>Animations</CardDescription>
          </CardHeader>
        </Card>
        <Card className="bg-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-3xl text-primary">{HARVEST_TOOLS.length}</CardTitle>
            <CardDescription>Harvest Tools</CardDescription>
          </CardHeader>
        </Card>
      </div>

      <div className="space-y-4">
        <h2 className="text-2xl font-serif font-semibold border-b border-border pb-2">The Warlords</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {CLASSES.map((c) => (
            <Card key={c.id} className="bg-card/50 overflow-hidden border-l-4" style={{ borderLeftColor: c.color }} data-testid={`class-card-${c.id}`}>
              <CardContent className="p-6">
                <div className="flex justify-between items-start gap-4">
                  <div>
                    <h3 className="text-xl font-bold font-serif" style={{ color: c.color }}>{c.name}</h3>
                    <p className="text-sm text-muted-foreground uppercase tracking-wider mt-1">{c.role}</p>
                  </div>
                  <img
                    src={classEmblem(c.id)}
                    alt={c.name}
                    className="h-14 w-14 shrink-0 object-contain drop-shadow-[0_2px_8px_rgba(0,0,0,0.7)]"
                    data-testid={`class-emblem-${c.id}`}
                  />
                </div>
                <p className="text-sm mt-4 text-foreground/80 leading-relaxed">{c.description}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
