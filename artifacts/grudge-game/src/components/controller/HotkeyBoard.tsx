import { GAME_ACTION_BY_ID } from "@workspace/game-content";
import { cn } from "@/lib/utils";
import {
  KEYBOARD_ROWS,
  ARROW_KEYS,
  MOUSE_BUTTONS,
  isReservedCode,
  type KeyCap,
} from "@/lib/hotkeys";
import { AlertTriangle } from "lucide-react";

interface BoardProps {
  /** code -> actionIds bound to it in the active mode. */
  codeToActions: Record<string, string[]>;
  /** Keyboard codes currently in conflict (>1 action). */
  conflicts: Set<string>;
  /** True while an action is armed and waiting for a key/mouse pick. */
  arming: boolean;
  onPick: (code: string) => void;
}

function actionsTitle(ids: string[]): string {
  if (!ids.length) return "Unbound";
  return ids.map((id) => GAME_ACTION_BY_ID[id]?.label ?? id).join(", ");
}

function Cap({
  cap, codeToActions, conflicts, arming, onPick, minH = 46,
}: BoardProps & { cap: KeyCap; minH?: number }) {
  const ids = codeToActions[cap.code] ?? [];
  const bound = ids.length > 0;
  const conflict = conflicts.has(cap.code);
  const reserved = isReservedCode(cap.code);
  const primaryLabel = bound ? GAME_ACTION_BY_ID[ids[0]]?.label ?? ids[0] : null;

  return (
    <button
      type="button"
      title={actionsTitle(ids)}
      onClick={() => onPick(cap.code)}
      style={{ gridColumn: `span ${cap.span}`, minHeight: minH }}
      className={cn(
        "flex flex-col items-center justify-center gap-0.5 rounded-md border px-1 py-1 text-center transition-colors",
        bound ? "border-primary/50 bg-primary/10" : "border-border bg-black/30",
        reserved && !bound && "border-amber-600/40",
        conflict && "border-red-500 bg-red-500/15",
        arming
          ? "cursor-pointer hover:border-primary hover:bg-primary/25"
          : "cursor-default",
      )}
    >
      <span className="font-mono text-[10px] leading-none text-foreground/80">{cap.label}</span>
      {primaryLabel && (
        <span className="w-full truncate text-[9px] leading-tight text-primary">
          {ids.length > 1 ? `${primaryLabel} +${ids.length - 1}` : primaryLabel}
        </span>
      )}
    </button>
  );
}

/** A full visual keyboard + arrow cluster + mouse buttons for the configurator. */
export function HotkeyBoard(props: BoardProps) {
  const hasConflict = props.conflicts.size > 0;

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        {KEYBOARD_ROWS.map((row, ri) => (
          <div
            key={ri}
            className="grid gap-1"
            style={{ gridTemplateColumns: "repeat(15, minmax(0, 1fr))" }}
          >
            {row.map((cap) => (
              <Cap key={cap.code} cap={cap} {...props} />
            ))}
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="mb-1 text-[11px] text-muted-foreground">Arrow keys</div>
          <div className="grid grid-cols-4 gap-1" style={{ width: 200 }}>
            {ARROW_KEYS.map((cap) => (
              <Cap key={cap.code} cap={{ ...cap, span: 1 }} {...props} />
            ))}
          </div>
        </div>
        <p className="text-[11px] text-muted-foreground">
          Movement uses <span className="font-mono text-foreground/70">WASD</span> /
          arrows (fixed in the world driver).
        </p>
      </div>

      <div>
        <div className="mb-2 text-sm font-semibold">Mouse Buttons</div>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {MOUSE_BUTTONS.map((m) => {
            const ids = props.codeToActions[m.code] ?? [];
            const bound = ids.length > 0;
            return (
              <button
                key={m.code}
                type="button"
                title={actionsTitle(ids)}
                onClick={() => props.onPick(m.code)}
                className={cn(
                  "flex flex-col items-center justify-center gap-0.5 rounded-lg border px-2 py-3 text-center transition-colors",
                  bound ? "border-primary/50 bg-primary/10" : "border-border bg-black/30",
                  props.arming
                    ? "cursor-pointer hover:border-primary hover:bg-primary/25"
                    : "cursor-default",
                )}
              >
                <span className="text-sm font-semibold text-foreground/90">{m.label}</span>
                <span className="text-[10px] text-muted-foreground">{m.sub}</span>
                {bound && (
                  <span className="w-full truncate text-[10px] text-primary">
                    {GAME_ACTION_BY_ID[ids[0]]?.label}
                    {ids.length > 1 ? ` +${ids.length - 1}` : ""}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {hasConflict && (
        <div className="flex items-center gap-2 rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>
            Keys highlighted in red are bound to more than one action in this mode.
          </span>
        </div>
      )}
    </div>
  );
}
