import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useLocation } from "wouter";
import {
  ChevronDown,
  Clapperboard,
  FlaskConical,
  GitCompareArrows,
  Hammer,
  Home,
  LayoutGrid,
  Map,
  Settings2,
  Ship,
  Swords,
  Users,
  Wand2,
} from "lucide-react";
import { SITE_PAGES } from "../../lib/siteRoutes";

export type StudioWorkspaceId =
  | "foundry"
  | "heroes"
  | "prefab"
  | "viewer"
  | "retarget"
  | "admin"
  | "roster"
  | "scene"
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
  icon: ReactNode;
  hint: string;
}

/** Product nav — Foundry creates; My Heroes picks. */
const PRODUCT: WorkspaceDef[] = [
  {
    id: "foundry",
    label: "Foundry",
    short: "Create",
    href: `${SITE_PAGES.foundry.path}?era=warlords`,
    icon: <Hammer className="w-3.5 h-3.5" />,
    hint: "Create a Warlords hero (race · class · name → Railway)",
  },
  {
    id: "heroes",
    label: "My Heroes",
    short: "Heroes",
    href: `${SITE_PAGES.heroes.path}?era=warlords`,
    icon: <Users className="w-3.5 h-3.5" />,
    hint: "4-slot roster — select a hero, then Enter live play",
  },
];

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

/** Every Character Studio page that is not Create / Play-dest. Always in Pages. */
function studioPages(): WorkspaceDef[] {
  return [
    {
      id: "scene",
      label: SITE_PAGES.sceneWarlords.title,
      short: "Scene",
      href: SITE_PAGES.sceneWarlords.path,
      icon: <Clapperboard className="w-3.5 h-3.5" />,
      hint: "Open the Warlords airship scene (edit / camera cuts)",
    },
    {
      id: "roster",
      label: SITE_PAGES.roster.title,
      short: "Roster",
      href: SITE_PAGES.roster.path,
      icon: <LayoutGrid className="w-3.5 h-3.5" />,
      hint: "24-hero prefab catalog",
    },
    {
      id: "prefab",
      label: SITE_PAGES.prefabLab.title,
      short: "Prefabs",
      href: SITE_PAGES.prefabLab.path,
      icon: <FlaskConical className="w-3.5 h-3.5" />,
      hint: "Race kits · class starting prefabs",
    },
    {
      id: "viewer",
      label: "Character Studio",
      short: "Studio",
      href: `${SITE_PAGES.viewer.path}?studio=1`,
      icon: <Wand2 className="w-3.5 h-3.5" />,
      hint: "Build / edit kit, class skills, mixer",
    },
    {
      id: "retarget",
      label: SITE_PAGES.retarget.title,
      short: "Retarget",
      href: `${SITE_PAGES.retarget.path}?studio=1`,
      icon: <GitCompareArrows className="w-3.5 h-3.5" />,
      hint: "Mixamo → Bip001 bake lab",
    },
    {
      id: "admin",
      label: SITE_PAGES.admin.title,
      short: "Pipeline",
      href: `${SITE_PAGES.admin.path}?studio=1`,
      icon: <Settings2 className="w-3.5 h-3.5" />,
      hint: "Anim import pipeline (admin123)",
    },
  ];
}

function activeWorkspace(path: string, search = ""): StudioWorkspaceId {
  if (path.startsWith("/viewer")) return "viewer";
  if (path.startsWith("/retarget")) return "retarget";
  if (path.startsWith("/admin")) return "admin";
  if (path.startsWith("/prefab")) return "prefab";
  if (path.startsWith("/roster")) return "roster";
  if (path.startsWith("/scene")) return "scene";
  if (path.startsWith("/foundry")) return "foundry";
  if (path === "/" || path === "") {
    const dest = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search).get("dest");
    if (dest === "home_island") return "home";
    if (dest === "zone") return "zone";
    if (dest === "lobby") return "lobby";
    if (dest === "tutorial") return "tutorial";
    if (dest === "world") return "world";
    return "heroes";
  }
  return "foundry";
}

function NavDropdown({
  label,
  items,
  active,
  tabClass,
  compact,
}: {
  label: string;
  items: WorkspaceDef[];
  active: StudioWorkspaceId;
  tabClass: (id: StudioWorkspaceId, isExternal: boolean) => string;
  compact: boolean;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const childActive = items.some((w) => w.id === active);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative flex-shrink-0">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((v) => !v)}
        className={[
          "flex items-center gap-1 px-2.5 py-1 rounded-md text-[10px] font-display font-semibold uppercase tracking-wider transition border whitespace-nowrap",
          childActive || open
            ? "bg-amber-500/20 border-amber-400/50 text-amber-100"
            : "bg-slate-900/40 border-amber-500/10 text-slate-400 hover:text-amber-100 hover:border-amber-400/35",
        ].join(" ")}
      >
        {label}
        <ChevronDown className={`w-3 h-3 transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute left-0 top-full z-50 mt-1 min-w-[13rem] rounded-lg border border-amber-500/25 bg-slate-950/95 p-1 shadow-xl backdrop-blur"
        >
          {items.map((w) => (
            <Link key={w.id} href={w.href} title={w.hint}>
              <span
                role="menuitem"
                onClick={() => setOpen(false)}
                className={[
                  tabClass(w.id, !!w.external),
                  "w-full justify-start whitespace-normal",
                ].join(" ")}
              >
                {w.icon}
                <span className="flex flex-col min-w-0">
                  <span>{compact ? w.short : w.label}</span>
                  <span className="normal-case tracking-normal font-sans text-[9px] text-slate-500 font-normal leading-snug">
                    {w.hint}
                  </span>
                </span>
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export interface StudioWorkspaceNavProps {
  compact?: boolean;
  /** Vertical menu for Foundry left rail */
  vertical?: boolean;
}

export function StudioWorkspaceNav({ compact = false, vertical = false }: StudioWorkspaceNavProps) {
  const [path] = useLocation();
  const search = typeof window === "undefined" ? "" : window.location.search;
  const active = activeWorkspace(path, search);
  const pages = studioPages();
  const play = playDestinations();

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
        aria-label="Warlords Foundry — create, pages, play"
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
        <p className="text-[9px] uppercase tracking-[0.2em] text-slate-500 px-1 mb-0.5">Pages</p>
        {pages.map((w) => (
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
        {play.map((w) => (
          <Link key={w.id} href={w.href} title={w.hint}>
            <span className={tabClass(w.id, false)}>
              {w.icon}
              <span className="truncate">{w.label}</span>
            </span>
          </Link>
        ))}
      </nav>
    );
  }

  return (
    <nav
      className={`flex items-center gap-1 flex-shrink-0 ${compact ? "py-0" : "px-3 py-1.5 border-b border-amber-500/15 bg-slate-950/90"}`}
      aria-label="Warlords Foundry — create, pages, play"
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

        <NavDropdown
          label="Play"
          items={play}
          active={active}
          tabClass={tabClass}
          compact={compact}
        />

        <NavDropdown
          label="Pages"
          items={pages}
          active={active}
          tabClass={tabClass}
          compact={compact}
        />
      </div>
    </nav>
  );
}
