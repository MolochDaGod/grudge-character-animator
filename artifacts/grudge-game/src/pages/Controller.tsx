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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { useBindingsStore } from "@/state/bindingsStore";
import { HotkeyBoard } from "@/components/controller/HotkeyBoard";
import {
  effectiveKey,
  isOverridden,
  isReservedCode,
  buildCodeToActions,
  keyboardConflicts,
  keyLabel,
  padName,
} from "@/lib/hotkeys";
import {
  Download, RotateCcw, Keyboard, X, AlertTriangle, CircleSlash,
} from "lucide-react";

const CATEGORIES: ActionCategory[] = [
  "movement", "combat", "skill", "harvest", "interaction", "camera", "rts", "ui",
];

function downloadConfig(overrides: ReturnType<typeof useBindingsStore.getState>["overrides"]) {
  const bindings = CAMERA_MODES.reduce<Record<string, unknown>>((acc, m) => {
    acc[m.id] = GAME_ACTIONS.map((a) => ({
      action: a.id,
      label: a.label,
      key: effectiveKey(overrides[m.id], m.id, a.id),
      gamepad: padName(bindingFor(m.id, a.id)?.pad ?? null),
      custom: isOverridden(overrides[m.id], a.id),
    }));
    return acc;
  }, {});
  const blob = new Blob(
    [JSON.stringify({ game: "GRUDGE", kind: "hotkeys", version: 1, generatedAt: new Date().toISOString(), bindings }, null, 2)],
    { type: "application/json" },
  );
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "grudge-hotkeys.json";
  a.click();
  URL.revokeObjectURL(url);
}

export default function Controller() {
  const [mode, setMode] = useState<CameraMode>("action");
  const [arming, setArming] = useState<string | null>(null);

  const overrides = useBindingsStore((s) => s.overrides);
  const setBinding = useBindingsStore((s) => s.setBinding);
  const clearBinding = useBindingsStore((s) => s.clearBinding);
  const resetMode = useBindingsStore((s) => s.resetMode);
  const resetAll = useBindingsStore((s) => s.resetAll);

  const modeOverrides = overrides[mode];
  const codeToActions = buildCodeToActions(modeOverrides, mode);
  const conflicts = keyboardConflicts(codeToActions);
  const activeBars = ACTION_BARS.filter((b) => b.modes.includes(mode));

  // Commit a captured code to the armed action, then disarm.
  const commit = (code: string | null) => {
    if (!arming) return;
    setBinding(mode, arming, code);
    setArming(null);
  };

  // While armed, the next KEY press becomes the new binding (Esc cancels). Key
  // presses are swallowed (capture phase) so nothing else on the page reacts
  // mid-capture. Mouse buttons are bound by CLICKING the on-screen key/mouse
  // targets (board `onPick` -> commit) rather than a global mousedown capture —
  // a global capture-phase mousedown would fire before the board's onClick and
  // hijack the click, binding the mouse button instead of the clicked key.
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

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-4xl font-serif font-bold text-foreground">Controller & Hotkeys</h1>
          <p className="mt-2 text-muted-foreground">
            Remap any action — click <span className="text-primary">Rebind</span> then press a key or
            mouse button. Settings save automatically per camera mode.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select value={mode} onValueChange={(v) => { setArming(null); setMode(v as CameraMode); }}>
            <SelectTrigger className="w-[160px] bg-card">
              <SelectValue placeholder="Select mode" />
            </SelectTrigger>
            <SelectContent>
              {CAMERA_MODES.map((m) => (
                <SelectItem key={m.id} value={m.id}>{m.label} Mode</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" onClick={() => resetMode(mode)}>
            <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Reset Mode
          </Button>
          <Button variant="outline" size="sm" onClick={() => resetAll()}>
            <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> Reset All
          </Button>
          <Button size="sm" onClick={() => downloadConfig(overrides)}>
            <Download className="mr-1.5 h-3.5 w-3.5" /> Export Config
          </Button>
        </div>
      </header>

      <Card className="bg-card border-l-4 border-l-primary">
        <CardContent className="p-4">
          <p className="text-foreground/90">{CAMERA_MODES.find((m) => m.id === mode)?.description}</p>
        </CardContent>
      </Card>

      {arming && (
        <div className="sticky top-2 z-10 flex items-center justify-between gap-4 rounded-lg border border-primary bg-primary/15 px-4 py-3 shadow-lg">
          <div className="flex items-center gap-2 text-sm">
            <Keyboard className="h-4 w-4 text-primary" />
            <span>
              Press any key, or click a key / mouse button below, to bind <span className="font-semibold text-primary">{armingLabel}</span>…
            </span>
          </div>
          <Button variant="ghost" size="sm" onClick={() => setArming(null)}>
            <X className="mr-1 h-3.5 w-3.5" /> Cancel (Esc)
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Visual board */}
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

        {/* Action list */}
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
                    const reserved = isReservedCode(code);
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
                          {reserved && !conflicted && (
                            <span title="Digit 1-9 are reserved for emotes globally">
                              <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
                            </span>
                          )}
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
                          {pad && <Badge variant="outline" className="hidden bg-accent/40 font-mono text-[10px] sm:inline-flex">{pad}</Badge>}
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

      {/* Active action bars reference */}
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
                        <kbd className="rounded border border-border bg-black/40 px-1.5 py-0.5 font-mono text-foreground">{keyLabel(code)}</kbd>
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
