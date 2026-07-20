import { Link, useLocation } from "wouter";
import {
  FlaskConical,
  GitCompareArrows,
  Hammer,
  Home,
  Map,
  Settings2,
  Ship,
  Swords,
  Users,
  Wand2,
} from "lucide-react";
import {
  gameHomeIslandUrl,
  gameLobbyUrl,
  gameTutorialUrl,
  gameWorldUrl,
  gameZoneUrl,
} from "@/lib/studioLinks";

export type StudioWorkspaceId =
  | "foundry"
  | "heroes"
  | "viewer"
  | "retarget"
  | "admin"
  | "home"
  | "zone"
  | "lobby"
  | "tutorial"
  | "world";

interface WorkspaceDef {
  id: StudioWorkspaceId;
  label: string;
  short: string;
  href: string;
  external?: boolean;
  icon: React.ReactNode;
  hint: string;
}

/** Product nav — Foundry makes heroes; Warlords is live play. */
const PRODUCT: WorkspaceDef[] = [
  {
    id: "foundry",
    label: "Foundry",
    short: "Create",
    href: "/foundry",
    icon: <Hammer className="w-3.5 h-3.5" />,
    hint: "Make a Warlords hero (race · class · skills)",
  },
  {
    id: "heroes",
    label: "My Heroes",
    short: "Heroes",
    href: "/",
    icon: <Users className="w-3.5 h-3.5" />,
    hint: "4-character Warlords roster — pick one and enter play",
  },
];

function playDestinations(): WorkspaceDef[] {
  return [
    {
      id: "home",
      label: "Home Island",
      short: "Home",
      href: gameHomeIslandUrl(),
      external: true,
      icon: <Home className="w-3.5 h-3.5" />,
      hint: "Live home-island with selected hero",
    },
    {
      id: "zone",
      label: "Open Zone",
      short: "Zone",
      href: gameZoneUrl("haven_shore"),
      external: true,
      icon: <Map className="w-3.5 h-3.5" />,
      hint: "Haven Shore open-world zone (server play)",
    },
    {
      id: "lobby",
      label: "Lobby",
      short: "Lobby",
      href: gameLobbyUrl(),
      external: true,
      icon: <Swords className="w-3.5 h-3.5" />,
      hint: "Open-world lobby / multiplayer staging",
    },
    {
      id: "tutorial",
      label: "Tutorial",
      short: "Ship",
      href: gameTutorialUrl(),
      external: true,
      icon: <Ship className="w-3.5 h-3.5" />,
      hint: "Shipwreck tutorial start",
    },
    {
      id: "world",
      label: "World",
      short: "World",
      href: gameWorldUrl(),
      external: true,
      icon: <Map className="w-3.5 h-3.5" />,
      hint: "World map / world runtime",
    },
  ];
}

/** Dev / lab tools — only when ?studio=1 */
const LAB: WorkspaceDef[] = [
  {
    id: "viewer",
    label: "3D Lab",
    short: "Lab",
    href: "/viewer",
    icon: <Wand2 className="w-3.5 h-3.5" />,
    hint: "Optional mesh / anim lab (not required for play)",
  },
  {
    id: "retarget",
    label: "Retarget",
    short: "Retarget",
    href: "/retarget-lab",
    icon: <GitCompareArrows className="w-3.5 h-3.5" />,
    hint: "Mixamo → Bip001 bake lab",
  },
  {
    id: "admin",
    label: "Pipeline",
    short: "Pipeline",
    href: "/admin",
    icon: <FlaskConical className="w-3.5 h-3.5" />,
    hint: "Anim import pipeline (admin123)",
  },
];

function showLabTools(): boolean {
  if (typeof window === "undefined") return false;
  return new URLSearchParams(window.location.search).get("studio") === "1";
}

function activeWorkspace(path: string): StudioWorkspaceId {
  if (path.startsWith("/viewer")) return "viewer";
  if (path.startsWith("/retarget")) return "retarget";
  if (path.startsWith("/admin")) return "admin";
  if (path.startsWith("/foundry") || path.startsWith("/roster")) return "foundry";
  if (path === "/" || path === "") return "heroes";
  return "foundry";
}

export interface StudioWorkspaceNavProps {
  compact?: boolean;
}

export function StudioWorkspaceNav({ compact = false }: StudioWorkspaceNavProps) {
  const [path] = useLocation();
  const active = activeWorkspace(path);
  const lab = showLabTools();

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
      aria-label="Warlords Foundry — create heroes, enter live play"
    >
      {!compact && (
        <div className="flex items-center gap-2 pr-2 mr-1 border-r border-amber-500/15 flex-shrink-0">
          <Settings2 className="w-3.5 h-3.5 text-amber-400/80" />
          <span className="text-[9px] uppercase tracking-[0.28em] text-amber-200/50 hidden sm:inline">
            Foundry → Play
          </span>
        </div>
      )}

      <div className="flex items-center gap-1 overflow-x-auto scrollbar-none">
        {PRODUCT.map((w) => (
          <Link key={w.id} href={w.href} title={w.hint}>
            <span className={tabClass(w.id, false)}>
              {w.icon}
              <span className={compact ? "hidden md:inline" : ""}>{compact ? w.short : w.label}</span>
            </span>
          </Link>
        ))}

        <span className="w-px h-5 bg-amber-500/15 mx-0.5 flex-shrink-0" aria-hidden />

        {playDestinations().map((w) => (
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

        {lab && (
          <>
            <span className="w-px h-5 bg-amber-500/15 mx-0.5 flex-shrink-0" aria-hidden />
            {LAB.map((w) => (
              <Link key={w.id} href={w.href} title={w.hint}>
                <span className={tabClass(w.id, false)}>
                  {w.icon}
                  <span className={compact ? "hidden md:inline" : ""}>{compact ? w.short : w.label}</span>
                </span>
              </Link>
            ))}
          </>
        )}
      </div>
    </nav>
  );
}
