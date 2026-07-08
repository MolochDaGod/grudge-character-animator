import React from "react";
import { Link, useLocation } from "wouter";
import { cn } from "@/lib/utils";
import { prefetchWorldPage, prefetchWorldAssets } from "@/lib/prefetchWorld";
import { Book, Shield, Swords, Activity, Gamepad2, Pickaxe, Layout, User, Sparkles, Backpack, Globe } from "lucide-react";


export function AppLayout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();

  // Warm the heavy /world chunk (three-vendor + rapier-vendor) once the codex
  // has rendered, while the browser is idle, so opening "3D World" is instant.
  // This runs after first paint, so it never bloats the initial bundle. After
  // the code chunk is warmed, fall through (still in idle time) to prefetching
  // the default loadout's 3D assets (race FBX + texture + locomotion clips) so
  // the very first /world open renders the character with little/no download lag.
  React.useEffect(() => {
    const win = window as typeof window & {
      requestIdleCallback?: (cb: () => void) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    const warm = () => {
      void prefetchWorldPage()
        .then(() => {
          if (win.requestIdleCallback) win.requestIdleCallback(() => prefetchWorldAssets());
          else window.setTimeout(() => prefetchWorldAssets(), 500);
        })
        .catch(() => {});
    };
    if (win.requestIdleCallback) {
      const id = win.requestIdleCallback(warm);
      return () => win.cancelIdleCallback?.(id);
    }
    const id = window.setTimeout(warm, 1500);
    return () => window.clearTimeout(id);
  }, []);

  // Hovering / focusing the "3D World" nav is a strong intent signal: warm both
  // the code chunk and the default loadout's assets right away (both idempotent).
  const warmWorld = React.useCallback(() => {
    void prefetchWorldPage();
    prefetchWorldAssets();
  }, []);

  const navItems = [
    { href: "/", label: "Overview", icon: Book },
    { href: "/classes", label: "Classes", icon: Shield },
    { href: "/weapons", label: "Weapons", icon: Swords },
    { href: "/animations", label: "Animations", icon: Activity },
    { href: "/controller", label: "Controller", icon: Gamepad2 },
    { href: "/harvest", label: "Harvest", icon: Pickaxe },
    { href: "/world", label: "3D World", icon: Globe },
    { href: "/world?panel=open", label: "Main Panel", icon: Shield },
    { href: "/foundry", label: "Foundry", icon: Pickaxe },
    { href: "/hud", label: "Game HUD", icon: Layout },
    { href: "/character", label: "Character", icon: User },
    { href: "/spellbook", label: "Spell Book", icon: Sparkles },
    { href: "/inventory", label: "Inventory", icon: Backpack },
  ];

  return (
    <div className="flex min-h-screen bg-background text-foreground font-sans">
      <aside className="w-64 border-r border-border bg-sidebar flex-shrink-0 flex flex-col">
        <div className="h-16 flex items-center px-6 border-b border-border">
          <h1 className="text-xl font-serif font-bold text-primary tracking-widest uppercase">GRUDGE</h1>
        </div>
        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => (
            <Link key={item.href} href={item.href} data-testid={`nav-${item.label.toLowerCase()}`}>
              <span
                onMouseEnter={item.href === "/world" ? warmWorld : undefined}
                onFocus={item.href === "/world" ? warmWorld : undefined}
                className={cn(
                  "flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors cursor-pointer",
                  location === item.href
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                )}
              >
                <item.icon className="w-4 h-4" />
                {item.label}
              </span>
            </Link>
          ))}
        </nav>
      </aside>
      <main className="flex-1 flex flex-col h-screen overflow-hidden">
        <div className="flex-1 overflow-y-auto p-8 relative">
          <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/dark-matter.png')] opacity-10 pointer-events-none" />
          <div className="max-w-5xl mx-auto relative z-10">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
