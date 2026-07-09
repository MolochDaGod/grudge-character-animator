import { useState, useSyncExternalStore } from "react";
import { ChevronDown, ChevronUp, Sparkles, X } from "lucide-react";
import {
  VFX_CATALOG,
  vfxCatalogById,
  type VfxCatalogEntry,
  type VfxDeployTarget,
} from "@workspace/game-content";
import {
  clearDeployedPersistent,
  deployCatalogEffect,
} from "./fantasyVfx";
import {
  getEffectLibraryDeployedCount,
  getEffectLibraryPendingId,
  setEffectLibraryPending,
  subscribeEffectLibrary,
} from "./worldStore";

const DEPLOY_TARGETS: { key: VfxDeployTarget; label: string }[] = [
  { key: "auto", label: "Auto" },
  { key: "caster", label: "Caster" },
  { key: "dummy", label: "Dummy" },
  { key: "point", label: "Click" },
];

function kindLabel(entry: VfxCatalogEntry): string {
  return `${entry.category} · ${entry.kind}`;
}

export function EffectLibraryPanel() {
  const [open, setOpen] = useState(true);
  const [deployTarget, setDeployTarget] = useState<VfxDeployTarget>("auto");

  const deployedCount = useSyncExternalStore(
    subscribeEffectLibrary,
    getEffectLibraryDeployedCount,
  );
  const pendingId = useSyncExternalStore(
    subscribeEffectLibrary,
    getEffectLibraryPendingId,
  );
  const pendingEntry = pendingId ? vfxCatalogById(pendingId) : null;

  const deploy = (entry: VfxCatalogEntry) => {
    if (deployTarget === "point") {
      setEffectLibraryPending(entry.id);
      return;
    }
    deployCatalogEffect(entry.id, deployTarget);
  };

  const clearDeployed = () => {
    clearDeployedPersistent();
  };

  return (
    <div className="rounded-lg border border-white/10 bg-black/55 backdrop-blur">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-xs font-semibold uppercase tracking-widest text-white/60 hover:text-white/90"
      >
        <span className="flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5" />
          Effect Library
        </span>
        {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
      </button>

      {open && (
        <div className="space-y-3 border-t border-white/10 px-3 py-3 text-xs text-white/80">
          <p className="text-white/50">
            Deploy catalogued <code className="text-violet-300">.3dfx</code> effects into the live
            scene. Weapon and class skills auto-bind to these profiles in production.
          </p>

          <div>
            <div className="mb-1.5 font-semibold uppercase tracking-wider text-white/45">
              Deploy target
            </div>
            <div className="flex flex-wrap gap-1.5">
              {DEPLOY_TARGETS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => {
                    setDeployTarget(t.key);
                    setEffectLibraryPending(null);
                  }}
                  className={`rounded-full border px-2.5 py-1 text-[11px] transition ${
                    deployTarget === t.key
                      ? "border-violet-400/60 bg-violet-500/20 text-white"
                      : "border-white/15 text-white/55 hover:border-white/30"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            {deployTarget === "point" && (
              <p className="mt-2 text-[11px] text-white/45">
                {pendingEntry
                  ? `Now click a target: the caster or dummy to attach "${pendingEntry.name}" to it, or the floor to drop it at that spot.`
                  : "Pick an effect below, then click the caster, the dummy, or the floor to deploy it there."}
              </p>
            )}
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-white/45">
              Catalog · {VFX_CATALOG.length}
            </span>
            <button
              type="button"
              onClick={clearDeployed}
              className="rounded border border-white/15 px-2 py-1 text-[11px] text-white/60 hover:border-white/30"
              title="Stop any active hand/aura effects and reset deploy count"
            >
              Clear active ({deployedCount})
            </button>
          </div>

          <ul className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
            {VFX_CATALOG.map((entry) => (
              <li
                key={entry.id}
                className="flex items-center justify-between gap-2 rounded border border-white/10 bg-white/5 px-2 py-1.5"
              >
                <div className="min-w-0">
                  <div className="truncate font-medium text-white/90">{entry.name}</div>
                  <div className="truncate text-[10px] text-white/40">{kindLabel(entry)}</div>
                </div>
                <button
                  type="button"
                  onClick={() => deploy(entry)}
                  className="shrink-0 rounded bg-violet-600/80 px-2 py-1 text-[11px] font-medium text-white hover:bg-violet-500"
                >
                  Deploy
                </button>
              </li>
            ))}
          </ul>

          {pendingEntry && (
            <div className="flex items-center justify-between rounded border border-amber-500/30 bg-amber-500/10 px-2 py-1.5 text-[11px]">
              <span>Pending: {pendingEntry.name}</span>
              <button
                type="button"
                onClick={() => setEffectLibraryPending(null)}
                aria-label="Cancel"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}