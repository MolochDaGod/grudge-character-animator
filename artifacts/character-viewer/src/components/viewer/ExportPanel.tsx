import { useRef, useState, type ComponentType } from "react";
import {
  Hexagon,
  Braces,
  Triangle,
  ArrowUpRight,
  Download,
  Loader2,
  Upload,
  CloudUpload,
  FileJson,
} from "lucide-react";
import { useCharacterStore } from "../../hooks/useCharacterStore";
import { useGrudgeStore } from "../../hooks/useGrudgeStore";
import {
  downloadCharacterProject,
  hydrateCharacterProject,
  loadCharacterProjectFromFile,
  publishProjectVfxToApi,
  saveProjectToApi,
  snapshotCharacterProject,
} from "../../lib/characterProjectIo";
import { bakeViewerToCharacterUuid } from "../../lib/bakeCharacterUuid";
import { readActiveCharacterId } from "../../lib/viewerQuery";

interface FormatBtn {
  fmt: string;
  label: string;
  ext: string;
  desc: string;
  color: string;
  icon: ComponentType<{ size?: number | string }>;
  supported: boolean;
}

const FORMATS: FormatBtn[] = [
  {
    fmt: "glb",
    label: "GLB",
    ext: ".glb",
    desc: "Binary GLTF — mesh + skeleton + texture only (no baked animations). For full clips use export-all-characters.",
    color: "#f59e0b",
    icon: Hexagon,
    supported: true,
  },
  {
    fmt: "gltf",
    label: "GLTF",
    ext: ".gltf",
    desc: "Not recommended — JSON export omits embedded buffers/textures and breaks in Blender. Use GLB or the offline bake pipeline.",
    color: "#6b7280",
    icon: Braces,
    supported: false,
  },
  {
    fmt: "obj",
    label: "OBJ",
    ext: ".obj",
    desc: "Wavefront OBJ — static geometry only (no skeleton/animation). Visible meshes only.",
    color: "#10b981",
    icon: Triangle,
    supported: true,
  },
  {
    fmt: "fbx",
    label: "FBX",
    ext: ".fbx",
    desc: "Not supported in the browser — export GLB then open it in Blender: File › Export › FBX.",
    color: "#6b7280",
    icon: ArrowUpRight,
    supported: false,
  },
];

export function ExportPanel() {
  const { triggerExport, isExporting, isLoading, meshNames, setLoadError } =
    useCharacterStore();
  const grudgeId = useGrudgeStore((s) => s.grudgeId);
  const activePrefabId = useGrudgeStore((s) => s.activePrefabId);
  const modelReady = !isLoading && meshNames.length > 0;

  const [projectBusy, setProjectBusy] = useState(false);
  const [projectMsg, setProjectMsg] = useState<string | null>(null);
  const importRef = useRef<HTMLInputElement>(null);

  const characterId = readActiveCharacterId();

  const handleBakeUuid = async () => {
    setProjectBusy(true);
    setProjectMsg(null);
    const result = await bakeViewerToCharacterUuid(characterId);
    setProjectBusy(false);
    setProjectMsg(result.detail);
  };

  const handleExportProject = () => {
    const project = snapshotCharacterProject();
    if (!project) {
      setProjectMsg("Could not snapshot project — check race/class selection.");
      return;
    }
    downloadCharacterProject(project);
    setProjectMsg(`Exported ${project.name}`);
  };

  const handleImportProject = async (file: File) => {
    setProjectBusy(true);
    setProjectMsg(null);
    const project = await loadCharacterProjectFromFile(file);
    if (!project) {
      setProjectMsg("Invalid project file — expected v1 .grudge-project.json");
      setProjectBusy(false);
      return;
    }
    const ok = hydrateCharacterProject(project);
    setProjectBusy(false);
    setProjectMsg(ok ? `Loaded ${project.name}` : `Unknown race: ${project.identity.raceId}`);
    if (!ok) setLoadError(`Project race not found: ${project.identity.raceId}`);
  };

  const handleSaveToApi = async () => {
    const project = snapshotCharacterProject();
    if (!project) return;
    setProjectBusy(true);
    setProjectMsg(null);
    const ok = await saveProjectToApi(project);
    setProjectBusy(false);
    setProjectMsg(ok ? `Saved to API (${project.id})` : "API save failed — is api-server running?");
  };

  const handlePublishVfx = async () => {
    const project = snapshotCharacterProject();
    if (!project?.identity.grudgeId) {
      setProjectMsg("Stamp a GRUDGE id before publishing VFX overrides.");
      return;
    }
    setProjectBusy(true);
    try {
      await publishProjectVfxToApi(project);
      setProjectMsg("VFX overrides pushed to API");
    } catch {
      setProjectMsg("VFX publish failed");
    }
    setProjectBusy(false);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">
        Character Project
      </div>
      <p className="text-[10px] text-slate-500 leading-relaxed">
        Railway UUID bake writes the live kit (mesh, armour, weapon pack, 1–6 skills) onto{" "}
        <code className="text-slate-400">characters.id</code>. JSON download is a portable
        snapshot — not a second roster.
      </p>

      <button
        type="button"
        disabled={!modelReady || projectBusy || !characterId}
        onClick={handleBakeUuid}
        className="flex items-center gap-2 px-3 py-2 rounded-lg text-left text-xs font-semibold bg-emerald-500/15 border border-emerald-500/40 text-emerald-100 hover:bg-emerald-500/25 disabled:opacity-40"
      >
        {projectBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <CloudUpload className="w-4 h-4" />}
        <span>
          Bake to character UUID
          <span className="block text-[9px] font-normal text-emerald-200/60">
            {characterId ? characterId : "Need ?characterId= UUID (My Heroes)"}
          </span>
        </span>
      </button>

      <div className="flex flex-col gap-1.5">
        <button
          type="button"
          disabled={!modelReady || projectBusy}
          onClick={handleExportProject}
          className="flex items-center gap-2 px-3 py-2 rounded-lg text-left text-xs font-semibold bg-cyan-500/15 border border-cyan-500/30 text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-40"
        >
          {projectBusy ? <Loader2 size={16} className="animate-spin" /> : <FileJson size={16} />}
          Download project JSON
        </button>
        <button
          type="button"
          disabled={projectBusy}
          onClick={() => importRef.current?.click()}
          className="flex items-center gap-2 px-3 py-2 rounded-lg text-left text-xs font-semibold bg-slate-700/50 border border-slate-600/40 text-slate-200 hover:bg-slate-700 disabled:opacity-40"
        >
          <Upload size={16} />
          Import project JSON
        </button>
        <input
          ref={importRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void handleImportProject(f);
            e.target.value = "";
          }}
        />
        <button
          type="button"
          disabled={!modelReady || projectBusy}
          onClick={() => void handleSaveToApi()}
          className="flex items-center gap-2 px-3 py-2 rounded-lg text-left text-xs font-semibold bg-violet-500/15 border border-violet-500/30 text-violet-200 hover:bg-violet-500/25 disabled:opacity-40"
        >
          <CloudUpload size={16} />
          Save to API
          {(grudgeId || activePrefabId) && (
            <span className="text-[10px] font-normal opacity-70 ml-auto truncate max-w-[100px]">
              {activePrefabId ?? grudgeId}
            </span>
          )}
        </button>
        <button
          type="button"
          disabled={!grudgeId || projectBusy}
          onClick={() => void handlePublishVfx()}
          className="flex items-center gap-2 px-3 py-2 rounded-lg text-left text-xs font-semibold bg-amber-500/15 border border-amber-500/30 text-amber-200 hover:bg-amber-500/25 disabled:opacity-40"
          title="Push skill VFX overrides to api-server for this GRUDGE id"
        >
          <CloudUpload size={16} />
          Publish VFX to API
        </button>
      </div>

      {projectMsg && (
        <p className="text-[10px] text-slate-400 leading-relaxed">{projectMsg}</p>
      )}

      <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1 mt-2">
        Export Model
      </div>

      {!modelReady && (
        <p className="text-xs text-slate-500 italic">Waiting for model to load…</p>
      )}

      <div className="flex flex-col gap-2">
        {FORMATS.map((f) => (
          <div key={f.fmt} className="flex flex-col gap-1">
            {f.supported ? (
              <button
                disabled={!modelReady || isExporting}
                onClick={() => triggerExport(f.fmt)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-all border ${
                  modelReady && !isExporting
                    ? "hover:brightness-110 active:scale-95 cursor-pointer border-transparent"
                    : "opacity-40 cursor-not-allowed border-transparent"
                }`}
                style={{ background: f.color + "22", borderColor: f.color + "44" }}
              >
                <span
                  className="w-6 flex items-center justify-center flex-shrink-0"
                  style={{ color: f.color }}
                >
                  {isExporting ? (
                    <Loader2 size={18} className="animate-spin" />
                  ) : (
                    <f.icon size={18} />
                  )}
                </span>
                <div className="flex-1 min-w-0">
                  <div
                    className="text-xs font-bold tracking-wide"
                    style={{ color: f.color }}
                  >
                    {f.label}{" "}
                    <span className="font-normal opacity-70">{f.ext}</span>
                  </div>
                  <div className="text-[10px] text-slate-400 leading-tight mt-0.5 truncate">
                    {f.desc.split(" — ")[0]}
                  </div>
                </div>
                <Download size={14} className="text-slate-500" />
              </button>
            ) : (
              <div
                className="flex items-center gap-3 px-3 py-2.5 rounded-lg border border-slate-700/40 opacity-50"
                title={f.desc}
              >
                <span className="w-6 flex items-center justify-center flex-shrink-0 text-slate-500">
                  <f.icon size={18} />
                </span>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-bold tracking-wide text-slate-500">
                    {f.label}{" "}
                    <span className="font-normal opacity-70">{f.ext}</span>
                  </div>
                  <div className="text-[10px] text-slate-500 leading-tight mt-0.5">
                    Not supported — convert from GLB
                  </div>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="mt-1 p-2.5 rounded-lg bg-slate-800/60 border border-slate-700/40">
        <div className="text-[10px] font-semibold text-slate-400 mb-1.5 uppercase tracking-wider">
          FBX in 3 steps
        </div>
        <ol className="text-[10px] text-slate-500 space-y-1 list-decimal list-inside leading-relaxed">
          <li>Export as GLB above</li>
          <li>Open in Blender (free) — File › Import › glTF 2.0</li>
          <li>File › Export › FBX — done</li>
        </ol>
      </div>

      <div className="text-[10px] text-slate-600 leading-relaxed">
        Browser export is a mesh snapshot only — no baked Bip001 clips, no controller wiring.
        For race × class GLBs with animations + manifests, run{" "}
        <code className="text-slate-400">pnpm --filter @workspace/scripts run export-all-characters</code>.
      </div>
    </div>
  );
}