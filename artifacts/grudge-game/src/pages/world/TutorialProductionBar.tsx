import { Link } from "wouter";
import {
  Backpack,
  BookOpen,
  Hammer,
  LayoutGrid,
  Swords,
  User,
} from "lucide-react";

/**
 * Quick links to production UI surfaces while playtesting from /tutorial.
 * Sits top-centre above the world HUD so crafting, skill trees, and panel
 * stay one click away without leaving the 3D scene permanently.
 */
export function TutorialProductionBar() {
  const items = [
    { href: "/world?panel=open", label: "Main Panel", icon: LayoutGrid },
    { href: "/character", label: "Character", icon: User },
    { href: "/hud", label: "Combat HUD", icon: Swords },
    { href: "/foundry", label: "Crafting", icon: Hammer },
    { href: "/spellbook", label: "Spellbook", icon: BookOpen },
    { href: "/inventory", label: "Inventory", icon: Backpack },
  ] as const;

  return (
    <div className="pointer-events-auto absolute top-2 left-1/2 z-50 -translate-x-1/2 flex items-center gap-1 rounded-xl border border-amber-500/30 bg-slate-950/85 px-2 py-1 backdrop-blur-md shadow-lg">
      <span className="hidden sm:inline text-[9px] font-display uppercase tracking-[0.2em] text-amber-200/50 pr-1 border-r border-amber-500/20">
        Warlords Tutorial
      </span>
      {items.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          className="flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-semibold text-slate-300 hover:bg-amber-500/15 hover:text-amber-100 transition-colors"
        >
          <Icon className="w-3.5 h-3.5" />
          <span className="hidden md:inline">{label}</span>
        </Link>
      ))}
    </div>
  );
}