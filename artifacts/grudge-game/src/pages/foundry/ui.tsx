import React from "react";

/* Small kit-styled building blocks shared across the reskinned Foundry pages.
 * They match the dark-fantasy look used by the Character window (amber accents,
 * black/30 cards, amber-900 borders) so the Foundry feels native to the game. */

export function Card({
  title,
  right,
  className = "",
  bodyClassName = "",
  children,
}: {
  title?: React.ReactNode;
  right?: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`rounded-lg border border-amber-900/30 bg-black/30 p-4 ${className}`}>
      {(title !== undefined || right !== undefined) && (
        <div className="mb-3 flex items-center justify-between gap-2">
          {title !== undefined && (
            <span className="text-[11px] font-bold uppercase tracking-widest text-amber-200/90">
              {title}
            </span>
          )}
          {right}
        </div>
      )}
      <div className={bodyClassName}>{children}</div>
    </div>
  );
}

export function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`rounded border px-2 py-0.5 text-[10px] uppercase tracking-wide transition ${
        active
          ? "border-amber-600/60 bg-amber-500/15 text-amber-200"
          : "border-amber-900/30 text-muted-foreground hover:text-amber-100"
      }`}
    >
      {children}
    </button>
  );
}

export function StatCard({ value, label }: { value: React.ReactNode; label: string }) {
  return (
    <div className="rounded-md border border-amber-900/30 bg-black/40 px-3 py-2.5 text-center">
      <div className="font-mono text-xl font-bold text-amber-300">{value}</div>
      <div className="mt-0.5 text-[9px] uppercase tracking-widest text-muted-foreground">{label}</div>
    </div>
  );
}

export function XpBar({ value, color }: { value: number; color: string }) {
  return (
    <div className="mt-2 h-2 overflow-hidden rounded-full bg-black/50 ring-1 ring-black/40">
      <div
        className="h-full rounded-full transition-[width] duration-300"
        style={{ width: `${Math.min(100, Math.max(0, value))}%`, background: color }}
      />
    </div>
  );
}
