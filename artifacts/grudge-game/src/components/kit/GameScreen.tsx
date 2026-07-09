import React from "react";
import { Link } from "wouter";
import { ArrowLeft } from "lucide-react";


/** Fullscreen dark-fantasy stage used by the kit-skinned game screens. */
export function GameScreen({
  title,
  children,
  className = "",
}: {
  title?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`kit-stage flex flex-col text-foreground ${className}`}>
      <div className="relative z-10 flex items-center justify-between px-5 py-3">
        <Link
          href="/"
          className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground transition hover:text-amber-200"
        >
          <ArrowLeft className="h-4 w-4" /> Codex
        </Link>
        {title && (
          <h1 className="kit-title-glow font-serif text-lg font-bold uppercase tracking-[0.3em]">
            {title}
          </h1>
        )}
        <span className="w-16" />
      </div>
      <div className="relative z-10 flex-1">{children}</div>
    </div>
  );
}
