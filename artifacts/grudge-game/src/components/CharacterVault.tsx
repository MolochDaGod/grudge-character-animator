import { useState } from "react";
import { Cloud, CloudOff, Save, FolderOpen, Trash2, Loader2, Database, HardDrive } from "lucide-react";
import { useAuthStore } from "@/state/authStore";
import { useRoster, usePlayerSave, type BaseStoreSource } from "@/lib/characterBase";
import { toast } from "@/hooks/use-toast";

/**
 * Character base-store surface (Task #1 / T006). Reads the roster baseline
 * through the API (durable override, static fallback) and lets the player save /
 * load / delete a single character slot to the backend, scoped to their account
 * (guest code when signed out) with a localStorage fallback.
 */
export function CharacterVault({
  name,
  spec,
  onLoad,
}: {
  name: string;
  spec: Record<string, unknown>;
  onLoad: (spec: Record<string, unknown>) => void;
}) {
  const accountGid = useAuthStore((s) => s.accountGid);
  const saveId = `${accountGid}:character`;
  const { heroes, source: rosterSource } = useRoster();
  const { save, source: saveSource, isSaving, persist, remove } = usePlayerSave(saveId);
  const [busy, setBusy] = useState<null | "load" | "delete">(null);

  const onSave = async () => {
    const result = await persist({ name, spec });
    toast({ title: "Character saved", description: `${result.name} · slot ${saveId}` });
  };
  const onLoadClick = () => {
    if (!save) return;
    setBusy("load");
    onLoad(save.spec as Record<string, unknown>);
    setBusy(null);
    toast({ title: "Character loaded", description: save.name });
  };
  const onDelete = async () => {
    setBusy("delete");
    await remove();
    setBusy(null);
    toast({ title: "Saved character cleared" });
  };

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-900/30 bg-black/30 px-4 py-3">
      <div className="flex items-center gap-3">
        <SourceBadge source={rosterSource} kind="roster" count={heroes.length} />
        <SourceBadge source={save ? saveSource : null} kind="save" />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {save?.updatedAt && (
          <span className="text-[10px] text-muted-foreground">
            Saved {new Date(save.updatedAt).toLocaleString()}
          </span>
        )}
        <button
          onClick={onSave}
          disabled={isSaving}
          className="flex items-center gap-1.5 rounded border border-amber-900/40 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-amber-200 transition hover:bg-amber-500/15 disabled:opacity-50"
        >
          {isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
          Save build
        </button>
        <button
          onClick={onLoadClick}
          disabled={!save || busy === "load"}
          className="flex items-center gap-1.5 rounded border border-amber-900/40 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-amber-200 transition hover:bg-amber-500/15 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <FolderOpen className="h-3.5 w-3.5" /> Load
        </button>
        <button
          onClick={onDelete}
          disabled={!save || busy === "delete"}
          className="flex items-center gap-1.5 rounded border border-red-900/40 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-red-300/90 transition hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {busy === "delete" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
          Clear
        </button>
      </div>
    </div>
  );
}

function SourceBadge({
  source,
  kind,
  count,
}: {
  source: BaseStoreSource | null;
  kind: "roster" | "save";
  count?: number;
}) {
  if (kind === "roster") {
    const backend = source === "backend";
    const Icon = backend ? Database : HardDrive;
    return (
      <span className="flex items-center gap-1.5 text-[10px] uppercase tracking-wide text-muted-foreground">
        <Icon className="h-3.5 w-3.5 text-amber-200/80" />
        Roster {count} · {backend ? "backend" : "baseline"}
      </span>
    );
  }
  const Icon = source === "backend" ? Cloud : CloudOff;
  return (
    <span className="flex items-center gap-1.5 text-[10px] uppercase tracking-wide text-muted-foreground">
      <Icon className="h-3.5 w-3.5 text-amber-200/80" />
      {source === "backend" ? "Cloud save" : source === "baseline" ? "Local save" : "No save"}
    </span>
  );
}
