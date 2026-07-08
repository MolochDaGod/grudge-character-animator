import { useEffect, useState } from "react";
import {
  CAMERA_MODES,
  GAME_ACTIONS,
  GAME_ACTION_BY_ID,
  ACTION_BARS,
  bindingFor,
  type CameraMode,
  type ActionCategory,
} from "@workspace/game-content";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useBindingsStore } from "@/state/bindingsStore";
import { HotkeyBoard } from "@/components/controller/HotkeyBoard";
import {
  effectiveKey,
  isOverridden,
  buildCodeToActions,
  keyboardConflicts,
  keyLabel,
  padName,
} from "@/lib/hotkeys";
import { Keyboard, X, AlertTriangle, CircleSlash, RotateCcw } from "lucide-react";

const CATEGORIES: ActionCategory[] = [
  "movement", "combat", "skill", "harvest", "interaction", "camera", "rts", "ui",
];

export function HotkeyModeEditor({ mode }: { mode: CameraMode }) {
  const [arming, setArming] = useState<string | null>(null);

  const overrides = useBindingsStore((s) => s.overrides);
  const setBinding = useBindingsStore((s) => s.setBinding);
  const clearBinding = useBindingsStore((s) => s.clearBinding);
  const resetMode = useBindingsStore((s) => s.resetMode);

  const modeOverrides = overrides[mode];
  const codeToActions = buildCodeToActions(modeOverrides, mode);
  const conflicts = keyboardConflicts(codeToActions);
  const activeBars = ACTION_BARS.filter((b) => b.modes.includes(mode));

  const commit = (code: string | null) => {
    if (!arming) return;
    setBinding(mode, arming, code);
    setArming(null);
  };

  useEffect(() => {
    if (!arming) return;
    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === "Escape") {
        setArming(null);
        return;
      }
      setBinding(mode, arming, e.code);
      setArming(null);
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [arming, mode, setBinding]);

  const armingLabel = arming ? GAME_ACTION_BY_ID[arming]?.label ?? arming : null;
  const modeMeta = CAMERA_MODES.find((m) => m.id === mode);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Card className="flex-1 min-w-[240px] bg-card border-l-4 border-l-primary">
          <CardContent className="p-4">
            <p className="text-foreground/90">{modeMeta?.description}</p>
          </CardContent>
        </Card>
        <Button variant="outline" size="sm" onClick={() => { setArming(null); resetMode(mode); }}>
          <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Reset {modeMeta?.label}
        </Button>
      </div>

      {arming && (
        <div className="sticky top-2 z-10 flex items-center justify-between gap-4 rounded-lg border border-primary bg-primary/15 px-4 py-3 shadow-lg">
          <div className="flex items-center gap-2 text-sm">
            <Keyboard className="h-4 w-4 text-primary" />
            <span>
              Press any key, or click a key / mouse button below, to bind{" "}
              <span className="font-semibold text-primary">{armingLabel}</span>…
            </span>
          </div>
          <Button variant="ghost" size="sm" onClick={() => setArming(null)}>
            <X className="mr-1 h-3.5 w-3.5" /> Cancel (Esc)
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="bg-card lg:col-span-7">
          <CardContent className="space-y-4 p-5">
            <div>
              <div className="text-sm font-semibold">Keyboard</div>
              <div className="text-xs text-muted-foreground">
                {arming ? "Click any key to assign it." : "Bound actions are highlighted."}
              </div>
            </div>
            <HotkeyBoard
              codeToActions={codeToActions}
              conflicts={conflicts}
              arming={!!arming}
              onPick={(code) => commit(code)}
            />
          </CardContent>
        </Card>

        <div className="space-y-6 lg:col-span-5">
          {CATEGORIES.map((cat) => {
            const actions = GAME_ACTIONS.filter((a) => a.category === cat);
            if (actions.length === 0) return null;
            return (
              <section key={cat} className="space-y-2">
                <h2 className="text-lg font-serif font-bold capitalize text-foreground">{cat}</h2>
                <div className="overflow-hidden rounded-md border border-border bg-card">
                  {actions.map((action) => {
                    const code = effectiveKey(modeOverrides, mode, action.id);
                    const overridden = isOverridden(modeOverrides, action.id);
                    const conflicted = code ? conflicts.has(code) : false;
                    const pad = padName(bindingFor(mode, action.id)?.pad ?? null);
                    const isArming = arming === action.id;
                    return (
                      <div
                        key={action.id}
                        className={cn(
                          "flex items-center justify-between gap-3 border-b border-border px-3 py-2 last:border-b-0",
                          isArming && "bg-primary/10",
                        )}
                      >
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium text-foreground">{action.label}</div>
                          <div className="truncate text-xs text-muted-foreground">{action.description}</div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          {conflicted && <AlertTriangle className="h-3.5 w-3.5 text-red-400" />}
                          <button
                            type="button"
                            onClick={() => setArming(isArming ? null : action.id)}
                            title="Rebind"
                            className={cn(
                              "min-w-[58px] rounded border px-2 py-1 font-mono text-xs transition-colors",
                              isArming
                                ? "border-primary bg-primary/20 text-primary"
                                : overridden
                                  ? "border-primary/50 bg-primary/10 text-primary"
                                  : conflicted
                                    ? "border-red-500/60 bg-red-500/10 text-red-300"
                                    : "border-border bg-black/40 text-foreground hover:border-primary/60",
                            )}
                          >
                            {isArming ? "Press…" : keyLabel(code)}
                          </button>
                          {pad && (
                            <Badge variant="outline" className="hidden bg-accent/40 font-mono text-[10px] sm:inline-flex">
                              {pad}
                            </Badge>
                          )}
                          <button
                            type="button"
                            onClick={() => setBinding(mode, action.id, null)}
                            title="Unbind"
                            className="rounded p-1 text-muted-foreground hover:text-red-400"
                          >
                            <CircleSlash className="h-3.5 w-3.5" />
                          </button>
                          {overridden && (
                            <button
                              type="button"
                              onClick={() => clearBinding(mode, action.id)}
                              title="Reset to default"
                              className="rounded p-1 text-muted-foreground hover:text-primary"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </div>

      <div className="space-y-4">
        <h2 className="border-b border-border pb-2 text-2xl font-serif font-bold">Active Action Bars</h2>
        <div className="flex flex-wrap gap-4">
          {activeBars.map((bar) => (
            <Card key={bar.id} className="min-w-[220px] bg-card">
              <CardContent className="p-4">
                <h3 className="mb-2 font-bold text-primary">{bar.label}</h3>
                <div className="flex flex-col gap-1">
                  {bar.slots.map((s) => {
                    const code = effectiveKey(modeOverrides, mode, s);
                    return (
                      <div key={s} className="flex items-center justify-between gap-3 text-xs">
                        <span className="text-muted-foreground">{GAME_ACTION_BY_ID[s]?.label ?? s}</span>
                        <kbd className="rounded border border-border bg-black/40 px-1.5 py-0.5 font-mono text-foreground">
                          {keyLabel(code)}
                        </kbd>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          ))}
          {activeBars.length === 0 && (
            <p className="text-sm text-muted-foreground">No action bars in this mode.</p>
          )}
        </div>
      </div>
    </div>
  );
}