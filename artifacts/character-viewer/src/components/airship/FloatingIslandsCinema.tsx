/**
 * Warlords hub scene — interdimensional_floating_islands.glb ONLY.
 *
 * Edit mode (top-right): free orbit, Capture shot (camera still), Next/list,
 * Play = smooth path through shots like a cut-created camera video.
 */
import { useEffect, useRef, useState, useCallback } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import {
  Camera,
  CirclePlay,
  Pencil,
  Plus,
  Trash2,
  X,
  Square,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { createGltfLoader } from "../../lib/gltfLoader";

const SCENE_URLS = [
  "/assets/world/airship/interdimensional_floating_islands.glb",
  "/assets/world/interdimensional_floating_islands.glb",
];

const STORAGE_KEY = "warlords_islands_cam_cuts_v1";

export interface CamShot {
  id: string;
  /** World position */
  pos: [number, number, number];
  /** Look-at target */
  look: [number, number, number];
  /** Optional data-URL thumbnail */
  thumb?: string;
  label?: string;
  /** Seconds to hold / ease into this shot when playing */
  duration?: number;
}

function loadShots(): CamShot[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function saveShots(shots: CamShot[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(shots));
  } catch {
    /* quota */
  }
}

export interface FloatingIslandsCinemaProps {
  className?: string;
  /** When true, start with edit panel open */
  startEditing?: boolean;
}

export function FloatingIslandsCinema({
  className = "",
  startEditing = false,
}: FloatingIslandsCinemaProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<{
    capture: () => CamShot | null;
    play: () => void;
    stop: () => void;
    setEdit: (on: boolean) => void;
    goShot: (i: number) => void;
    getCamera: () => THREE.PerspectiveCamera | null;
  } | null>(null);

  const [status, setStatus] = useState("Loading islands…");
  const [ready, setReady] = useState(false);
  const [editing, setEditing] = useState(startEditing);
  const [shots, setShots] = useState<CamShot[]>(() => loadShots());
  const [playing, setPlaying] = useState(false);
  const [activeShot, setActiveShot] = useState(0);
  const [playProgress, setPlayProgress] = useState(0);

  // Keep shots in storage
  useEffect(() => {
    saveShots(shots);
  }, [shots]);

  useEffect(() => {
    apiRef.current?.setEdit(editing);
  }, [editing]);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    let disposed = false;
    let raf = 0;

    const w0 = el.clientWidth || 1280;
    const h0 = el.clientHeight || 720;
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true, // thumbnails
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w0, h0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x87b8e8);
    scene.fog = new THREE.FogExp2(0xa8c8e8, 0.008);

    const camera = new THREE.PerspectiveCamera(50, w0 / Math.max(h0, 1), 0.2, 2000);
    camera.position.set(28, 18, 32);
    camera.lookAt(0, 4, 0);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.minDistance = 2;
    controls.maxDistance = 280;
    controls.target.set(0, 4, 0);
    // ALWAYS free-look unless a cut is playing — drag = orbit, scroll = zoom, right-drag = pan
    controls.enabled = true;
    controls.enablePan = true;
    controls.mouseButtons = {
      LEFT: THREE.MOUSE.ROTATE,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: THREE.MOUSE.PAN,
    };
    controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };

    scene.add(new THREE.HemisphereLight(0xc8e0ff, 0x3a2818, 0.7));
    const sun = new THREE.DirectionalLight(0xfff2dd, 1.25);
    sun.position.set(40, 60, 20);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    scene.add(sun);

    const clock = new THREE.Clock();
    let editMode = startEditing;

    // Playback state
    let isPlaying = false;
    let playShots: CamShot[] = [];
    let playSeg = 0;
    let playT = 0;
    let playOnProgress: ((p: number, i: number) => void) | null = null;
    let playOnDone: (() => void) | null = null;

    const applyShot = (s: CamShot) => {
      camera.position.set(s.pos[0], s.pos[1], s.pos[2]);
      const look = new THREE.Vector3(s.look[0], s.look[1], s.look[2]);
      camera.lookAt(look);
      controls.target.copy(look);
      controls.update();
    };

    const captureShot = (): CamShot | null => {
      const pos = camera.position;
      const look = controls.target.clone();
      // Fallback look along -Z if target is weird
      if (!Number.isFinite(look.x)) {
        const dir = new THREE.Vector3();
        camera.getWorldDirection(dir);
        look.copy(pos).add(dir.multiplyScalar(12));
      }
      let thumb: string | undefined;
      try {
        thumb = renderer.domElement.toDataURL("image/jpeg", 0.55);
      } catch {
        thumb = undefined;
      }
      return {
        id: `shot_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        pos: [pos.x, pos.y, pos.z],
        look: [look.x, look.y, look.z],
        thumb,
        label: `Shot`,
        duration: 2.4,
      };
    };

    const startPlay = (list: CamShot[], onProg?: typeof playOnProgress, onDone?: () => void) => {
      if (list.length < 1) return;
      playShots = list;
      playSeg = 0;
      playT = 0;
      isPlaying = true;
      playOnProgress = onProg ?? null;
      playOnDone = onDone ?? null;
      controls.enabled = false;
      applyShot(list[0]!);
    };

    const stopPlay = () => {
      isPlaying = false;
      playOnDone?.();
      playOnDone = null;
      controls.enabled = true; // free look again after play
    };

    apiRef.current = {
      capture: captureShot,
      play: () => {
        /* parent calls with shots */
      },
      stop: stopPlay,
      setEdit: (on) => {
        editMode = on;
        // Orbit always on when not playing
        if (!isPlaying) controls.enabled = true;
      },
      goShot: (i) => {
        const list = loadShots();
        if (list[i]) applyShot(list[i]!);
      },
      getCamera: () => camera,
    };

    // expose play with current shots via custom event
    const onPlayReq = (ev: Event) => {
      const detail = (ev as CustomEvent).detail as {
        shots: CamShot[];
        onProgress?: (p: number, i: number) => void;
        onDone?: () => void;
      };
      startPlay(detail.shots, detail.onProgress, detail.onDone);
    };
    const onStopReq = () => stopPlay();
    const onGoShot = (ev: Event) => {
      const i = (ev as CustomEvent).detail as number;
      const s = loadShots()[i];
      if (s) applyShot(s);
    };
    window.addEventListener("warlords-cam-play", onPlayReq);
    window.addEventListener("warlords-cam-stop", onStopReq);
    window.addEventListener("warlords-cam-go", onGoShot);

    const onResize = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      camera.aspect = w / Math.max(h, 1);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", onResize);

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.05);

      if (isPlaying && playShots.length) {
        const a = playShots[playSeg]!;
        const b = playShots[Math.min(playSeg + 1, playShots.length - 1)]!;
        const dur = Math.max(0.4, a.duration ?? 2.4);
        playT += dt;
        const u = Math.min(1, playT / dur);
        const s = u * u * (3 - 2 * u); // smoothstep
        if (playSeg >= playShots.length - 1) {
          // hold last
          applyShot(a);
          if (u >= 1) {
            isPlaying = false;
            playOnProgress?.(1, playSeg);
            playOnDone?.();
            playOnDone = null;
            controls.enabled = editMode;
          }
        } else {
          camera.position.set(
            a.pos[0] + (b.pos[0] - a.pos[0]) * s,
            a.pos[1] + (b.pos[1] - a.pos[1]) * s,
            a.pos[2] + (b.pos[2] - a.pos[2]) * s,
          );
          const lx = a.look[0] + (b.look[0] - a.look[0]) * s;
          const ly = a.look[1] + (b.look[1] - a.look[1]) * s;
          const lz = a.look[2] + (b.look[2] - a.look[2]) * s;
          camera.lookAt(lx, ly, lz);
          controls.target.set(lx, ly, lz);
          playOnProgress?.((playSeg + s) / Math.max(1, playShots.length - 1), playSeg);
          if (u >= 1) {
            playSeg += 1;
            playT = 0;
          }
        }
      } else {
        controls.update();
      }

      renderer.render(scene, camera);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    setStatus("Loading interdimensional_floating_islands.glb…");
    void (async () => {
      const loader = await createGltfLoader();
      let root: THREE.Object3D | null = null;
      for (const url of SCENE_URLS) {
        try {
          const gltf = await loader.loadAsync(url);
          if (disposed) return;
          root = gltf.scene;
          console.info("[FloatingIslands] loaded", url);
          break;
        } catch (e) {
          console.warn("[FloatingIslands] fail", url, e);
        }
      }
      if (!root) {
        setStatus("Failed to load interdimensional_floating_islands.glb");
        return;
      }
      root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.castShadow = true;
        m.receiveShadow = true;
        m.frustumCulled = false;
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        for (const mat of mats) {
          if (!mat) continue;
          const sm = mat as THREE.MeshStandardMaterial;
          if (sm.map) sm.map.colorSpace = THREE.SRGBColorSpace;
        }
      });
      // SI-ish fit: longest axis ~ 80 m sky islands scale
      root.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(root);
      const size = box.getSize(new THREE.Vector3());
      const longest = Math.max(size.x, size.y, size.z, 1);
      const target = 90;
      if (longest > 0.01) {
        const sc = target / longest;
        if (Math.abs(sc - 1) > 0.05) root.scale.multiplyScalar(sc);
      }
      root.updateMatrixWorld(true);
      const box2 = new THREE.Box3().setFromObject(root);
      const c = box2.getCenter(new THREE.Vector3());
      root.position.x -= c.x;
      root.position.z -= c.z;
      root.position.y -= box2.min.y;
      scene.add(root);

      // Default frame islands
      const box3 = new THREE.Box3().setFromObject(root);
      const center = box3.getCenter(new THREE.Vector3());
      const ext = box3.getSize(new THREE.Vector3());
      const dist = Math.max(ext.x, ext.z, ext.y) * 0.85;
      camera.position.set(center.x + dist * 0.7, center.y + dist * 0.35, center.z + dist * 0.7);
      controls.target.copy(center);
      controls.update();
      camera.lookAt(center);

      // If user has saved cuts, start on first
      const saved = loadShots();
      if (saved[0]) applyShot(saved[0]);

      setStatus("");
      setReady(true);
    })();

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("warlords-cam-play", onPlayReq);
      window.removeEventListener("warlords-cam-stop", onStopReq);
      window.removeEventListener("warlords-cam-go", onGoShot);
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode) {
        renderer.domElement.parentNode.removeChild(renderer.domElement);
      }
      apiRef.current = null;
    };
  }, [startEditing]);

  const onCapture = useCallback(() => {
    const shot = apiRef.current?.capture();
    if (!shot) return;
    setShots((prev) => {
      const next = [...prev, { ...shot, label: `Shot ${prev.length + 1}` }];
      return next;
    });
    setActiveShot((i) => shots.length); // will point at new last after update
  }, [shots.length]);

  const onDeleteShot = (id: string) => {
    setShots((prev) => prev.filter((s) => s.id !== id));
  };

  const onClearAll = () => {
    if (!confirm("Delete all camera cuts?")) return;
    setShots([]);
  };

  const onPlay = () => {
    if (shots.length < 1) return;
    setPlaying(true);
    setEditing(false);
    window.dispatchEvent(
      new CustomEvent("warlords-cam-play", {
        detail: {
          shots,
          onProgress: (p: number, i: number) => {
            setPlayProgress(p);
            setActiveShot(i);
          },
          onDone: () => setPlaying(false),
        },
      }),
    );
  };

  const onStop = () => {
    window.dispatchEvent(new Event("warlords-cam-stop"));
    setPlaying(false);
  };

  const goShot = (i: number) => {
    setActiveShot(i);
    window.dispatchEvent(new CustomEvent("warlords-cam-go", { detail: i }));
  };

  return (
    /* isolate stacking so our UI is never under EntryPage z-30 chrome */
    <div className={`absolute inset-0 w-full h-full isolate ${className}`}>
      <div ref={mountRef} className="absolute inset-0 w-full h-full z-0 touch-none" />

      {/* Status */}
      {status && (
        <div className="absolute inset-0 z-[60] flex items-center justify-center bg-black/50 pointer-events-none">
          <p className="font-display text-amber-100 tracking-wider text-sm">{status}</p>
        </div>
      )}

      {/* Fixed top-right — above ALL hub chrome */}
      <div className="fixed top-3 right-3 z-[200] flex flex-col items-end gap-2 pointer-events-auto">
        <div className="flex items-center gap-2">
          {playing ? (
            <button
              type="button"
              onClick={onStop}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border-2 border-red-400/60 bg-black/90 text-red-100 font-display text-sm uppercase tracking-wider hover:bg-red-900/50 shadow-xl"
            >
              <Square className="w-4 h-4" /> Stop
            </button>
          ) : (
            <button
              type="button"
              disabled={!ready || shots.length < 1}
              onClick={onPlay}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border-2 border-emerald-400/50 bg-black/90 text-emerald-100 font-display text-sm uppercase tracking-wider hover:bg-emerald-900/40 disabled:opacity-35 shadow-xl"
              title="Play camera path through your cuts"
            >
              <CirclePlay className="w-4 h-4" /> Play
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (playing) onStop();
              setEditing((v) => !v);
            }}
            className={`inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg border-2 font-display text-sm uppercase tracking-wider shadow-xl ${
              editing
                ? "border-amber-400 bg-amber-500/30 text-amber-50"
                : "border-amber-400/70 bg-amber-600/90 text-black hover:bg-amber-500"
            }`}
          >
            {editing ? <X className="w-4 h-4" /> : <Pencil className="w-4 h-4" />}
            {editing ? "Close cuts" : "Edit cuts"}
          </button>
        </div>
        {!editing && ready && (
          <p className="text-[10px] text-right text-white/70 font-display bg-black/60 px-2 py-1 rounded max-w-[14rem] leading-snug">
            <strong className="text-amber-200">Drag</strong> orbit ·{" "}
            <strong className="text-amber-200">scroll</strong> zoom ·{" "}
            <strong className="text-amber-200">right-drag</strong> pan · then Edit cuts → Capture
          </p>
        )}
      </div>

      {/* Always-visible capture when editing — fixed so bottom hub can't bury it */}
      {editing && (
        <div className="fixed bottom-0 left-0 right-0 z-[200] pointer-events-none">
          <div className="pointer-events-auto mx-auto max-w-5xl px-3 pb-4 pt-10 bg-gradient-to-t from-black via-black/85 to-transparent">
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <button
                type="button"
                onClick={onCapture}
                disabled={!ready}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-md border-2 border-amber-300 bg-gradient-to-b from-amber-500 to-amber-800 text-black font-display text-sm font-bold uppercase tracking-wider disabled:opacity-40 shadow-[0_0_24px_rgba(246,201,69,0.45)]"
              >
                <Camera className="w-5 h-5" /> Capture this view
              </button>
              <span className="text-[12px] text-slate-300 font-display max-w-md leading-snug">
                1) Drag scene to move camera · 2) Capture this view · 3) Move again · 4) Capture · Play runs the path
              </span>
              {shots.length > 0 && (
                <button
                  type="button"
                  onClick={onClearAll}
                  className="ml-auto text-[10px] uppercase tracking-wider text-red-300/80 hover:text-red-200"
                >
                  Clear all
                </button>
              )}
            </div>

            <div className="flex gap-2 overflow-x-auto pb-1">
              {shots.length === 0 && (
                <p className="text-sm text-slate-500 py-4 px-2">
                  No cuts yet. Drag to frame the islands, then Capture shot.
                </p>
              )}
              {shots.map((s, i) => (
                <div
                  key={s.id}
                  className={`relative shrink-0 w-28 rounded-lg overflow-hidden border ${
                    activeShot === i
                      ? "border-amber-400 ring-1 ring-amber-300/40"
                      : "border-white/15"
                  } bg-black/60`}
                >
                  <button type="button" className="block w-full" onClick={() => goShot(i)}>
                    {s.thumb ? (
                      <img src={s.thumb} alt="" className="w-full h-16 object-cover" />
                    ) : (
                      <div className="w-full h-16 bg-slate-800 flex items-center justify-center text-slate-500 text-[10px]">
                        #{i + 1}
                      </div>
                    )}
                    <div className="px-1.5 py-1 text-[10px] font-display text-amber-100/90 truncate">
                      {s.label || `Shot ${i + 1}`}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteShot(s.id)}
                    className="absolute top-1 right-1 p-0.5 rounded bg-black/70 text-red-300 hover:text-red-100"
                    title="Delete shot"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={onCapture}
                className="shrink-0 w-16 h-[5.5rem] rounded-lg border border-dashed border-amber-500/30 text-amber-200/50 hover:text-amber-100 hover:border-amber-400/50 flex flex-col items-center justify-center gap-1"
              >
                <Plus className="w-5 h-5" />
                <span className="text-[9px] uppercase">Add</span>
              </button>
            </div>

            {shots.length > 1 && (
              <div className="flex items-center gap-2 mt-2">
                <button
                  type="button"
                  className="p-1 rounded border border-white/15 text-slate-300"
                  onClick={() => goShot(Math.max(0, activeShot - 1))}
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <div className="flex-1 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-amber-500/80 transition-all"
                    style={{
                      width: `${playing ? playProgress * 100 : (shots.length <= 1 ? 0 : (activeShot / (shots.length - 1)) * 100)}%`,
                    }}
                  />
                </div>
                <button
                  type="button"
                  className="p-1 rounded border border-white/15 text-slate-300"
                  onClick={() => goShot(Math.min(shots.length - 1, activeShot + 1))}
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {!editing && !playing && ready && shots.length > 0 && (
        <p className="absolute bottom-3 left-1/2 -translate-x-1/2 z-30 text-[10px] uppercase tracking-[0.25em] text-white/40 font-display pointer-events-none">
          {shots.length} camera cut{shots.length === 1 ? "" : "s"} · Edit to capture more
        </p>
      )}
    </div>
  );
}
