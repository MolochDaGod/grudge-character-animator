import { useEffect, useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Footprints,
  Link2,
  Play,
  RotateCcw,
  X,
} from "lucide-react";
import {
  ANIM_LIBRARY_BAKED,
  LOCO_BEHAVIOR_GROUPS,
  defaultBakedForBehavior,
  locoBehaviorDef,
  type LocoBehaviorId,
} from "@workspace/game-content";
import {
  animBindings,
  animBindingsRev,
  resolveLocoBehavior,
  setBehaviorBinding,
  resetBehaviorBindings,
} from "./animBindings";
import { requestPreview } from "./worldStore";

function clipLabelFor(rel: string | undefined): string {
  if (!rel) return "— no asset —";
  const hit = ANIM_LIBRARY_BAKED.find((a) => a.baked === rel);
  return hit?.label ?? rel.split("/").pop() ?? rel;
}

export function LocoBindingsPanel() {
  const [open, setOpen] = useState(true);
  const [rev, setRev] = useState(animBindingsRev.token);
  const [picking, setPicking] = useState<LocoBehaviorId | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (animBindingsRev.token !== rev) setRev(animBindingsRev.token);
    }, 200);
    return () => window.clearInterval(id);
  }, [rev]);

  const bakedOptions = useMemo(
    () => [...ANIM_LIBRARY_BAKED].sort((a, b) => (a.label ?? a.key).localeCompare(b.label ?? b.key)),
    [],
  );

  const pickClip = (id: LocoBehaviorId, rel: string) => {
    setBehaviorBinding(id, rel);
    setPicking(null);
    const def = locoBehaviorDef(id);
    requestPreview(rel, def?.loop ?? false);
  };

  return (
    <div className="rounded-lg border border-white/10 bg-black/55 backdrop-blur">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-xs font-semibold uppercase tracking-widest text-white/60 hover:text-white/90"
      >
        <span className="flex items-center gap-1.5">
          <Footprints className="h-3.5 w-3.5 text-sky-300" />
          Loco Behaviors
        </span>
        {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
      </button>
      {open && (
        <div className="max-h-[62vh] space-y-2 overflow-y-auto px-3 pb-3">
          <p className="text-[10px] leading-relaxed text-white/45">
            Assign baked clips to standard movement behaviors. Overrides persist in localStorage and
            drive the live character immediately.
          </p>
          <button
            type="button"
            onClick={() => resetBehaviorBindings()}
            className="flex w-full items-center justify-center gap-1.5 rounded-md border border-white/15 bg-black/40 px-2 py-1.5 text-[10px] font-medium text-white/70 hover:bg-white/10"
          >
            <RotateCcw className="h-3 w-3" />
            Reset all to catalog defaults
          </button>

          {LOCO_BEHAVIOR_GROUPS.map((group) => (
            <div key={group.id}>
              <div className="mb-1 mt-1 text-[10px] font-semibold uppercase tracking-widest text-sky-200/50">
                {group.label}
              </div>
              <div className="space-y-1">
                {group.behaviors.map((b) => {
                  const effective = resolveLocoBehavior(b.id);
                  const overridden = animBindings.behaviors[b.id] !== null;
                  const isPicking = picking === b.id;
                  return (
                    <div
                      key={b.id}
                      className="rounded-md border border-white/10 bg-white/[0.03] px-2 py-1.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] font-medium text-white/85">{b.label}</div>
                          <div className="truncate text-[10px] text-white/40" title={b.hint}>
                            {overridden ? (
                              <span className="text-sky-200/80">{clipLabelFor(effective)}</span>
                            ) : (
                              <span>{clipLabelFor(effective ?? defaultBakedForBehavior(b.id))}</span>
                            )}
                          </div>
                        </div>
                        <div className="flex shrink-0 gap-0.5">
                          {effective && (
                            <button
                              type="button"
                              title="Preview"
                              onClick={() => requestPreview(effective, b.loop)}
                              className="flex h-6 w-6 items-center justify-center rounded border border-white/15 bg-black/40 text-white/60 hover:bg-white/15"
                            >
                              <Play className="h-3 w-3" />
                            </button>
                          )}
                          <button
                            type="button"
                            title="Choose clip"
                            onClick={() => setPicking(isPicking ? null : b.id)}
                            className={
                              "flex h-6 w-6 items-center justify-center rounded border transition-colors " +
                              (isPicking
                                ? "border-sky-400 bg-sky-500/25 text-sky-100"
                                : "border-white/15 bg-black/40 text-white/55 hover:bg-white/15")
                            }
                          >
                            <Link2 className="h-3 w-3" />
                          </button>
                          {overridden && (
                            <button
                              type="button"
                              title="Clear override"
                              onClick={() => setBehaviorBinding(b.id, null)}
                              className="flex h-6 w-6 items-center justify-center rounded border border-white/15 bg-black/40 text-white/55 hover:bg-white/15"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </div>
                      {isPicking && (
                        <div className="mt-1.5 max-h-28 space-y-0.5 overflow-y-auto border-t border-white/10 pt-1.5">
                          {bakedOptions.map((a) => (
                            <button
                              key={a.key}
                              type="button"
                              onClick={() => pickClip(b.id, a.baked as string)}
                              className="flex w-full truncate rounded px-1.5 py-0.5 text-left text-[10px] text-white/75 hover:bg-white/10"
                            >
                              {a.label ?? a.key}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}