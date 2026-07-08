import type { ReactNode } from "react";
import { StudioWorkspaceNav } from "./StudioWorkspaceNav";

/** Standard page wrapper for non-viewer studio routes (Foundry, Roster, Admin, …). */
export function StudioPageChrome({
  title,
  subtitle,
  children,
  actions,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="min-h-screen w-full bg-slate-950 text-slate-100 flex flex-col">
      <StudioWorkspaceNav />
      <header className="relative rpg-panel border-b border-amber-500/25">
        <div className="pointer-events-none absolute bottom-0 left-0 right-0 h-px rpg-rule" />
        <div className="max-w-6xl mx-auto flex items-center justify-between px-5 py-3 gap-4">
          <div className="flex flex-col leading-none">
            <span className="font-display font-extrabold text-ember-glow tracking-[0.2em] text-lg">
              {title}
            </span>
            <span className="text-[10px] uppercase tracking-[0.32em] text-amber-200/60">
              {subtitle}
            </span>
          </div>
          {actions}
        </div>
      </header>
      {children}
    </div>
  );
}