import { useCallback, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { Link } from "wouter";
import { Upload, GitCompareArrows } from "lucide-react";
import { StudioWorkspaceNav } from "../components/studio/StudioWorkspaceNav";
import * as THREE from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { RetargetLabScene, type LabClipOption } from "../components/retarget/RetargetLabScene";
import { isMixamoRoot } from "../utils/skeletonUtils";

const MOCAP_SOURCES = [
  {
    tier: "Drop-in (Mixamo skeleton)",
    items: [
      {
        name: "Adobe Mixamo",
        url: "https://www.mixamo.com/",
        note: "Upload T-pose character → download FBX Without Skin. Drop here or copy to public/anims/uploads/ then bake.",
      },
      {
        name: "Rokoko free mocap",
        url: "https://www.rokoko.com/resources/download-263-rokoko-motion-capture-assets",
        note: "Export with Mixamo-compatible skeleton when available.",
      },
    ],
  },
  {
    tier: "One Blender pass → Mixamo FBX",
    items: [
      {
        name: "Quaternius Universal Animation Library (CC0)",
        url: "https://quaternius.com/packs/universalanimationlibrary.html",
        note: "120+ locomotion/combat/emote FBX. Retarget universal rig → Mixamo in Blender, export FBX per clip.",
      },
      {
        name: "CMU Graphics Lab Mocap (BVH)",
        url: "http://mocap.cs.cmu.edu/",
        note: "Classic academic library. Import BVH → retarget to Mixamo mannequin → export FBX.",
      },
    ],
  },
  {
    tier: "Pipeline after bake",
    items: [
      {
        name: "GRUDGE uploads folder",
        url: "",
        note: "public/anims/uploads/<cat>/ → node tools/bake-anims.mjs uploads → baked JSON → ANIM_LIBRARY.",
      },
      {
        name: "Animation bank GLB",
        url: "",
        note: "pnpm --filter @workspace/scripts run export-anim-bank — skeleton + baked clips for runtime.",
      },
    ],
  },
] as const;

export function RetargetLabPage() {
  const [clipId, setClipId] = useState("attack");
  const [clips, setClips] = useState<LabClipOption[]>([]);
  const [pairs, setPairs] = useState(0);
  const [bakeInfo, setBakeInfo] = useState<string | null>(null);
  const [showSource, setShowSource] = useState(true);
  const [showMeshes, setShowMeshes] = useState(true);
  const [externalClip, setExternalClip] = useState<THREE.AnimationClip | null>(null);
  const [dropLabel, setDropLabel] = useState<string | null>(null);
  const [dropError, setDropError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const onReady = useCallback(
    (info: {
      clips: LabClipOption[];
      pairs: number;
      lastBake: { pairs: number; frames: number; moving: boolean } | null;
    }) => {
      if (info.clips.length && !info.clips.some((c) => c.id === clipId) && !externalClip) {
        setClipId(info.clips[0]?.id ?? "attack");
      }
      setClips(info.clips);
      setPairs(info.pairs);
      if (info.lastBake) {
        setBakeInfo(
          `${info.lastBake.pairs} bones · ${info.lastBake.frames} frames · motion=${info.lastBake.moving ? "yes" : "still"}`,
        );
      }
    },
    [clipId, externalClip],
  );

  const loadFbxFile = (file: File): void => {
    setDropError(null);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const loader = new FBXLoader();
        const ab = reader.result as ArrayBuffer;
        const fbx = loader.parse(ab, "") as THREE.Group;
        if (!isMixamoRoot(fbx)) {
          setDropError("FBX has no mixamorig bones — export with Mixamo skeleton first.");
          return;
        }
        const clip = fbx.animations[0];
        if (!clip) {
          setDropError("FBX loaded but contains no animation clip.");
          return;
        }
        clip.name = file.name.replace(/\.fbx$/i, "");
        setExternalClip(clip);
        setDropLabel(clip.name);
      } catch (e) {
        setDropError(e instanceof Error ? e.message : "FBX parse failed");
      }
    };
    reader.readAsArrayBuffer(file);
  };

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-slate-950 text-slate-100">
      <StudioWorkspaceNav />
      <header className="flex flex-shrink-0 items-center gap-3 border-b border-amber-500/25 px-4 py-2 rpg-panel">
        <GitCompareArrows className="h-4 w-4 text-violet-400" />
        <span className="font-display text-sm font-bold tracking-wider text-ember-glow">
          Retarget Lab
        </span>
        <span className="text-[10px] text-slate-500">
          grudgelayers.glb · SOURCE → Bip001 bake preview
        </span>
      </header>

      <div className="flex min-h-0 flex-1">
        <main className="relative min-w-0 flex-1 bg-black">
          <Canvas shadows camera={{ position: [2.2, 1.4, 2.8], fov: 45 }}>
            <RetargetLabScene
              clipId={clipId}
              externalClip={externalClip}
              showSource={showSource}
              showTargetMeshes={showMeshes}
              onReady={onReady}
            />
          </Canvas>
        </main>

        <aside className="panel-scroll w-80 flex-shrink-0 overflow-y-auto border-l border-amber-500/25 p-3 rpg-panel">
          <section className="mb-4">
            <h2 className="mb-2 text-[10px] font-display font-semibold uppercase tracking-widest text-amber-200/70">
              Preview
            </h2>
            <div className="mb-2 rounded-lg bg-slate-800/80 p-2 text-[11px] text-slate-300">
              <div className="flex justify-between">
                <span className="text-slate-500">Bone pairs</span>
                <span className="font-mono text-amber-300">{pairs} / 20</span>
              </div>
              {bakeInfo && (
                <div className="mt-1 font-mono text-[10px] text-violet-300">{bakeInfo}</div>
              )}
            </div>

            <label className="mb-2 flex cursor-pointer items-center justify-between text-xs">
              <span>Show Mixamo source (offset)</span>
              <input
                type="checkbox"
                checked={showSource}
                onChange={(e) => setShowSource(e.target.checked)}
                className="accent-violet-500"
              />
            </label>
            <label className="mb-3 flex cursor-pointer items-center justify-between text-xs">
              <span>Warrior gear layers</span>
              <input
                type="checkbox"
                checked={showMeshes}
                onChange={(e) => setShowMeshes(e.target.checked)}
                className="accent-violet-500"
              />
            </label>

            <label className="mb-1 block text-[10px] uppercase tracking-widest text-slate-500">
              Embedded clip
            </label>
            <select
              value={externalClip ? "" : clipId}
              disabled={!!externalClip}
              onChange={(e) => {
                setExternalClip(null);
                setDropLabel(null);
                setClipId(e.target.value);
              }}
              className="mb-3 w-full rounded border border-slate-600 bg-slate-900 px-2 py-1.5 text-xs"
            >
              {clips.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </section>

          <section className="mb-4">
            <h2 className="mb-2 text-[10px] font-display font-semibold uppercase tracking-widest text-amber-200/70">
              Drop Mixamo FBX
            </h2>
            <input
              ref={fileRef}
              type="file"
              accept=".fbx"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) loadFbxFile(f);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-violet-500/40 bg-violet-500/10 px-3 py-3 text-xs font-semibold text-violet-200 hover:bg-violet-500/20"
            >
              <Upload className="h-4 w-4" />
              Preview external mocap clip
            </button>
            {dropLabel && (
              <p className="mt-2 text-[10px] text-emerald-400">
                Loaded: {dropLabel}
                <button
                  type="button"
                  className="ml-2 text-slate-500 underline"
                  onClick={() => {
                    setExternalClip(null);
                    setDropLabel(null);
                  }}
                >
                  clear
                </button>
              </p>
            )}
            {dropError && <p className="mt-2 text-[10px] text-rose-400">{dropError}</p>}
            <p className="mt-2 text-[10px] leading-relaxed text-slate-500">
              Uses the same bind-relative bake as tools/bake-anims.mjs. Happy with a clip?
              Copy FBX to <code className="text-slate-400">public/anims/uploads/</code> and run{" "}
              <code className="text-slate-400">node tools/bake-anims.mjs uploads</code>.
            </p>
          </section>

          <section>
            <h2 className="mb-2 text-[10px] font-display font-semibold uppercase tracking-widest text-amber-200/70">
              Mocap libraries to merge
            </h2>
            <div className="space-y-3">
              {MOCAP_SOURCES.map((group) => (
                <div key={group.tier}>
                  <div className="mb-1 text-[9px] font-bold uppercase tracking-widest text-violet-400/90">
                    {group.tier}
                  </div>
                  <ul className="space-y-2">
                    {group.items.map((item) => (
                      <li
                        key={item.name}
                        className="rounded border border-slate-700/80 bg-slate-900/60 px-2 py-1.5"
                      >
                        {item.url ? (
                          <a
                            href={item.url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[11px] font-semibold text-amber-200/90 hover:underline"
                          >
                            {item.name}
                          </a>
                        ) : (
                          <span className="text-[11px] font-semibold text-amber-200/90">
                            {item.name}
                          </span>
                        )}
                        <p className="mt-0.5 text-[10px] leading-relaxed text-slate-500">
                          {item.note}
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}