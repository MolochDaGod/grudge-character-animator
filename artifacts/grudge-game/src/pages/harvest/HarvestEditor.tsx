import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Grid } from "@react-three/drei";
import * as THREE from "three";
import {
  RACE_ASSETS,
  getPreset,
  loadCharacterModel,
  loadBodyTexture,
  loadBakedClip,
  applyGearPreset,
  applyBodyTexture,
  findHandBone,
  resolveAssetUrl,
  type RaceId,
  type LoadedCharacter,
} from "@workspace/character-kit";
import { ANIM_LIBRARY, type AnimClipDef } from "@workspace/game-content";
import {
  useListHarvestTransforms,
  useUpsertHarvestTransform,
  useDeleteHarvestTransform,
  getListHarvestTransformsQueryKey,
  type HarvestTransform,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { HARVEST_LOADOUT, harvestToolById } from "@/lib/harvestLoadout";
import {
  loadToolSource,
  fitToolForHand,
  makePlaceholderTool,
  disposeToolClone,
} from "@/lib/toolMesh";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2, RotateCcw, Save, Trash2, AlertTriangle } from "lucide-react";
import { toast } from "@/hooks/use-toast";

interface ToolTransform {
  px: number;
  py: number;
  pz: number;
  rx: number;
  ry: number;
  rz: number;
  scale: number;
}

const DEFAULT_TRANSFORM: ToolTransform = {
  px: 0,
  py: 0,
  pz: 0,
  rx: 0,
  ry: 0,
  rz: 0,
  scale: 1,
};

// Baked clips usable as a harvest pose to author the tool grip against.
const HARVEST_ANIMS: AnimClipDef[] = ANIM_LIBRARY.filter((a) => a.baked);

const RACE_IDS = Object.keys(RACE_ASSETS) as RaceId[];

function recordToTransform(r: HarvestTransform | undefined): ToolTransform {
  if (!r) return { ...DEFAULT_TRANSFORM };
  return { px: r.px, py: r.py, pz: r.pz, rx: r.rx, ry: r.ry, rz: r.rz, scale: r.scale };
}

// ── R3F rig: character + attached tool + looping harvest clip ────────────────
function HarvestRig({
  raceId,
  toolId,
  animKey,
  transform,
  onStatus,
}: {
  raceId: RaceId;
  toolId: string;
  animKey: string;
  transform: ToolTransform;
  onStatus: (s: string | null) => void;
}) {
  const root = useMemo(() => new THREE.Group(), []);
  const charRef = useRef<LoadedCharacter | null>(null);
  const toolCloneRef = useRef<THREE.Object3D | null>(null);
  const [charVersion, setCharVersion] = useState(0);
  const [toolReady, setToolReady] = useState(0);

  // Load + normalize the race character (model + texture + unarmed preset).
  useEffect(() => {
    let cancelled = false;
    onStatus("Loading character…");
    const asset = RACE_ASSETS[raceId];
    Promise.all([loadCharacterModel(asset.modelUrl), loadBodyTexture(asset.textureUrl)])
      .then(([char, tex]) => {
        if (cancelled) {
          return;
        }
        applyBodyTexture(char.group, tex);
        applyGearPreset(char.group, getPreset(raceId, "unarmed").visibleMeshes);
        root.add(char.group);
        charRef.current = char;
        setCharVersion((v) => v + 1);
        onStatus(null);
      })
      .catch((err: unknown) => {
        if (!cancelled) onStatus(err instanceof Error ? err.message : String(err));
      });
    return () => {
      cancelled = true;
      const char = charRef.current;
      if (char) {
        root.remove(char.group);
        char.mixer.stopAllAction();
        charRef.current = null;
      }
    };
  }, [raceId, root, onStatus]);

  // Attach the selected tool's mesh (or a placeholder proxy) to the hand bone.
  useEffect(() => {
    const char = charRef.current;
    if (!char) return;
    const tool = harvestToolById(toolId);
    const bone =
      tool.socket === "leftHand"
        ? (findHandBone(char.group, "L") ?? findHandBone(char.group, "R"))
        : (findHandBone(char.group, "R") ?? findHandBone(char.group, "L"));
    if (!bone) return;

    let cancelled = false;
    const attach = (clone: THREE.Object3D) => {
      if (cancelled) {
        disposeToolClone(clone);
        return;
      }
      bone.add(clone);
      toolCloneRef.current = clone;
      setToolReady((v) => v + 1);
    };

    if (tool.model && !tool.awaitingAsset) {
      loadToolSource(resolveAssetUrl(`/assets/${tool.model}`))
        .then((source) => attach(fitToolForHand(source, bone)))
        .catch(() => attach(makePlaceholderTool(bone)));
    } else {
      attach(makePlaceholderTool(bone));
    }

    return () => {
      cancelled = true;
      const clone = toolCloneRef.current;
      if (clone) {
        clone.parent?.remove(clone);
        disposeToolClone(clone);
        toolCloneRef.current = null;
      }
    };
  }, [toolId, charVersion]);

  // Load + loop the selected baked harvest clip on the live character.
  useEffect(() => {
    const char = charRef.current;
    if (!char) return;
    const def = HARVEST_ANIMS.find((a) => a.key === animKey);
    if (!def?.baked) {
      char.mixer.stopAllAction();
      return;
    }
    let cancelled = false;
    let action: THREE.AnimationAction | null = null;
    loadBakedClip(def.baked)
      .then((clip) => {
        if (cancelled) return;
        char.mixer.stopAllAction();
        action = char.mixer.clipAction(clip);
        action.reset();
        action.setLoop(THREE.LoopRepeat, Infinity);
        action.play();
      })
      .catch(() => {
        /* pose stays in bind pose if the clip is unavailable */
      });
    return () => {
      cancelled = true;
      action?.stop();
    };
  }, [animKey, charVersion]);

  // Apply the editable transform to the attached tool clone (rotation in deg).
  useEffect(() => {
    const clone = toolCloneRef.current;
    if (!clone) return;
    clone.position.set(transform.px, transform.py, transform.pz);
    clone.rotation.set(
      THREE.MathUtils.degToRad(transform.rx),
      THREE.MathUtils.degToRad(transform.ry),
      THREE.MathUtils.degToRad(transform.rz),
    );
    // Capture the raw fitted scale once (fresh clones carry it on scale.x before
    // any transform is applied), then multiply by the editable scale factor.
    let base = clone.userData.__baseScale as number | undefined;
    if (base === undefined) {
      base = clone.scale.x;
      clone.userData.__baseScale = base;
    }
    clone.scale.setScalar(base * transform.scale);
  }, [transform, toolReady]);

  useFrame((_, delta) => {
    charRef.current?.mixer.update(delta);
  });

  return <primitive object={root} />;
}

export default function HarvestEditor() {
  const [raceId, setRaceId] = useState<RaceId>("barbarians");
  const [toolId, setToolId] = useState<string>("tool.fishingrod");
  const tool = harvestToolById(toolId);
  const defaultAnim =
    HARVEST_ANIMS.find((a) => a.key === tool.animKey)?.key ?? "harvest";
  const [animKey, setAnimKey] = useState<string>(defaultAnim);
  const [transform, setTransform] = useState<ToolTransform>({ ...DEFAULT_TRANSFORM });
  const [status, setStatus] = useState<string | null>(null);

  const qc = useQueryClient();
  const { data: records = [] } = useListHarvestTransforms();

  const current = useMemo(
    () => records.find((r) => r.toolId === toolId && r.animKey === animKey),
    [records, toolId, animKey],
  );

  // Load the persisted transform (or defaults) whenever the tool/anim changes.
  useEffect(() => {
    setTransform(recordToTransform(current));
  }, [current, toolId, animKey]);

  const invalidate = () =>
    qc.invalidateQueries({ queryKey: getListHarvestTransformsQueryKey() });

  const upsert = useUpsertHarvestTransform({
    mutation: {
      onSuccess: () => {
        void invalidate();
        toast({ title: "Transform saved", description: `${toolId} · ${animKey}` });
      },
      onError: (e) =>
        toast({ title: "Save failed", description: String(e), variant: "destructive" }),
    },
  });
  const del = useDeleteHarvestTransform({
    mutation: {
      onSuccess: () => {
        void invalidate();
        setTransform({ ...DEFAULT_TRANSFORM });
        toast({ title: "Transform reset to default" });
      },
      onError: (e) =>
        toast({ title: "Delete failed", description: String(e), variant: "destructive" }),
    },
  });

  const set = (k: keyof ToolTransform, v: number) =>
    setTransform((t) => ({ ...t, [k]: v }));

  const sliders: Array<{ k: keyof ToolTransform; label: string; min: number; max: number; step: number }> = [
    { k: "px", label: "Pos X", min: -1, max: 1, step: 0.01 },
    { k: "py", label: "Pos Y", min: -1, max: 1, step: 0.01 },
    { k: "pz", label: "Pos Z", min: -1, max: 1, step: 0.01 },
    { k: "rx", label: "Rot X°", min: -180, max: 180, step: 1 },
    { k: "ry", label: "Rot Y°", min: -180, max: 180, step: 1 },
    { k: "rz", label: "Rot Z°", min: -180, max: 180, step: 1 },
    { k: "scale", label: "Scale", min: 0.2, max: 3, step: 0.05 },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_300px]">
      {/* ── 3D viewport ──────────────────────────────────────────────────── */}
      <div className="relative h-[480px] overflow-hidden rounded-md border border-amber-900/30 bg-black/50">
        <Canvas camera={{ position: [2.2, 1.6, 3], fov: 45 }} shadows>
          <ambientLight intensity={0.7} />
          <directionalLight position={[4, 8, 5]} intensity={1.1} castShadow />
          <directionalLight position={[-4, 3, -3]} intensity={0.35} />
          <Grid
            args={[20, 20]}
            cellColor="#3a2d1a"
            sectionColor="#5a4424"
            fadeDistance={18}
            infiniteGrid
            position={[0, 0, 0]}
          />
          <HarvestRig
            raceId={raceId}
            toolId={toolId}
            animKey={animKey}
            transform={transform}
            onStatus={setStatus}
          />
          <OrbitControls target={[0, 1, 0]} enableDamping minDistance={1.5} maxDistance={8} />
        </Canvas>
        {status && (
          <div className="absolute left-3 top-3 flex items-center gap-2 rounded bg-black/70 px-3 py-1.5 text-xs text-amber-200">
            {status.includes("Loading") ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <AlertTriangle className="h-3.5 w-3.5 text-red-400" />
            )}
            {status}
          </div>
        )}
        <div className="pointer-events-none absolute bottom-3 left-3 text-[10px] text-muted-foreground">
          Drag to orbit · scroll to zoom · editor/preview only (not wired to /world)
        </div>
      </div>

      {/* ── Controls ─────────────────────────────────────────────────────── */}
      <div className="space-y-4 rounded-md border border-amber-900/30 bg-black/30 p-4">
        <div className="space-y-1.5">
          <Label>Race</Label>
          <Select value={raceId} onValueChange={(v) => setRaceId(v as RaceId)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {RACE_IDS.map((r) => (
                <SelectItem key={r} value={r}>
                  {RACE_ASSETS[r].name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label>Tool</Label>
          <Select value={toolId} onValueChange={setToolId}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {HARVEST_LOADOUT.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.label}
                  {t.awaitingAsset ? " (proxy)" : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label>Harvest Pose</Label>
          <Select value={animKey} onValueChange={setAnimKey}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="max-h-72">
              {HARVEST_ANIMS.map((a) => (
                <SelectItem key={a.key} value={a.key}>
                  {a.label ?? a.key}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-3 border-t border-border/60 pt-3">
          {sliders.map(({ k, label, min, max, step }) => (
            <div key={k} className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-muted-foreground">{label}</span>
                <span className="font-mono text-amber-200/90">{transform[k].toFixed(2)}</span>
              </div>
              <Slider
                value={[transform[k]]}
                min={min}
                max={max}
                step={step}
                onValueChange={([v]) => set(k, v)}
              />
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-2 border-t border-border/60 pt-3">
          <Button
            size="sm"
            className="gap-1.5"
            disabled={upsert.isPending}
            onClick={() =>
              upsert.mutate({ toolId, animKey, data: transform })
            }
          >
            {upsert.isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            Save
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="gap-1.5"
            onClick={() => setTransform(recordToTransform(current))}
          >
            <RotateCcw className="h-3.5 w-3.5" /> Revert
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="gap-1.5 text-red-400 hover:text-red-300"
            disabled={!current || del.isPending}
            onClick={() => del.mutate({ toolId, animKey })}
          >
            <Trash2 className="h-3.5 w-3.5" /> Delete
          </Button>
        </div>
        <p className="text-[10px] text-muted-foreground">
          Saved per tool + pose to the backend ({records.length} stored). Position in scene units,
          rotation in degrees relative to the hand bone; scale multiplies the fitted size.
        </p>
      </div>
    </div>
  );
}
