import { Link, useLocation } from "wouter";
import {
  Clapperboard,
  FlaskConical,
  GitCompareArrows,
  Hammer,
  Settings2,
  Ship,
  Sparkles,
  Swords,
  Target,
  Users,
  Wand2,
} from "lucide-react";
import {
  arpgDangerRoomUrl,
  arpgLabUrl,
  gameTutorialUrl,
  gameWorldUrl,
  liveFlybyUrl,
} from "@/lib/studioLinks";

export type StudioWorkspaceId =
  | "foundry"
  | "viewer"
  | "roster"
  | "retarget"
  | "admin"
  | "combat"
  | "danger"
  | "world"
  | "flyby"
  | "tutorial";

interface WorkspaceDef {
  id: StudioWorkspaceId;
  label: string;
  short: string;
  href: string;
  external?: boolean;
  icon: React.ReactNode;
  hint: string;
}

const INTERNAL: WorkspaceDef[] = [
  {
    id: "foundry",
    label: "Foundry",
    short: "Build",
    // Always /foundry — never "/" (EntryGate used to re-trap when query still had returnTo/era)
    href: "/foundry",
    icon: <Hammer className="w-3.5 h-3.5" />,
    hint: "Warlords race · class · 6-tier skill tree · GRUDGE ID",
  },
  {
    id: "viewer",
    label: "Character Studio",
    short: "Studio",
    href: "/viewer",
    icon: <Wand2 className="w-3.5 h-3.5" />,
    hint: "3D lab — mesh · anim · weapon · VFX · export · deploy handoff",
  },
  {
    id: "roster",
    label: "Hero Roster",
    short: "Roster",
    href: "/roster",
    icon: <Users className="w-3.5 h-3.5" />,
    hint: "24 canonical Warlords prefabs → studio handoff",
  },
  {
    id: "retarget",
    label: "Retarget Lab",
    short: "Retarget",
    href: "/retarget-lab",
    icon: <GitCompareArrows className="w-3.5 h-3.5" />,
    hint: "Mixamo → Bip001 bake preview before shipping clips",
  },
  {
    id: "admin",
    label: "Anim Pipeline",
    short: "Pipeline",
    href: "/admin",
    icon: <FlaskConical className="w-3.5 h-3.5" />,
    hint: "Import · validate · bake animations to canonical library",
  },
];

/** Resolve external hrefs at click/render time so env + host are current. */
function externalWorkspaces(): WorkspaceDef[] {
  return [
    {
      id: "combat",
      label: "Combat Lab",
      short: "ARPG",
      href: arpgLabUrl(),
      external: true,
      icon: <Target className="w-3.5 h-3.5" />,
      hint: "https://arpg.grudge-studio.com — weapon tuner · stance IK · shooting",
    },
    {
      id: "danger",
      label: "Danger Room",
      short: "Danger",
      href: arpgDangerRoomUrl(),
      external: true,
      icon: <Sparkles className="w-3.5 h-3.5" />,
      hint: "ARPG colosseum · press V in combat lab for Danger Room",
    },
    {
      id: "world",
      label: "Live /world",
      short: "World",
      href: gameWorldUrl(),
      external: true,
      icon: <Swords className="w-3.5 h-3.5" />,
      hint: "client.grudge-studio.com/world — production open world",
    },
    {
      id: "tutorial",
      label: "Tutorial",
      short: "Tutorial",
      href: gameTutorialUrl(),
      external: true,
      icon: <Ship className="w-3.5 h-3.5" />,
      hint: "Shipwreck tutorial on client.grudge-studio.com",
    },
    {
      id: "flyby",
      label: "Live Flyby",
      short: "Flyby",
      href: liveFlybyUrl("haven_shore"),
      external: true,
      icon: <Clapperboard className="w-3.5 h-3.5" />,
      hint: "Cinematic trailer flyby on Haven Shore (no create loop)",
    },
  ];
}

function activeWorkspace(path: string): StudioWorkspaceId {
  if (path.startsWith("/viewer")) return "viewer";
  if (path.startsWith("/roster")) return "roster";
  if (path.startsWith("/retarget")) return "retarget";
  if (path.startsWith("/admin")) return "admin";
  if (path.startsWith("/foundry") || path === "/") return "foundry";
  return "foundry";
}

export interface StudioWorkspaceNavProps {
  /** Slim bar when embedded under the viewer's character toolbar. */
  compact?: boolean;
}

export function StudioWorkspaceNav({ compact = false }: StudioWorkspaceNavProps) {
  const [path] = useLocation();
  const active = activeWorkspace(path);

  const tabClass = (id: StudioWorkspaceId, isExternal: boolean) => {
    const on = !isExternal && active === id;
    return [
      "flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[10px] font-display font-semibold uppercase tracking-wider transition border whitespace-nowrap",
      on
        ? "bg-amber-500/20 border-amber-400/50 text-amber-100 shadow-[0_0_12px_rgba(251,191,36,0.15)]"
        : "bg-slate-900/40 border-amber-500/10 text-slate-400 hover:text-amber-100 hover:border-amber-400/35",
    ].join(" ");
  };

  return (
    <nav
      className={`flex items-center gap-1 flex-shrink-0 ${compact ? "py-0" : "px-3 py-1.5 border-b border-amber-500/15 bg-slate-950/90"}`}
      aria-label="GRUDGE Character Studio workspaces"
    >
      {!compact && (
        <div className="flex items-center gap-2 pr-2 mr-1 border-r border-amber-500/15 flex-shrink-0">
          <Settings2 className="w-3.5 h-3.5 text-amber-400/80" />
          <span className="text-[9px] uppercase tracking-[0.28em] text-amber-200/50 hidden sm:inline">
            Workspaces
          </span>
        </div>
      )}

      <div className="flex items-center gap-1 overflow-x-auto scrollbar-none">
        {INTERNAL.map((w) => (
          <Link key={w.id} href={w.href} title={w.hint}>
            <span className={tabClass(w.id, false)}>
              {w.icon}
              <span className={compact ? "hidden md:inline" : ""}>{compact ? w.short : w.label}</span>
            </span>
          </Link>
        ))}

        <span className="w-px h-5 bg-amber-500/15 mx-0.5 flex-shrink-0" aria-hidden />

        {externalWorkspaces().map((w) => (
          <a
            key={w.id}
            href={w.href}
            target="_blank"
            rel="noopener noreferrer"
            title={w.hint}
            className={tabClass(w.id, true)}
          >
            {w.icon}
            <span className={compact ? "hidden md:inline" : ""}>{compact ? w.short : w.label}</span>
          </a>
        ))}
      </div>
    </nav>
  );
}