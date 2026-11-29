/**
 * Build tab — Warlords prefab showcase (hero kits + placeables).
 * Missing rows get Upload; present rows can replace with a SI-reviewed GLB.
 */
import { useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import {
  PREFABS,
  PREFAB_VISUAL_BY_ID,
  WARLORDS_BUILDABLES,
  CLASS_ITEMS,
  type PrefabCharacter,
  type WarlordsBuildable,
} from "@workspace/game-content";
import { useCharacterStore } from "../../hooks/useCharacterStore";
import { useGrudgeStore } from "../../hooks/useGrudgeStore";

interface SiReport {
  name: string;
  sizeM: { x: number; y: number; z: number };
  longestM: number;
  targetM: number;
  scale: number;
}

function measureRoot(root: THREE.Object3D): { size: THREE.Vector3; longest: number } {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  return { size, longest: Math.max(size.x, size.y, size.z) };
}

async function reviewFile(file: File, targetM: number): Promise<SiReport> {
  const url = URL.createObjectURL(file);
  try {
    const gltf = await new GLTFLoader().loadAsync(url);
    const root = gltf.scene || gltf;
    const { size, longest } = measureRoot(root);
    const scale = longest > 1e-4 ? targetM / longest : 1;
    return {
      name: file.name,
      sizeM: { x: size.x, y: size.y, z: size.z },
      longestM: longest,
      targetM,
      scale,
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function PrefabShowcase() {
  const setVisibleMeshes = useCharacterStore((s) => s.setVisibleMeshes);
  const setPendingPrefabVisual = useCharacterStore((s) => s.setPendingPrefabVisual);
  const setClass = useGrudgeStore((s) => s.setClass);
  const setRace = useGrudgeStore((s) => s.setRace);
  const fileRef = useRef<HTMLInputElement>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [report, setReport] = useState<SiReport | null>(null);
  const [filter, setFilter] = useState<"hero" | "place">("hero");

  const heroes = useMemo(() => {
    return PREFABS.map((p: PrefabCharacter) => {
      const vis = PREFAB_VISUAL_BY_ID[p.id];
      const missing = !vis || !vis.visibleMeshes?.length;
      return { p, vis, missing };
    });
  }, []);

  const onUploadClick = (id: string) => {
    setPendingId(id);
    fileRef.current?.click();
  };

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !pendingId) return;
    const target =
      WARLORDS_BUILDABLES.find((b) => b.id === pendingId)?.siM ?? 1.8;
    try {
      const r = await reviewFile(file, target);
      setReport(r);
    } catch (err) {
      setReport({
        name: file.name,
        sizeM: { x: 0, y: 0, z: 0 },
        longestM: 0,
        targetM: target,
        scale: 1,
      });
      console.warn("[prefab-showcase] SI review failed", err);
    }
  };

  const applyHero = (p: PrefabCharacter) => {
    const vis = PREFAB_VISUAL_BY_ID[p.id];
    setRace(p.raceId);
    setClass(p.classId);
    if (vis) {
      setVisibleMeshes(vis.visibleMeshes);
      setPendingPrefabVisual?.({ visibleMeshes: vis.visibleMeshes, animPack: vis.animPack });
    }
  };

  return (
    <div className="play-hud-studio play-hud-studio--rts" data-testid="play-hud-studio">
      <div className="phs-mode-tag">Build · prefabs · Q cycle</div>
      <div className="phs-rts-orders">
        <button type="button" className={"phs-rts-order " + (filter === "hero" ? "phs-rts-chip--on" : "")} onClick={() => setFilter("hero")}>
          Heroes ({heroes.length})
        </button>
        <button type="button" className={"phs-rts-order " + (filter === "place" ? "phs-rts-chip--on" : "")} onClick={() => setFilter("place")}>
          Placeables
        </button>
      </div>
      <input ref={fileRef} type="file" accept=".glb,.gltf,.fbx" hidden onChange={onFile} />
      <div className="phs-rts-chips" style={{ maxHeight: 160, overflow: "auto" }}>
        {filter === "hero"
          ? heroes.map(({ p, missing }) => (
              <button
                key={p.id}
                type="button"
                className="phs-rts-chip"
                title={`${p.name} · ${p.raceId}/${p.classId} · ${CLASS_ITEMS[p.classId]?.name ?? ""}`}
                onClick={() => (missing ? onUploadClick(p.id) : applyHero(p))}
              >
                <span className="phs-rts-kind">{missing ? "MISS" : "OK"}</span>
                <span>{p.name}</span>
              </button>
            ))
          : WARLORDS_BUILDABLES.map((b: WarlordsBuildable) => (
              <button
                key={b.id}
                type="button"
                className="phs-rts-chip"
                title={b.note}
                onClick={() => (b.status === "missing" ? onUploadClick(b.id) : undefined)}
              >
                <span className="phs-rts-kind">{b.status === "missing" ? "MISS" : "OK"}</span>
                <span>{b.name}</span>
                {b.status === "missing" ? <span className="text-[9px] text-amber-300">Upload</span> : null}
              </button>
            ))}
      </div>
      {report && (
        <div className="phs-rts-log">
          {report.name}: {report.longestM.toFixed(2)} m → scale ×{report.scale.toFixed(3)} for {report.targetM} m SI
        </div>
      )}
    </div>
  );
}
