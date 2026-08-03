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
export type StudioWorkspaceId =
  | "foundry"
  | "heroes"
  | "prefab"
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

/** Product nav — Foundry creates; My Heroes picks; play chips stay on hub until hero selected. */
const PRODUCT: WorkspaceDef[] = [
  {
    id: "foundry",
    label: "Foundry",
    short: "Create",
    // Never href="/?era=…" for create — that was a hub/foundry loop
    href: "/foundry?era=warlords",
    icon: <Hammer className="w-3.5 h-3.5" />,
    hint: "Create a Warlords hero (race · class · name → Railway)",
  },
  {
    id: "heroes",
    label: "My Heroes",
    short: "Heroes",
    href: "/?era=warlords",
    icon: <Users className="w-3.5 h-3.5" />,
    hint: "4-slot roster — select a hero, then Enter live play",
  },
];

/**
 * Play chips route to hub with ?dest=… so the player must pick a 4-slot hero first.
 * Naked client links without characterId bounce to create-character (bad loop).
 */
function playDestinations(): WorkspaceDef[] {
  return [
    {
      id: "home",
      label: "Home Island",
      short: "Home",
      href: "/?dest=home_island",
      icon: <Home className="w-3.5 h-3.5" />,
      hint: "Pick a hero slot, then enter home island",
    },
    {
      id: "zone",
      label: "Open Zone",
      short: "Zone",
      href: "/?dest=zone",
      icon: <Map className="w-3.5 h-3.5" />,
      hint: "Pick a hero, then Haven Shore open zone",
    },
    {
      id: "lobby",
      label: "Lobby",
      short: "Lobby",
      href: "/?era=warlords&dest=lobby",
      icon: <Swords className="w-3.5 h-3.5" />,
      hint: "Pick a hero → pirate-islands lobby",
    },
    {
      id: "tutorial",
      label: "Tutorial",
      short: "Ship",
      href: "/?era=warlords&dest=tutorial",
      icon: <Ship className="w-3.5 h-3.5" />,
      hint: "Pick a hero → shipwreck, craft raft, sail",
    },
    {
      id: "world",
      label: "World",
      short: "World",
      href: "/?dest=world",
      icon: <Map className="w-3.5 h-3.5" />,
      hint: "Pick a hero, then world map",
    },
  ];
}

/** Dev / lab tools — only when ?studio=1 */
const LAB: WorkspaceDef[] = [
  {
    id: "prefab",
    label: "Prefab Lab",
    short: "Prefabs",
    href: "/prefab",
    icon: <FlaskConical className="w-3.5 h-3.5" />,
    hint: "Local race kits · class starting prefabs (lab)",
  },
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
    icon: <Settings2 className="w-3.5 h-3.5" />,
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
  /** Vertical menu for Foundry left rail */
  vertical?: boolean;
}

export function StudioWorkspaceNav({ compact = false, vertical = false }: StudioWorkspaceNavProps) {
  const [path] = useLocation();
  const active = activeWorkspace(path);
  const lab = showLabTools();

  const tabClass = (id: StudioWorkspaceId, isExternal: boolean) => {
    const on = !isExternal && active === id;
    if (vertical) {
      return [
        "flex items-center gap-2.5 w-full px-3 py-2.5 rounded-lg text-[11px] font-display font-semibold uppercase tracking-wider transition border text-left",
        on
          ? "bg-amber-500/20 border-amber-400/55 text-amber-50 shadow-[0_0_16px_rgba(251,191,36,0.18)]"
          : "bg-black/35 border-white/10 text-slate-400 hover:text-amber-100 hover:border-amber-400/40 hover:bg-amber-500/10",
      ].join(" ");
    }
    return [
      "flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[10px] font-display font-semibold uppercase tracking-wider transition border whitespace-nowrap",
      on
        ? "bg-amber-500/20 border-amber-400/50 text-amber-100 shadow-[0_0_12px_rgba(251,191,36,0.15)]"
        : "bg-slate-900/40 border-amber-500/10 text-slate-400 hover:text-amber-100 hover:border-amber-400/35",
    ].join(" ");
  };

  if (vertical) {
    return (
      <nav
        className="flex flex-col gap-1 w-full min-w-0"
        aria-label="Warlords Foundry — create heroes, enter live play"
      >
        <div className="flex items-center gap-2 px-1 mb-1.5">
          <Settings2 className="w-3.5 h-3.5 text-amber-400/80 shrink-0" />
          <span className="text-[9px] uppercase tracking-[0.28em] text-amber-200/55">
            Foundry → Play
          </span>
        </div>

        <p className="text-[9px] uppercase tracking-[0.2em] text-slate-500 px-1 mb-0.5">Create</p>
        {PRODUCT.map((w) => (
          <Link key={w.id} href={w.href} title={w.hint}>
            <span className={tabClass(w.id, false)}>
              {w.icon}
              <span className="truncate">{w.label}</span>
            </span>
          </Link>
        ))}

        <div className="h-px bg-gradient-to-r from-transparent via-amber-600/35 to-transparent my-2" />

        <p className="text-[9px] uppercase tracking-[0.2em] text-slate-500 px-1 mb-0.5">
          Enter play
        </p>
        {playDestinations().map((w) => (
          <Link key={w.id} href={w.href} title={w.hint}>
            <span className={tabClass(w.id, true)}>
              {w.icon}
              <span className="truncate">{w.label}</span>
            </span>
          </Link>
        ))}

        {lab && (
          <>
            <div className="h-px bg-gradient-to-r from-transparent via-slate-600/40 to-transparent my-2" />
            <p className="text-[9px] uppercase tracking-[0.2em] text-slate-500 px-1 mb-0.5">
              Studio lab
            </p>
            {LAB.map((w) => (
              <Link key={w.id} href={w.href} title={w.hint}>
                <span className={tabClass(w.id, false)}>
                  {w.icon}
                  <span className="truncate">{w.label}</span>
                </span>
              </Link>
            ))}
          </>
        )}
      </nav>
    );
  }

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
          <Link key={w.id} href={w.href} title={w.hint}>
            <span className={tabClass(w.id, true)}>
              {w.icon}
              <span className={compact ? "hidden md:inline" : ""}>{compact ? w.short : w.label}</span>
            </span>
          </Link>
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
