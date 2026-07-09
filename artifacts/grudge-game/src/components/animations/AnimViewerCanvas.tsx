import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Grid, Environment } from "@react-three/drei";
import * as THREE from "three";
import {
  RACE_ASSETS,
  getPreset,
  loadCharacterModel,
  loadBodyTexture,
  loadBakedClip,
  applyGearPreset,
  applyBodyTexture,
  type RaceId,
  type PresetId,
  type LoadedCharacter,
} from "@workspace/character-kit";
import { Loader2, Pause, Play, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { ANIM_BY_KEY } from "@workspace/game-content";

function AnimRig({
  raceId,
  presetId,
  animKey,
  playing,
  loop,
  speed,
  onStatus,
}: {
  raceId: RaceId;
  presetId: PresetId;
  animKey: string | null;
  playing: boolean;
  loop: boolean;
  speed: number;
  onStatus: (msg: string | null) => void;
}) {
  const root = useMemo(() => new THREE.Group(), []);
  const charRef = useRef<LoadedCharacter | null>(null);
  const actionRef = useRef<THREE.AnimationAction | null>(null);
  const playingRef = useRef(playing);
  const loopRef = useRef(loop);
  const speedRef = useRef(speed);
  playingRef.current = playing;
  loopRef.current = loop;
  speedRef.current = speed;
  const [charVersion, setCharVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;
    onStatus("Loading character…");
    const asset = RACE_ASSETS[raceId];
    Promise.all([loadCharacterModel(asset.modelUrl), loadBodyTexture(asset.textureUrl)])
      .then(([char, tex]) => {
        if (cancelled) return;
        applyGearPreset(char.group, getPreset(raceId, presetId).visibleMeshes);
        applyBodyTexture(char.group, tex);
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
  }, [raceId, presetId, root, onStatus]);

  useEffect(() => {
    const char = charRef.current;
    if (!char || !animKey) {
      char?.mixer.stopAllAction();
      actionRef.current = null;
      return;
    }

    const def = ANIM_BY_KEY[animKey];
    const baked = def?.baked;
    if (!baked) {
      onStatus(`No baked clip for "${animKey}"`);
      char.mixer.stopAllAction();
      actionRef.current = null;
      return;
    }

    let cancelled = false;
    onStatus("Loading clip…");
    loadBakedClip(baked)
      .then((clip) => {
        if (cancelled) return;
        char.mixer.stopAllAction();
        const action = char.mixer.clipAction(clip);
        action.reset();
        action.setLoop(loopRef.current ? THREE.LoopRepeat : THREE.LoopOnce, loopRef.current ? Infinity : 1);
        action.clampWhenFinished = !loopRef.current;
        action.timeScale = speedRef.current;
        action.play();
        action.paused = !playingRef.current;
        actionRef.current = action;
        onStatus(null);
      })
      .catch((err: unknown) => {
        if (!cancelled) onStatus(err instanceof Error ? err.message : String(err));
      });

    return () => {
      cancelled = true;
      actionRef.current?.stop();
      actionRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animKey, charVersion]);

  useEffect(() => {
    const action = actionRef.current;
    if (!action) return;
    action.paused = !playing;
  }, [playing]);

  useEffect(() => {
    const action = actionRef.current;
    if (!action) return;
    action.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    action.clampWhenFinished = !loop;
    if (playing) action.play();
  }, [loop, playing]);

  useEffect(() => {
    if (actionRef.current) actionRef.current.timeScale = speed;
  }, [speed]);

  useFrame((_, delta) => {
    charRef.current?.mixer.update(delta);
  });

  return <primitive object={root} />;
}

export function AnimViewerCanvas({
  raceId,
  presetId,
  animKey,
  animLabel,
}: {
  raceId: RaceId;
  presetId: PresetId;
  animKey: string | null;
  animLabel?: string;
}) {
  const [playing, setPlaying] = useState(true);
  const [loop, setLoop] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    const def = animKey ? ANIM_BY_KEY[animKey] : undefined;
    setLoop(def?.loop ?? true);
    setPlaying(true);
  }, [animKey]);

  return (
    <div className="flex flex-col h-full min-h-[420px] rounded-xl border border-border/60 overflow-hidden bg-gradient-to-b from-muted/20 to-background">
      <div className="relative flex-1 min-h-[360px]">
        <Canvas
          camera={{ position: [0, 1.45, 2.8], fov: 42 }}
          gl={{ antialias: true, alpha: true }}
          style={{ background: "linear-gradient(180deg, #1a1410 0%, #0d0a08 100%)" }}
        >
          <ambientLight intensity={0.55} />
          <directionalLight position={[4, 6, 3]} intensity={1.1} castShadow />
          <directionalLight position={[-3, 2, -2]} intensity={0.35} color="#c4a574" />
          <Grid
            args={[12, 12]}
            cellSize={0.5}
            cellThickness={0.4}
            sectionSize={2}
            fadeDistance={14}
            position={[0, 0, 0]}
            cellColor="#3a3028"
            sectionColor="#5c4a38"
          />
          <AnimRig
            raceId={raceId}
            presetId={presetId}
            animKey={animKey}
            playing={playing}
            loop={loop}
            speed={speed}
            onStatus={setStatus}
          />
          <OrbitControls
            target={[0, 0.95, 0]}
            minDistance={1.2}
            maxDistance={5}
            maxPolarAngle={Math.PI / 2 + 0.15}
          />
          <Environment preset="city" />
        </Canvas>

        {status && (
          <div className="absolute inset-x-0 bottom-3 flex justify-center pointer-events-none">
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-background/90 border border-border text-xs text-muted-foreground">
              <Loader2 className="h-3 w-3 animate-spin" />
              {status}
            </span>
          </div>
        )}

        {!animKey && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <p className="text-sm text-muted-foreground">Select an animation to preview</p>
          </div>
        )}
      </div>

      <div className="border-t border-border/50 bg-card/80 px-4 py-3 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="min-w-0">
            <div className="text-xs text-muted-foreground uppercase tracking-wide">Previewing</div>
            <div className="font-medium truncate">{animLabel ?? animKey ?? "—"}</div>
          </div>
          <div className="flex items-center gap-1">
            <Button
              size="icon"
              variant="outline"
              className="h-8 w-8"
              onClick={() => setPlaying((p) => !p)}
              disabled={!animKey}
            >
              {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </Button>
            <Button
              size="icon"
              variant="outline"
              className="h-8 w-8"
              onClick={() => {
                setPlaying(false);
                setTimeout(() => setPlaying(true), 50);
              }}
              disabled={!animKey}
              title="Restart"
            >
              <RotateCcw className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div className="flex items-center gap-4 flex-wrap">
          <div className="flex items-center gap-2">
            <Switch id="anim-loop" checked={loop} onCheckedChange={setLoop} disabled={!animKey} />
            <Label htmlFor="anim-loop" className="text-xs cursor-pointer">
              Loop
            </Label>
          </div>
          <div className="flex items-center gap-3 flex-1 min-w-[140px] max-w-[220px]">
            <span className="text-xs text-muted-foreground shrink-0">Speed</span>
            <Slider
              value={[speed]}
              min={0.25}
              max={2}
              step={0.05}
              onValueChange={([v]) => setSpeed(v)}
              disabled={!animKey}
              className="flex-1"
            />
            <span className="text-xs font-mono w-8 text-right">{speed.toFixed(2)}×</span>
          </div>
        </div>
      </div>
    </div>
  );
}