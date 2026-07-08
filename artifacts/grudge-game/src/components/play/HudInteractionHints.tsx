import { useCallback, useState, type ReactNode } from "react";
import type { PlayHudMode } from "@/lib/playHudMode";
import { areHudHintsDismissed, dismissHudHints } from "@/lib/hudHints";
import "@/styles/hudHints.css";

export interface HudInteractionHintsProps {
  mode: PlayHudMode;
  allyBookActive?: boolean;
}

function HintKey({ children }: { children: ReactNode }) {
  return <span className="hud-hint-kbd">{children}</span>;
}

export function HudInteractionHints({ mode, allyBookActive }: HudInteractionHintsProps) {
  const [dismissed, setDismissed] = useState(() => areHudHintsDismissed());

  const dismiss = useCallback(() => {
    dismissHudHints();
    setDismissed(true);
  }, []);

  if (dismissed || mode === "rts") return null;

  const harvest = mode === "harvest";

  return (
    <div className="hud-hint-bar" role="status" aria-live="polite">
      {harvest ? (
        <>
          <span>Hold tool chip or</span>
          <HintKey>R</HintKey>
          <span>to switch tools</span>
          {allyBookActive && (
            <>
              <span className="hud-hint-sep">·</span>
              <span>Hold slot</span>
              <HintKey>1</HintKey>
              <span>for ally commands</span>
            </>
          )}
        </>
      ) : (
        <>
          <span>Hold slots</span>
          <HintKey>6</HintKey>
          <HintKey>7</HintKey>
          <span>to pick consumables</span>
        </>
      )}
      <span className="hud-hint-sep">·</span>
      <span>gBux wallet top-right</span>
      <button type="button" className="hud-hint-dismiss" onClick={dismiss} aria-label="Dismiss hints">
        Got it
      </button>
    </div>
  );
}