import { useEffect, useSyncExternalStore, type RefObject } from "react";
import {
  aim,
  playerPos,
  softLock,
  softLockTargetPos,
  subscribeCombatHud,
  subscribeSoftLock,
} from "./worldStore";
import "./combatHud.css";

function useCombatSnapshot() {
  return useSyncExternalStore(
    (cb) => {
      const u1 = subscribeCombatHud(cb);
      const u2 = subscribeSoftLock(cb);
      return () => {
        u1();
        u2();
      };
    },
    () => ({
      focus: aim.focusEnabled,
      hitMarker: aim.hitMarker,
      lockActive: softLock.active,
      lockId: softLock.targetId,
      token: aim.token + softLock.token,
    }),
    () => ({
      focus: false,
      hitMarker: 0,
      lockActive: false,
      lockId: null,
      token: 0,
    }),
  );
}

function rangeStateForLock(): "none" | "optimal" | "far" | "close" {
  const lock = softLockTargetPos();
  if (!lock) return "none";
  const dist = Math.hypot(lock.x - playerPos.x, lock.z - playerPos.z);
  if (dist < 2.2) return "close";
  if (dist > 14) return "far";
  return "optimal";
}

/** Danger Room screen crosshair + focus badge — mirrors island3d DangerRoomHud. */
export function CombatHud({ canvasRef }: { canvasRef?: RefObject<HTMLCanvasElement | null> }) {
  const snap = useCombatSnapshot();
  const showCrosshair = snap.focus || snap.lockActive;
  const range = rangeStateForLock();
  const gap = snap.focus ? 2 : 0;
  const color = snap.lockActive ? "var(--ch-hostile)" : "var(--ch-neutral)";

  useEffect(() => {
    const el = canvasRef?.current;
    if (!el) return;
    el.classList.toggle("world-combat-cursor", snap.focus);
    return () => el.classList.remove("world-combat-cursor");
  }, [canvasRef, snap.focus]);

  if (!showCrosshair && !snap.lockActive) return null;

  return (
    <div className="combat-hud-root pointer-events-none absolute inset-0 z-30">
      {snap.focus && <div className="combat-focus-badge">◎ Hard Focus — Strafe Lock</div>}

      {showCrosshair && (
        <div
          className="combat-crosshair"
          style={{ ["--ch-gap" as string]: `${gap}px`, ["--ch-color" as string]: color }}
          aria-hidden
        >
          {range !== "none" && (
            <span className={`combat-ch-range combat-ch-range-${range}`} />
          )}
          <span className="combat-ch-dot" />
          <span className="combat-ch-line combat-ch-top" />
          <span className="combat-ch-line combat-ch-bottom" />
          <span className="combat-ch-line combat-ch-left" />
          <span className="combat-ch-line combat-ch-right" />
          {snap.hitMarker > 0 && (
            <span key={snap.hitMarker} className="combat-ch-hit">
              <span className="combat-ch-hit-line combat-ch-hit-tl" />
              <span className="combat-ch-hit-line combat-ch-hit-tr" />
              <span className="combat-ch-hit-line combat-ch-hit-bl" />
              <span className="combat-ch-hit-line combat-ch-hit-br" />
            </span>
          )}
        </div>
      )}

      {snap.lockActive && !snap.focus && (
        <div className="combat-target-hint">
          Target locked — Tab cycle · RMB tap hard focus · LMB attack in focus
        </div>
      )}
    </div>
  );
}