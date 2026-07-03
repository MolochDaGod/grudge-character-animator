import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import { CLASSES, grudgeId } from "@workspace/game-content";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { classEmblem } from "@/lib/emblems";
import {
  animStatsFromManifest,
  catalogAnimStats,
  fetchAnimManifest,
  fetchModelsManifest,
  STATIC_CODEX,
  type AnimManifestTruth,
  type ModelsManifestTruth,
} from "@/lib/codexTruth";
import {
  Activity,
  Box,
  Database,
  ExternalLink,
  Layers,
  Shield,
  Swords,
  Users,
} from "lucide-react";
import { GRUDGE6_WORLD_URL } from "@/lib/fleetUrls";

function StatCard({
  value,
  label,
  hint,
  accent,
}: {
  value: string | number;
  label: string;
  hint?: string;
  accent?: string;
}) {
  return (
    <Card className="bg-card/80 border-border/60">
      <CardHeader className="pb-1">
        <CardTitle
          className="text-3xl font-serif tabular-nums"
          style={accent ? { color: accent } : undefined}
        >
          {value}
        </CardTitle>
        <CardDescription className="font-medium text-foreground/70">{label}</CardDescription>
        {hint ? <p className="text-[11px] text-muted-foreground leading-snug pt-1">{hint}</p> : null}
      </CardHeader>
    </Card>
  );
}

export default function Overview() {
  const seed = "default-seed";
  const gId = grudgeId(seed);
  const catalog = useMemo(() => catalogAnimStats(), []);

  const [animManifest, setAnimManifest] = useState<AnimManifestTruth | null>(null);
  const [modelsManifest, setModelsManifest] = useState<ModelsManifestTruth | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.all([fetchAnimManifest(), fetchModelsManifest()]).then(([anim, models]) => {
      if (controller.signal.aborted) return;
      setAnimManifest(anim);
      setModelsManifest(models);
    });
    return () => controller.abort();
  }, []);

  const anim = animStatsFromManifest(animManifest);

  return (
    <div className="space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-12">
      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" className="border-primary/40 text-primary">
            Grudge6 · Bip001
          </Badge>
          <Badge variant="outline">Character truth → api.grudge-studio.com</Badge>
          {modelsManifest?.source === "api" ? (
            <Badge className="bg-emerald-900/50 text-emerald-200 border-emerald-700/50">Manifest live</Badge>
          ) : (
            <Badge variant="destructive">Manifest offline</Badge>
          )}
        </div>
        <h1 className="text-4xl font-serif font-bold text-foreground">Foundation Codex</h1>
        <p className="text-muted-foreground max-w-3xl leading-relaxed">
          Live fleet truth from{" "}
          <a
            href="https://models.grudge-studio.com/api/manifest"
            className="text-primary hover:underline"
            target="_blank"
            rel="noreferrer"
          >
            models.grudge-studio.com
          </a>{" "}
          and{" "}
          <a
            href="https://assets.grudge-studio.com/anims/baked/anim-manifest.json"
            className="text-primary hover:underline"
            target="_blank"
            rel="noreferrer"
          >
            assets.grudge-studio.com
          </a>
          . Players start as <strong className="text-foreground font-medium">unarmed</strong> canonical
          race heroes; gear and inventory sync to character truth. The live 3D world — weapon skills,
          class bar, and your saved character — lives at{" "}
          <a href={GRUDGE6_WORLD_URL} className="text-primary hover:underline">
            grudge6.grudge-studio.com/game/world
          </a>
          .
        </p>
        <p className="text-xs text-muted-foreground font-mono">
          v0.2.0 · seed {seed} ({gId})
        </p>
      </header>

      {/* ── Primary stats ─────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <StatCard
          value={modelsManifest?.races.length ?? STATIC_CODEX.canonicalRaces}
          label="Grudge6 Races"
          hint="Orc · Barbarian · Undead · Elf · Dwarf · Human"
          accent={modelsManifest?.races[0]?.factionColor}
        />
        <StatCard value={STATIC_CODEX.classes} label="Hero Classes" hint="Mage · Warrior · Ranger · Worge" />
        <StatCard
          value={modelsManifest?.totalEquipment ?? "—"}
          label="Equipment Meshes"
          hint="D1 registry · child-mesh toggles per race"
        />
        <StatCard value={STATIC_CODEX.weaponTrees} label="Weapon Trees" />
        <StatCard value={STATIC_CODEX.harvestTools} label="Harvest Tools" />
        <StatCard
          value={anim.onCdn || "…"}
          label="Baked Clips (CDN)"
          hint={
            animManifest?.source === "cdn"
              ? `Catalog expects ${anim.withBakedPath}; ${anim.pendingUpload} pending R2 upload`
              : "Fetching anim-manifest…"
          }
          accent="#f59e0b"
        />
      </div>

      {/* ── Animation truth (why 49?) ───────────────────────────────────── */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border pb-2">
          <div className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-amber-500" />
            <h2 className="text-2xl font-serif font-semibold">Animation Truth</h2>
          </div>
          <Link href="/animations" className="text-sm text-primary hover:underline inline-flex items-center gap-1">
            Full codex <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        </div>

        <Card className="bg-card/50 border-amber-500/20">
          <CardContent className="p-6 space-y-4">
            <p className="text-sm text-foreground/85 leading-relaxed">
              The overview used to show <strong>{catalog.catalog}</strong> or only{" "}
              <strong>{anim.onCdn}</strong> — confusing because those measure different things.{" "}
              <strong>{anim.onCdn}</strong> is the real count of rotation-only Bip001 JSON clips on the CDN
              right now. The game catalog defines <strong>{anim.catalog}</strong> animation keys;{" "}
              <strong>{anim.withBakedPath}</strong> of those have baked paths authored, and{" "}
              <strong>{anim.catalogOnCdn}</strong> of those paths resolve on CDN today.
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
              {[
                { n: anim.catalog, l: "Catalog keys", sub: "@workspace/game-content" },
                { n: anim.withBakedPath, l: "Authored baked paths", sub: "playable when on CDN" },
                { n: anim.onCdn, l: "Live on CDN", sub: "anim-manifest.json" },
                { n: anim.wiredOnCdn, l: "Wired in /world", sub: "locomotion + combat packs" },
              ].map((row) => (
                <div
                  key={row.l}
                  className="rounded-lg border border-border/60 bg-background/40 px-3 py-4"
                >
                  <div className="text-2xl font-serif font-bold text-amber-400 tabular-nums">{row.n}</div>
                  <div className="text-xs font-medium text-foreground/80 mt-1">{row.l}</div>
                  <div className="text-[10px] text-muted-foreground mt-0.5">{row.sub}</div>
                </div>
              ))}
            </div>

            {anim.pendingUpload > 0 ? (
              <p className="text-xs text-muted-foreground border-t border-border/50 pt-3">
                <strong className="text-amber-400/90">{anim.pendingUpload}</strong> catalog baked paths are
                not on R2 yet — run the bake + upload pipeline to close the gap. Dev monorepo may have more
                clips locally behind the shared proxy.
              </p>
            ) : null}
            {animManifest?.generatedAt ? (
              <p className="text-[10px] font-mono text-muted-foreground">
                CDN manifest generated {new Date(animManifest.generatedAt).toLocaleString()}
              </p>
            ) : null}
          </CardContent>
        </Card>
      </section>

      {/* ── Canonical Grudge6 races ───────────────────────────────────────── */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border pb-2">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-primary" />
            <h2 className="text-2xl font-serif font-semibold">Canonical Grudge6 Races</h2>
          </div>
          <Link href="/world" className="text-sm text-primary hover:underline inline-flex items-center gap-1">
            3D World <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {(modelsManifest?.races ?? []).map((race) => (
            <Card
              key={race.apiId}
              className="bg-card/50 overflow-hidden border-l-4"
              style={{ borderLeftColor: race.factionColor }}
            >
              <CardContent className="p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-bold font-serif" style={{ color: race.factionColor }}>
                      {race.label}
                    </h3>
                    <p className="text-xs text-muted-foreground uppercase tracking-wider">
                      {race.factionName} · {race.prefix} · {race.skeletonType}
                    </p>
                  </div>
                  <Badge variant="secondary" className="shrink-0 text-[10px]">
                    Unarmed start
                  </Badge>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded bg-background/50 px-2 py-1.5">
                    <span className="text-muted-foreground">Equipment slots</span>
                    <div className="font-mono font-semibold text-foreground">{race.equipmentCount}</div>
                  </div>
                  <div className="rounded bg-background/50 px-2 py-1.5">
                    <span className="text-muted-foreground">Unarmed meshes</span>
                    <div className="font-mono font-semibold text-foreground">{race.unarmedMeshes.length}</div>
                  </div>
                </div>
                <p className="text-[10px] font-mono text-muted-foreground truncate" title={race.fbxUrl}>
                  FBX {race.fbxUrl || "—"}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* ── Hero classes ──────────────────────────────────────────────────── */}
      <section className="space-y-4">
        <div className="flex items-center gap-2 border-b border-border pb-2">
          <Shield className="h-5 w-5 text-primary" />
          <h2 className="text-2xl font-serif font-semibold">The Warlords</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {CLASSES.map((c) => (
            <Card
              key={c.id}
              className="bg-card/50 overflow-hidden border-l-4"
              style={{ borderLeftColor: c.color }}
              data-testid={`class-card-${c.id}`}
            >
              <CardContent className="p-6">
                <div className="flex justify-between items-start gap-4">
                  <div>
                    <h3 className="text-xl font-bold font-serif" style={{ color: c.color }}>
                      {c.name}
                    </h3>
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
      </section>

      {/* ── Fleet APIs ────────────────────────────────────────────────────── */}
      <section className="space-y-3">
        <div className="flex items-center gap-2 border-b border-border pb-2">
          <Database className="h-5 w-5 text-muted-foreground" />
          <h2 className="text-xl font-serif font-semibold text-foreground/90">Fleet APIs</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          {[
            { icon: Layers, label: "Model manifest", url: "https://models.grudge-studio.com/api/manifest" },
            { icon: Box, label: "Asset CDN", url: "https://assets.grudge-studio.com" },
            { icon: Swords, label: "Character truth", url: "https://api.grudge-studio.com/api/characters" },
            { icon: Activity, label: "Baked anim index", url: "https://assets.grudge-studio.com/anims/baked/anim-manifest.json" },
          ].map((row) => (
            <a
              key={row.url}
              href={row.url}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-3 rounded-lg border border-border/50 bg-card/30 px-4 py-3 hover:border-primary/40 hover:bg-card/50 transition-colors"
            >
              <row.icon className="h-4 w-4 text-primary shrink-0" />
              <span className="font-medium">{row.label}</span>
              <ExternalLink className="h-3 w-3 ml-auto text-muted-foreground" />
            </a>
          ))}
        </div>
        {modelsManifest?.generatedAt ? (
          <p className="text-[10px] font-mono text-muted-foreground">
            Models manifest v{modelsManifest.version ?? "?"} ·{" "}
            {new Date(modelsManifest.generatedAt).toLocaleString()}
          </p>
        ) : null}
      </section>
    </div>
  );
}