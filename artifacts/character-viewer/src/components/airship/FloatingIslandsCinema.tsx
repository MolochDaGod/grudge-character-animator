/**
 * Warlords hub playground (production) — NOT the camera-dev tool.
 *
 * Env SSOT: `D:\Games\Models\scene (2).glb` only
 *   → bake → `assets.grudge-studio.com/assets/world/airship/warlords_era_scene.glb`
 * Never load interdimensional_floating_islands (wrong asset).
 *
 * Camera cut editor: WarlordsEraCinema on /scene/warlords only — not the hub.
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
  Download,
  Upload,
  Link2,
} from "lucide-react";
import { createGltfLoader } from "../../lib/gltfLoader";
import {
  stripUntexturedBirds,
  buildIslandsAnimState,
  attachWaterfallAddons,
  updateIslandsAnim,
  type IslandsAnimState,
} from "./islandsScenePolish";
import {
  DEFAULT_ISLANDS_CUTS,
  SELECT_STAGE_CENTER,
} from "./defaultIslandsCuts";
import {
  loadFoundryCrewHero,
  setCrewAnim,
  type FoundryCrewHero,
  type LoadedCrew,
} from "./foundryCrewLoader";
import { makeStationPad } from "./islandsDeckStations";
import {
  fitOpenerSceneByStairs,
  buildOpenerDeckAnchors,
  clampToOpenerShip,
  sampleShipDeckY,
  plantRootOnDeckY,
  STAIRS_TARGET_HEIGHT_M,
  HERO_HEIGHT_M,
  type OpenerDeckAnchors,
  type DeckPathNodeId,
} from "./openerDeckMeshSsot";
import {
  createOpenerCrewAgent,
  updateOpenerCrewAgent,
  startPathToHome,
  type OpenerCrewAgent,
  type OpenerCrewAnim,
} from "./openerDeckPathAI";
import { loadAllPirateLords } from "./pirateLords";
import {
  bindCapeParachuteKeys,
  createCapeParachuteState,
  stepCapeParachute,
} from "./playground/capeParachute";
import {
  nearestTalkable,
  nextGreeting,
  PIRATE_GREETINGS,
  type TalkablePirate,
} from "./playground/pirateTalk";
import {
  spawnPlaygroundBoars,
  updatePlaygroundBoar,
  type PlaygroundBoar,
} from "./playground/playgroundFauna";
import { WARLORDS_ERA_CDN_ENV, SCENE_ASSET_CACHE_V } from "./warlordsEra/WarlordsEraConfig";
import {
  enableCameraLayers,
  setSubtreeLayer,
} from "./warlordsEra/layers";
import { FoundryCombatHud } from "./FoundryCombatHud";
import { buildShip163Anchors, fitShip163, hasShip163 } from "./shipDeck163";

/**
 * Production playground env — ONLY `D:\Games\Models\scene (2).glb`
 * baked + uploaded to CDN (scripts/bake-warlords-era-scene.mjs --upload).
 *
 * Live: assets.grudge-studio.com/assets/world/airship/warlords_era_scene.glb (~94MB)
 * Do NOT use Pages `/assets/world/...` (bundled thin stub) or interdimensional_floating_islands.
 */
const SCENE_URLS = [`${WARLORDS_ERA_CDN_ENV}?v=${SCENE_ASSET_CACHE_V}`];

/** Pirate deck posts on opener/scene2 mesh graph */
const LORD_DECK_HOMES: DeckPathNodeId[] = ["wheel", "bow", "midship"];

/** Unused unless a non-stairs bake is forced — scene(2) uses Object_6 stairs SI */
const LEGACY_ISLANDS_SPAN_M = 90;

/** v3 — opener-scene deck framing (ignore v2 islands-only cuts) */
// Only cuts made in the camera studio are kept here. The old key also got the built-in cuts on every visit, which then
// hid the camera that frames the ship, so it is not read any more.
const STORAGE_KEY = "warlords_islands_cam_cuts_v3_studio";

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

export interface CamCutsFile {
  version: 1;
  scene: "opener_scene" | "interdimensional_floating_islands";
  savedAt: string;
  shots: CamShot[];
}

/** Build open → select framing from the live airship deck (opener SSOT). */
/**
 * Two shots that show the four heroes: a wide one, then the one the page stays on. Measured from where the heroes stand,
 * because the hull's own box also takes in the islands. The side with the clearest view of all four wins.
 */
function shotsFromDeck(feet: THREE.Vector3[], world: THREE.Object3D): CamShot[] {
  const mid = feet.reduce((a, f) => a.add(f), new THREE.Vector3()).divideScalar(Math.max(feet.length, 1));
  const spread = Math.max(...feet.map((f) => Math.hypot(f.x - mid.x, f.z - mid.z)), 1);
  const r = Math.max(spread * 1.9, 7.5);
  const ray = new THREE.Raycaster();
  const at = (turn: number, dist: number, lift: number) =>
    new THREE.Vector3(mid.x + Math.cos(turn) * dist, mid.y + lift, mid.z + Math.sin(turn) * dist);
  const sees = (from: THREE.Vector3) =>
    feet.filter((f) => {
      const chest = new THREE.Vector3(f.x, f.y + 1.3, f.z);
      const way = chest.clone().sub(from);
      ray.set(from, way.clone().normalize());
      ray.near = 0;
      ray.far = way.length() - 0.3;
      return ray.intersectObject(world, true).length === 0;
    }).length;
  let best = { score: -1, turn: 0.55, lift: r * 0.5 };
  for (const lift of [r * 0.38, r * 0.62]) {
    for (let k = 0; k < 10; k++) {
      const turn = 0.55 + (k * Math.PI * 2) / 10;
      const score = sees(at(turn, r, lift));
      if (score > best.score) best = { score, turn, lift };
    }
    if (best.score === feet.length) break;
  }
  const look: [number, number, number] = [mid.x, mid.y + 0.2, mid.z];
  const shot = (id: string, label: string, dist: number, lift: number, turn: number, duration: number): CamShot => ({
    id, label, duration, look, pos: at(turn, dist, lift).toArray() as [number, number, number],
  });
  return [
    shot("shot_opener_establish", "Open", r * 1.7, best.lift * 1.7, best.turn + 0.35, 2.6),
    shot("shot_opener_select", "Select stage", r, best.lift, best.turn, 2.2),
  ];
}

function decodeCutsParam(q: string): CamShot[] | null {
  try {
    // support both std base64 and url-safe base64
    const pad = q.length % 4 === 0 ? "" : "=".repeat(4 - (q.length % 4));
    const b64 = q.replace(/-/g, "+").replace(/_/g, "/") + pad;
    const json = JSON.parse(atob(b64));
    if (Array.isArray(json?.shots) && json.shots.length) return json.shots as CamShot[];
    if (Array.isArray(json) && json.length) return json as CamShot[];
  } catch {
    /* bad payload */
  }
  return null;
}

/**
 * Load order (portable SSOT, not “browser only”):
 *  1. ?cuts= share link
 *  2. localStorage user edits (optional override)
 *  3. DEFAULT_ISLANDS_CUTS baked in repo
 */
function loadShots(): CamShot[] {
  try {
    const q = new URLSearchParams(window.location.search).get("cuts");
    if (q) {
      const fromUrl = decodeCutsParam(q);
      if (fromUrl?.length) return fromUrl;
    }
  } catch {
    /* */
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr) && arr.length) return arr as CamShot[];
    }
  } catch {
    /* */
  }
  // Baked default path (user 4-shot board 2026-08-01)
  return DEFAULT_ISLANDS_CUTS.map((s) => ({ ...s }) as CamShot);
}

function saveShotsLocal(shots: CamShot[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(shots));
  } catch {
    /* quota */
  }
}

function exportCutsFile(shots: CamShot[]): CamCutsFile {
  return {
    version: 1,
    scene: "opener_scene",
    savedAt: new Date().toISOString(),
    shots: shots.map(({ thumb, ...rest }) => ({
      ...rest,
      // keep thumbs optional — strip huge base64 for smaller files if many shots
      thumb: thumb && thumb.length < 120_000 ? thumb : undefined,
    })),
  };
}

function downloadCutsJson(shots: CamShot[]) {
  const data = exportCutsFile(shots);
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `warlords-islands-cuts-${Date.now().toString(36)}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}

function copyShareUrl(shots: CamShot[]): boolean {
  try {
    const compact = exportCutsFile(shots);
    // Share without thumbs to keep URL short
    const slim = {
      ...compact,
      shots: compact.shots.map(({ thumb: _t, ...s }) => s),
    };
    const b64 = btoa(JSON.stringify(slim))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
    const u = new URL(window.location.href);
    u.searchParams.set("era", "warlords");
    u.searchParams.set("cuts", b64);
    void navigator.clipboard.writeText(u.toString());
    return true;
  } catch {
    return false;
  }
}

export interface FloatingIslandsCinemaProps {
  className?: string;
  /** When true, start with edit panel open */
  startEditing?: boolean;
  /** Up to 4 Warlords account heroes (null = empty create pad) */
  slots?: (FoundryCrewHero | null)[];
  selectedIndex?: number | null;
  onSelectSlot?: (index: number) => void;
  onCreateSlot?: (index: number) => void;
  onEnterPlay?: () => void;
  /** Called when intro cuts finish (select stage ready) */
  onStageReady?: () => void;
  /**
   * Legacy WarlordsEraCinema chrome flags — islands hub owns chrome via EntryPage.
   * Accepted so SelectorPage / alias callers typecheck; no-ops here.
   */
  minimalChrome?: boolean;
  showSlotCircles?: boolean;
  showEditButton?: boolean;
  /** Production Danger Room / skill HUD — default on for hub playground */
  showCombatHud?: boolean;
  showBottomActions?: boolean;
}

export function FloatingIslandsCinema({
  className = "",
  startEditing = false,
  slots = [null, null, null, null],
  selectedIndex = null,
  onSelectSlot,
  onCreateSlot,
  onEnterPlay,
  onStageReady,
  // legacy era-cinema flags — ignored (parent paints chrome)
  minimalChrome: _minimalChrome,
  showSlotCircles: _showSlotCircles,
  showEditButton: _showEditButton,
  showCombatHud = true,
  showBottomActions: _showBottomActions,
}: FloatingIslandsCinemaProps) {
  void _minimalChrome;
  void _showSlotCircles;
  void _showEditButton;
  void _showBottomActions;
  const studioCam =
    startEditing ||
    (typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).get("studio") === "1");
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
  const [talkLine, setTalkLine] = useState<string | null>(null);
  const [promptHint, setPromptHint] = useState<string | null>(null);
  const [editing, setEditing] = useState(startEditing);
  const talkTickRef = useRef(0);
  const lastHintRef = useRef<string | null>(null);
  const [shots, setShots] = useState<CamShot[]>(() => loadShots());
  const shotsRef = useRef(shots);
  shotsRef.current = shots;
  const [playing, setPlaying] = useState(false);
  const [activeShot, setActiveShot] = useState(0);
  const [playProgress, setPlayProgress] = useState(0);
  const [stageReady, setStageReady] = useState(false);
  const slotsRef = useRef(slots);
  slotsRef.current = slots;
  const selectedRef = useRef(selectedIndex);
  selectedRef.current = selectedIndex;
  const onSelectRef = useRef(onSelectSlot);
  onSelectRef.current = onSelectSlot;
  const onCreateRef = useRef(onCreateSlot);
  onCreateRef.current = onCreateSlot;
  const onStageReadyRef = useRef(onStageReady);
  onStageReadyRef.current = onStageReady;

  // Keep local backup + allow download (browser-only is NOT the SSOT)
  const shotsLoaded = useRef(shots);
  useEffect(() => {
    if (studioCam && shots !== shotsLoaded.current) saveShotsLocal(shots);
  }, [shots, studioCam]);

  const [shareHint, setShareHint] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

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
    scene.background = new THREE.Color(0x7eb4e0);
    // Soft sky fog + mist (exponential)
    scene.fog = new THREE.FogExp2(0xb0cce8, 0.0065);

    let animState: IslandsAnimState | null = null;

    const camera = new THREE.PerspectiveCamera(50, w0 / Math.max(h0, 1), 0.2, 2000);
    enableCameraLayers(camera);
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
        const list = shotsRef.current;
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
      const s = shotsRef.current[i];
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
            controls.enabled = true;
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

      if (animState) {
        updateIslandsAnim(animState, clock.elapsedTime, dt);
        const bag = animState as IslandsAnimState & {
          _slotRts?: Array<{
            index: number;
            pad: THREE.Mesh;
            ring: THREE.Mesh;
            root: THREE.Group | null;
            crew: LoadedCrew | null;
            lastAnim: OpenerCrewAnim;
          }>;
          _agents?: OpenerCrewAgent[];
          _lordAgents?: OpenerCrewAgent[];
          _lordRts?: Array<{
            index: number;
            root: THREE.Group;
            crew: LoadedCrew;
            lastAnim: OpenerCrewAnim;
          }>;
          _anchors?: OpenerDeckAnchors | null;
          _ray?: THREE.Raycaster;
          _cape?: ReturnType<typeof createCapeParachuteState>;
          _talkables?: TalkablePirate[];
          _boars?: PlaygroundBoar[];
          _waterY?: number;
          _islandFeet?: THREE.Vector3[];
          _lastHint?: { current: string | null };
        };
        const agents = bag._agents;
        const anchors = bag._anchors;
        const ray = bag._ray;
        const now = performance.now() / 1000;
        const cape = bag._cape;

        // Path AI (when anchors exist). Empty agents[] is still truthy — never skip mixer.
        if (agents && agents.length && bag._slotRts && anchors && ray) {
          for (const agent of agents) {
            const isSelectedAirborne =
              !!cape?.airborne && selectedRef.current === agent.slotIndex;
            if (!isSelectedAirborne) {
              updateOpenerCrewAgent(agent, anchors, dt, now, ray);
            }
            const rt = bag._slotRts[agent.slotIndex];
            if (!rt?.root || !rt.crew) continue;
            if (!isSelectedAirborne) {
              rt.root.position.set(
                agent.position.x,
                agent.position.y,
                agent.position.z,
              );
              rt.root.rotation.order = "YXZ";
              rt.root.rotation.y = agent.yaw;
            } else {
              agent.position.copy(rt.root.position);
            }
            rt.root.userData.deckNodeId = agent.current;
            rt.root.userData.pathGoal = agent.goal;
            rt.root.userData.deckAnim = agent.anim;
            const want: OpenerCrewAnim =
              isSelectedAirborne || agent.anim !== "walk" ? "idle" : "walk";
            if (rt.lastAnim !== want) {
              setCrewAnim(rt.crew, want);
              rt.lastAnim = want;
            }
          }
        }

        // Pirate lords on same deck graph
        if (bag._lordAgents?.length && bag._lordRts && anchors && ray) {
          for (const agent of bag._lordAgents) {
            updateOpenerCrewAgent(agent, anchors, dt, now, ray);
            const rt = bag._lordRts.find((r) => r.index === agent.slotIndex);
            if (!rt?.root || !rt.crew) continue;
            rt.root.position.set(agent.position.x, agent.position.y, agent.position.z);
            rt.root.rotation.order = "YXZ";
            rt.root.rotation.y = agent.yaw;
            const want: OpenerCrewAnim = agent.anim === "walk" ? "walk" : "idle";
            if (rt.lastAnim !== want) {
              const gait = (
                rt.crew as LoadedCrew & {
                  setGait?: (m: boolean, s?: number) => void;
                }
              ).setGait;
              if (gait) gait(want === "walk", want === "walk" ? 0.5 : 0);
              else setCrewAnim(rt.crew, want);
              rt.lastAnim = want;
            }
            rt.crew.mixer?.update(dt);
          }
        }

        // Talk / cape hints + boars + selected hero leave-ship
        {
          const sel = selectedRef.current;
          const from =
            sel != null && bag._slotRts?.[sel]?.root
              ? bag._slotRts[sel]!.root!.position
              : camera.position;
          const near = nearestTalkable(from, bag._talkables || []);
          const hint = near
            ? `E · Talk to ${near.name}`
            : cape?.airborne && cape.capeEquipped
              ? "Hold Space · Cape parachute"
              : null;
          if (hint !== bag._lastHint?.current) {
            if (bag._lastHint) bag._lastHint.current = hint;
            setPromptHint(hint);
          }
          for (const boar of bag._boars || []) {
            updatePlaygroundBoar(boar, dt, from);
          }
          if (sel != null && bag._slotRts?.[sel]?.root && cape && anchors) {
            const hero = bag._slotRts[sel]!.root!;
            const deckY = anchors.deckY;
            const onDeck = hero.position.y >= deckY - 0.35;
            if (!onDeck || cape.airborne) {
              let landY = bag._waterY ?? deckY - 10;
              if (bag._islandFeet?.length) {
                let best = Infinity;
                for (const f of bag._islandFeet) {
                  const d =
                    (f.x - hero.position.x) ** 2 + (f.z - hero.position.z) ** 2;
                  if (d < best) {
                    best = d;
                    landY = Math.max(f.y, landY);
                  }
                }
              }
              hero.position.y = stepCapeParachute(cape, hero.position.y, landY, dt);
              if (cape.glide > 0) {
                hero.position.x += Math.sin(hero.rotation.y) * cape.glide * dt;
                hero.position.z += Math.cos(hero.rotation.y) * cape.glide * dt;
              }
            } else if (cape.holdingSpace && onDeck) {
              cape.airborne = true;
              cape.vy = 3.5;
              hero.position.y += 0.4;
              hero.position.z += Math.cos(hero.rotation.y) * 1.2;
              hero.position.x += Math.sin(hero.rotation.y) * 1.2;
            }
          }
        }

        // ALWAYS advance every hero mixer (idle/walk) — even with 0 agents
        if (bag._slotRts) {
          for (const rt of bag._slotRts) {
            if (!rt.crew?.mixer) continue;
            rt.crew.mixer.update(dt);
            // Foot plant on deck after anim (Bip001 sole min → raycast deck)
            if (rt.root && anchors && ray && !(cape?.airborne && selectedRef.current === rt.index)) {
              const groundObj = anchors.meshes?.get?.("hull") ?? anchors.ship;
              const deckY = sampleShipDeckY(
                ray,
                groundObj,
                rt.root.position.x,
                rt.root.position.z,
                rt.root.position.y,
                anchors.deckY,
                { smooth: true, maxStep: 0.4 },
              );
              plantRootOnDeckY(rt.root, deckY);
              // Keep path agent Y in sync so next frame XZ path stays on planks
              const ag = agents?.find((a) => a.slotIndex === rt.index);
              if (ag) ag.position.y = rt.root.position.y;
            }
            const sel = selectedRef.current === rt.index;
            rt.ring.visible = sel;
            if (rt.root) {
              rt.ring.position.x = rt.root.position.x;
              rt.ring.position.z = rt.root.position.z;
              rt.ring.position.y = rt.root.position.y + 0.04;
              rt.pad.position.x = rt.root.position.x;
              rt.pad.position.z = rt.root.position.z;
              rt.pad.position.y = rt.root.position.y + 0.01;
            }
            const mat = rt.pad.material as THREE.MeshBasicMaterial;
            mat.opacity = sel ? 0.55 : rt.crew ? 0.36 : 0.22;
            mat.color.setHex(sel ? 0xffe08a : rt.crew ? 0x4ade80 : 0x86efac);
          }
        }
      }

      renderer.render(scene, camera);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    setStatus("Loading Warlords playground scene…");
    void (async () => {
      const loader = await createGltfLoader();
      let root: THREE.Object3D | null = null;
      let loadedUrl = "";
      for (const url of SCENE_URLS) {
        try {
          const gltf = await loader.loadAsync(url);
          if (disposed) return;
          root = gltf.scene;
          loadedUrl = url;
          console.info("[FloatingIslands] loaded", url);
          break;
        } catch (e) {
          console.warn("[FloatingIslands] fail", url, e);
        }
      }
      if (!root) {
        setStatus("Failed to load Warlords playground scene");
        return;
      }
      const isLegacyPink = /interdimensional_floating_islands/i.test(loadedUrl);
      const isOpenerOnly = /opener-scene/i.test(loadedUrl);
      let hasStairsMesh = false;
      root.traverse((o) => {
        if (o.name === "Object_6" || /^Object_6($|_)/.test(o.name)) hasStairsMesh = true;
      });
      /** The real ship is in this file. Everything below it is for older files without one. */
      const onShip = hasShip163(root);
      const useOpenerFit = onShip || isOpenerOnly || hasStairsMesh;
      if (isLegacyPink) {
        console.warn(
          "[FloatingIslands] using LEGACY pink islands GLB — prefer CDN scene(2) bake",
          loadedUrl,
        );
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

      // Pink bird junk ONLY on legacy islands bake
      let birdsHidden = 0;
      if (isLegacyPink) {
        birdsHidden = stripUntexturedBirds(root);
        console.info("[FloatingIslands] hid pink/bird decoys:", birdsHidden);
      } else {
        console.info("[FloatingIslands] skip pink strip (scene2/opener bake)");
      }

      // SI fit:
      //   opener / scene(2) → stairs mesh height = 2.0 m
      //   legacy islands → whole span 90 m
      root.updateMatrixWorld(true);
      let fitReport: { siScale: number; stairsHeightM: number; method: string } = {
        siScale: 1,
        stairsHeightM: 0,
        method: "none",
      };
      if (useOpenerFit) {
        fitReport = onShip ? fitShip163(root) : fitOpenerSceneByStairs(root, STAIRS_TARGET_HEIGHT_M);
      } else {
        const box = new THREE.Box3().setFromObject(root);
        const size = box.getSize(new THREE.Vector3());
        const longest = Math.max(size.x, size.y, size.z, 1);
        const sc = LEGACY_ISLANDS_SPAN_M / longest;
        if (Math.abs(sc - 1) > 0.02) root.scale.multiplyScalar(sc);
        root.updateMatrixWorld(true);
        const box2 = new THREE.Box3().setFromObject(root);
        const c = box2.getCenter(new THREE.Vector3());
        root.position.x -= c.x;
        root.position.z -= c.z;
        root.position.y -= box2.min.y;
        root.updateMatrixWorld(true);
        fitReport = { siScale: sc, stairsHeightM: 0, method: "legacy_span" };
      }
      scene.add(root);
      setSubtreeLayer(root, "environment");
      // Tag water / terrain / harvest for playground systems
      root.traverse((o) => {
        const n = o.name || "";
        if (/acqua|water|ocean/i.test(n)) o.userData.warlordsLayer = "water";
        else if (/isola|island|sabbia|sand|terrain/i.test(n))
          o.userData.warlordsLayer = "terrain";
        else if (/palma|palm|tree|foglia_palma|rock|roccia/i.test(n)) {
          o.userData.warlordsLayer = "harvestable";
          o.userData.warlordsHarvest = /rock|roccia/i.test(n) ? "stone" : "wood";
        }
      });

      if (isLegacyPink) {
        birdsHidden += stripUntexturedBirds(root);
      }

      animState = buildIslandsAnimState(root);
      animState.hiddenBirds = birdsHidden;
      if (isLegacyPink) {
        await attachWaterfallAddons(root, scene, animState);
      }

      // Mesh-anchored deck: gold chest, cannons, wheel, stairs (no UV LOA graph)
      const groundRay = new THREE.Raycaster();
      let anchors = onShip ? buildShip163Anchors(root) : useOpenerFit ? buildOpenerDeckAnchors(root) : null;
      if (anchors) {
        anchors.siScale = fitReport.siScale;
        // Re-plant every node feet on ship hull / deck plate
        for (const n of onShip ? [] : anchors.nodes.values()) {
          const c = clampToOpenerShip(n.feet.x, n.feet.z, anchors.shipBox, 0.94);
          n.feet.x = c.x;
          n.feet.z = c.z;
          n.feet.y = sampleShipDeckY(
            groundRay,
            anchors.ship,
            n.feet.x,
            n.feet.z,
            Math.max(n.feet.y, anchors.deckY),
            anchors.deckY,
            { smooth: false },
          );
        }
        for (let i = 0; i < 4; i++) {
          const home = anchors.slotHomes[i]!;
          const f = anchors.nodes.get(home)?.feet;
          if (f) anchors.slotFeet[i] = f.clone();
        }
        const idTable = anchors.identified
          .map(
            (r) =>
              `${r.id}=${r.name}(${r.size.x.toFixed(2)}×${r.size.y.toFixed(2)}×${r.size.z.toFixed(2)}m)`,
          )
          .join(" | ");
        console.info(
          `[FloatingIslands] SI stairs→${STAIRS_TARGET_HEIGHT_M}m method=${fitReport.method} ` +
            `stairsH=${anchors.stairsHeightM.toFixed(2)} hullLOA=${anchors.hullLoaM.toFixed(1)}m ` +
            `deckY=${anchors.deckY.toFixed(2)} heroes=${HERO_HEIGHT_M}m (deployGrudge6 only)`,
        );
        console.info(`[FloatingIslands] deck props: ${idTable}`);
        console.info(
          `[FloatingIslands] path nodes: ${[...anchors.nodes.keys()].join(",")} ` +
            `slots=${anchors.slotHomes.join(",")}`,
        );
      } else {
        console.warn(
          "[FloatingIslands] opener deck meshes missing (Object_4 hull / Object_6 stairs) — pathfind degraded",
        );
      }

      const crewRoot = new THREE.Group();
      crewRoot.name = "WarlordsDeckCrew";
      setSubtreeLayer(crewRoot, "characters");
      scene.add(crewRoot);

      type SlotRt = {
        index: number;
        pad: THREE.Mesh;
        ring: THREE.Mesh;
        root: THREE.Group | null;
        crew: LoadedCrew | null;
        lastAnim: OpenerCrewAnim;
      };

      const fallbackFeet = (i: number) => {
        const base =
          anchors?.slotFeet[i] ??
          anchors?.nodes.get("muster")?.feet ??
          new THREE.Vector3(0, 0, 0);
        return new THREE.Vector3(base.x + (i - 1.5) * 1.1, base.y, base.z);
      };

      let agents: OpenerCrewAgent[] = [];

      const slotRts: SlotRt[] = [0, 1, 2, 3].map((i) => {
        const feet = anchors?.slotFeet[i]?.clone() ?? fallbackFeet(i);
        const pad = makeStationPad(feet, 0.55, 0x86efac);
        pad.userData.slotIndex = i;
        crewRoot.add(pad);
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.58, 0.72, 32),
          new THREE.MeshBasicMaterial({
            color: 0x6ecbff,
            transparent: true,
            opacity: 0.4,
            side: THREE.DoubleSide,
            depthWrite: false,
          }),
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.copy(feet);
        ring.position.y += 0.04;
        ring.visible = false;
        crewRoot.add(ring);
        return { index: i, pad, ring, root: null, crew: null, lastAnim: "idle" as OpenerCrewAnim };
      });

      // The list can change while heroes still load. Only the newest run may put heroes on deck, or each one stands there twice.
      let heroRun = 0;
      const reloadHeroes = async (next: (FoundryCrewHero | null)[]) => {
        const run = ++heroRun;
        for (const rt of slotRts) {
          rt.crew?.mixer?.stopAllAction();
          if (rt.root) crewRoot.remove(rt.root);
          rt.root = null;
          rt.crew = null;
          rt.lastAnim = "idle";
        }
        agents = [];

        for (let i = 0; i < 4; i++) {
          const hero = next[i];
          if (!hero) continue;
          const homeFeet = anchors?.slotFeet[i]?.clone() ?? fallbackFeet(i);
          // On the ship each hero starts at their own spot, so nobody stands inside anyone else
          const muster = onShip
            ? homeFeet.clone()
            : anchors?.nodes.get("muster")?.feet.clone() ?? homeFeet.clone();
          try {
            const loaded = await loadFoundryCrewHero(hero);
            if (disposed || run !== heroRun) return;
            if (loaded.heightM <= 0 || loaded.root.userData.pipeline === "failed") {
              console.error(
                `[FloatingIslands] slot${i + 1} ${hero.name} deploy FAILED — skip`,
              );
              continue;
            }
            // deployGrudge6 = HERO_HEIGHT_M SI — never re-scale vs deck
            const hh = loaded.heightM;
            if (Math.abs(hh - HERO_HEIGHT_M) > 0.45) {
              console.warn(
                `[FloatingIslands] slot${i + 1} height ${hh.toFixed(2)}m outside SI band (~${HERO_HEIGHT_M}m)`,
              );
            }

            const g = loaded.root;
            // The hero on deck is the account's character: same UUID everywhere, never one made up here
            g.userData.heroUuid = hero.id;
            g.userData.heroId = hero.id;
            g.userData.slotIndex = i;
            g.userData.deck = true;
            const spawn = muster.clone();
            if (anchors) {
              const c = clampToOpenerShip(spawn.x, spawn.z, anchors.shipBox, 0.92);
              spawn.x = c.x;
              spawn.z = c.z;
              // Snap spawn to deck (no soft-clamp — was leaving heroes at y≈0)
              const groundObj = anchors.meshes.get("hull") ?? anchors.ship;
              spawn.y = sampleShipDeckY(
                groundRay,
                groundObj,
                spawn.x,
                spawn.z,
                anchors.deckY,
                anchors.deckY,
                { smooth: false },
              );
            } else {
              // Degraded: raycast whole scene root for any walkable hit
              spawn.y = sampleShipDeckY(
                groundRay,
                root!,
                spawn.x,
                spawn.z,
                2,
                0.05,
                { smooth: false },
              );
            }
            g.position.copy(spawn);
            g.rotation.y = Math.atan2(homeFeet.x - spawn.x, homeFeet.z - spawn.z);
            crewRoot.add(g);
            setCrewAnim(loaded, "idle");
            loaded.mixer?.update(1 / 30);
            if (anchors) {
              plantRootOnDeckY(
                g,
                sampleShipDeckY(
                  groundRay,
                  anchors.meshes.get("hull") ?? anchors.ship,
                  g.position.x,
                  g.position.z,
                  anchors.deckY,
                  anchors.deckY,
                  { smooth: false },
                ),
              );
            }
            // Keep array identity for bag._slotRts (same SlotRt refs)
            const rt = slotRts[i]!;
            rt.root = g;
            rt.crew = loaded;
            rt.lastAnim = "idle";
            rt.pad.position.set(g.position.x, g.position.y + 0.01, g.position.z);
            rt.ring.position.set(g.position.x, g.position.y + 0.04, g.position.z);

            if (anchors) {
              const homeId = anchors.slotHomes[i] ?? ("midship" as DeckPathNodeId);
              const ag = createOpenerCrewAgent(i, homeId, anchors, 1.15 + i * 0.06);
              // Start at planted feet, then walk home via mesh graph
              ag.position.copy(g.position);
              if (onShip) {
                // They look at the camera first and stroll later, one at a time
                ag.yaw = Math.atan2(camera.position.x - g.position.x, camera.position.z - g.position.z);
                ag.waitLeft = 8 + i * 5;
              } else startPathToHome(ag, anchors, "muster");
              ag.position.copy(g.position);
              agents.push(ag);
              console.info(
                `[FloatingIslands] slot${i + 1} ${hero.name} h=${hh.toFixed(2)}m ` +
                  `uuid=${hero.id.slice(0, 8)} deckY=${g.position.y.toFixed(2)} home=${homeId}`,
              );
            } else {
              console.warn(
                `[FloatingIslands] slot${i + 1} no deck anchors — static plant only`,
              );
            }
          } catch (e) {
            console.warn("[FloatingIslands] hero load fail", i, e);
          }
        }

        if (animState) {
          const bag = animState as IslandsAnimState & {
            _agents?: OpenerCrewAgent[];
          };
          bag._agents = agents;
        }
      };

      // Click pads / heroes
      const ray = new THREE.Raycaster();
      const ndc = new THREE.Vector2();
      const onCanvasClick = (ev: MouseEvent) => {
        const rect = renderer.domElement.getBoundingClientRect();
        ndc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
        ndc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
        ray.setFromCamera(ndc, camera);
        const pads = slotRts.map((s) => s.pad);
        const hits = ray.intersectObjects(pads, false);
        if (hits[0]) {
          const i = hits[0].object.userData.slotIndex as number;
          const hero = slotsRef.current[i];
          if (hero) onSelectRef.current?.(i);
          else onCreateRef.current?.(i);
          return;
        }
        // Also click body mesh
        const bodyHits = ray.intersectObjects(crewRoot.children, true);
        for (const h of bodyHits) {
          let o: THREE.Object3D | null = h.object;
          while (o) {
            const idx = slotRts.findIndex((r) => r.root === o);
            if (idx >= 0) {
              onSelectRef.current?.(idx);
              return;
            }
            o = o.parent;
          }
        }
      };
      renderer.domElement.addEventListener("click", onCanvasClick);

      // Camera: opener frames from hull after stairs SI (user ?cuts / local edits win)
      let saved = loadShots();
      const useDeckCam =
        useOpenerFit &&
        anchors &&
        (() => {
          try {
            if (new URLSearchParams(window.location.search).get("cuts")) return false;
            if (localStorage.getItem(STORAGE_KEY)) return false;
          } catch {
            /* */
          }
          return true;
        })();
      if (useDeckCam && anchors) {
        saved = shotsFromDeck(anchors.slotFeet.slice(0, 4), root!);
        shotsLoaded.current = saved;
        setShots(saved);
        console.info(
          `[FloatingIslands] deck cam feet=${anchors.slotFeet.slice(0, 4).map((f) => f.toArray().map((n) => n.toFixed(1)).join(",")).join(" | ")} pos=${saved[1]!.pos.map((n) => n.toFixed(1)).join(",")}`,
        );
      }
      if (saved[0]) applyShot(saved[0]);
      if (onShip && anchors && saved.length) {
        // The sun is behind the sails from here. A soft light from the camera's side shows their faces.
        const at = saved[saved.length - 1]!.pos;
        const faces = new THREE.DirectionalLight(0xffe9cf, 1.5);
        faces.position.set(at[0], at[1] + 4, at[2]);
        faces.target.position.copy(anchors.nodes.get("muster")!.feet);
        scene.add(faces, faces.target);
      }

      setStatus("");
      setReady(true);

      const finishStage = () => {
        if (disposed) return;
        // Lock camera on select stage
        const last = saved[saved.length - 1] ?? saved[0];
        if (last) applyShot(last);
        setStageReady(true);
        onStageReadyRef.current?.();
        void reloadHeroes(slotsRef.current);
      };

      // Auto-play cuts → land on select stage
      if (saved.length >= 1) {
        window.setTimeout(() => {
          if (disposed) return;
          if (saved.length === 1) {
            finishStage();
            return;
          }
          window.dispatchEvent(
            new CustomEvent("warlords-cam-play", {
              detail: {
                shots: saved,
                onProgress: () => {},
                onDone: () => finishStage(),
              },
            }),
          );
        }, 500);
      } else {
        finishStage();
      }

      const cape = createCapeParachuteState(true);
      const unbindCape = bindCapeParachuteKeys(cape);
      const talkables: TalkablePirate[] = [];
      const lordAgents: OpenerCrewAgent[] = [];
      const lordRts: Array<{
        index: number;
        root: THREE.Group;
        crew: Awaited<ReturnType<typeof loadAllPirateLords>>[number];
        lastAnim: OpenerCrewAnim;
      }> = [];
      let boars: PlaygroundBoar[] = [];
      const waterYRef = { y: -8 };
      const islandFeet: THREE.Vector3[] = [];
      root.traverse((o) => {
        const n = o.name || "";
        if (/acqua|water/i.test(n) && (o as THREE.Mesh).isMesh) {
          const box = new THREE.Box3().setFromObject(o);
          if (!box.isEmpty()) waterYRef.y = box.max.y;
        }
        if (/isola|island|sabbia|sand/i.test(n) && (o as THREE.Mesh).isMesh) {
          const box = new THREE.Box3().setFromObject(o);
          if (!box.isEmpty()) {
            const c = box.getCenter(new THREE.Vector3());
            c.y = box.max.y;
            islandFeet.push(c);
          }
        }
      });

      type PlayBag = IslandsAnimState & {
        _slotRts?: SlotRt[];
        _agents?: OpenerCrewAgent[];
        _anchors?: OpenerDeckAnchors | null;
        _ray?: THREE.Raycaster;
        _cape?: ReturnType<typeof createCapeParachuteState>;
        _talkables?: TalkablePirate[];
        _lordAgents?: OpenerCrewAgent[];
        _lordRts?: typeof lordRts;
        _boars?: PlaygroundBoar[];
        _waterY?: number;
        _islandFeet?: THREE.Vector3[];
        _lastHint?: { current: string | null };
      };

      {
        const bag = animState as PlayBag;
        bag._slotRts = slotRts;
        bag._agents = agents;
        bag._anchors = anchors;
        bag._ray = groundRay;
        bag._cape = cape;
        bag._talkables = talkables;
        bag._lordAgents = lordAgents;
        bag._lordRts = lordRts;
        bag._boars = boars;
        bag._waterY = waterYRef.y;
        bag._islandFeet = islandFeet;
        bag._lastHint = lastHintRef;
      }

      // 3 friendly pirates on deck — same mesh path graph as heroes
      try {
        setStatus("Boarding pirates…");
        const lords = await loadAllPirateLords();
        if (!disposed && anchors) {
          lords.forEach((loaded, i) => {
            const homeId = LORD_DECK_HOMES[i] ?? "midship";
            const spawn =
              anchors.nodes.get(homeId)?.feet.clone() ??
              anchors.slotFeet[Math.min(i, 3)]!.clone();
            const c = clampToOpenerShip(spawn.x, spawn.z, anchors.shipBox, 0.92);
            spawn.x = c.x;
            spawn.z = c.z;
            spawn.y = sampleShipDeckY(
              groundRay,
              anchors.meshes.get("hull") ?? anchors.ship,
              spawn.x,
              spawn.z,
              onShip ? spawn.y : anchors.deckY,
              onShip ? spawn.y : anchors.deckY,
              { smooth: false },
            );
            const g = loaded.root;
            g.position.copy(spawn);
            crewRoot.add(g);
            const slotIndex = 100 + i;
            const ag = createOpenerCrewAgent(
              slotIndex,
              homeId,
              anchors,
              loaded.def.deckMode === "wander" ? 1.35 : 0.9,
            );
            ag.position.copy(spawn);
            if (onShip || loaded.def.deckMode === "station") {
              // Stay at post — empty path
              ag.path = [];
              ag.goal = homeId;
              ag.anim = "idle";
            } else {
              startPathToHome(ag, anchors, "muster");
              ag.position.copy(spawn);
            }
            lordAgents.push(ag);
            lordRts.push({
              index: slotIndex,
              root: g,
              crew: loaded,
              lastAnim: "idle",
            });
            talkables.push({
              id: loaded.def.id,
              name: loaded.def.name,
              title: loaded.def.title,
              root: g,
              lines: PIRATE_GREETINGS[loaded.def.id] || [],
            });
            if (loaded.setGait) loaded.setGait(false, 0);
            else setCrewAnim(loaded, "idle");
            loaded.mixer?.update(1 / 30);
          });
          console.info(
            `[FloatingIslands] pirates=${lords.length} from scene(2) playground`,
          );
        }
      } catch (e) {
        console.warn("[FloatingIslands] pirates", e);
      }
      if (!disposed) setStatus("");

      try {
        const faunaRoot = new THREE.Group();
        faunaRoot.name = "PlaygroundFauna";
        scene.add(faunaRoot);
        boars = await spawnPlaygroundBoars(
          faunaRoot,
          islandFeet.length
            ? islandFeet
            : [
                new THREE.Vector3(8, waterYRef.y + 0.4, 16),
                new THREE.Vector3(-9, waterYRef.y + 0.4, 18),
              ],
        );
        (animState as PlayBag)._boars = boars;
      } catch (e) {
        console.warn("[FloatingIslands] fauna", e);
      }

      const onTalk = (ev: KeyboardEvent) => {
        if (ev.code !== "KeyE" || ev.repeat) return;
        const sel = selectedRef.current;
        const from =
          sel != null && slotRts[sel]?.root
            ? slotRts[sel]!.root!.position
            : camera.position;
        const near = nearestTalkable(from, talkables);
        if (!near) return;
        talkTickRef.current += 1;
        setTalkLine(`${near.name}: ${nextGreeting(near, talkTickRef.current)}`);
        window.setTimeout(() => setTalkLine(null), 5200);
      };
      window.addEventListener("keydown", onTalk);

      const onReloadHeroes = () => {
        void reloadHeroes(slotsRef.current);
      };
      window.addEventListener("warlords-stage-reload-heroes", onReloadHeroes);

      (window as unknown as { __fiExtraDispose?: () => void }).__fiExtraDispose =
        () => {
          window.removeEventListener(
            "warlords-stage-reload-heroes",
            onReloadHeroes,
          );
          window.removeEventListener("keydown", onTalk);
          unbindCape();
          renderer.domElement.removeEventListener("click", onCanvasClick);
        };
    })();

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      try {
        (window as unknown as { __fiExtraDispose?: () => void }).__fiExtraDispose?.();
        delete (window as unknown as { __fiExtraDispose?: () => void }).__fiExtraDispose;
      } catch {
        /* */
      }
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

  // Reload 3D heroes when roster changes after stage is ready
  useEffect(() => {
    if (!stageReady) return;
    window.dispatchEvent(new Event("warlords-stage-reload-heroes"));
  }, [stageReady, slots.map((s) => (s ? `${s.id}:${s.prefabId ?? ""}:${JSON.stringify(s.saved ?? null)}` : "e")).join("|")]);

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
    <div className={`absolute inset-0 w-full h-full isolate ${className}`}>
      <div ref={mountRef} className="absolute inset-0 w-full h-full z-0 touch-none" />

      {showCombatHud && ready && (
        <FoundryCombatHud
          heroName={selectedIndex != null ? slots[selectedIndex]?.name : null}
          level={selectedIndex != null ? slots[selectedIndex]?.level : null}
          classId={selectedIndex != null ? slots[selectedIndex]?.classId : null}
          targetName={talkLine?.split(":")[0]?.trim() ?? "Deck"}
          className="z-[16]"
        />
      )}

      {ready && (talkLine || promptHint) && (
        <div className="absolute left-1/2 -translate-x-1/2 bottom-60 z-[25] pointer-events-none flex flex-col items-center gap-1.5 max-w-[min(92vw,28rem)]">
          {talkLine && (
            <div className="px-3 py-2 rounded-lg border border-amber-400/40 bg-black/75 text-amber-50 text-sm text-center shadow-lg">
              {talkLine}
            </div>
          )}
          {promptHint && !talkLine && (
            <div className="px-2.5 py-1 rounded bg-black/55 text-sky-100/90 text-[11px] font-display tracking-wide">
              {promptHint}
            </div>
          )}
        </div>
      )}

      {status && (
        <div className="absolute inset-0 z-[60] flex items-center justify-center bg-black/50 pointer-events-none">
          <p className="font-display text-amber-100 tracking-wider text-sm">{status}</p>
        </div>
      )}

      {/* Camera-cut dock — studio/dev only (?studio=1 or startEditing). Not product hub. */}
      {studioCam && (
      <div
        className={`fixed left-3 z-[200] pointer-events-auto flex flex-col gap-2 ${
          editing ? "top-24 bottom-36 w-[min(17.5rem,calc(100vw-1.5rem))]" : "top-1/2 -translate-y-1/2"
        }`}
      >
        {/* Collapsed: just Edit + Play so it never fights top/bottom hub chrome */}
        <div className="flex flex-col gap-2 rounded-xl border border-amber-500/35 bg-black/85 backdrop-blur-md p-2 shadow-[0_8px_32px_rgba(0,0,0,0.65)]">
          <div className="text-[9px] font-display uppercase tracking-[0.2em] text-amber-200/70 px-1">
            Camera cuts
          </div>
          <button
            type="button"
            onClick={() => {
              if (playing) onStop();
              setEditing((v) => !v);
            }}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border-2 font-display text-xs uppercase tracking-wider ${
              editing
                ? "border-amber-400 bg-amber-500/25 text-amber-50"
                : "border-amber-400/70 bg-amber-600/90 text-black hover:bg-amber-500"
            }`}
          >
            {editing ? <X className="w-4 h-4" /> : <Pencil className="w-4 h-4" />}
            {editing ? "Close" : "Edit"}
          </button>
          {playing ? (
            <button
              type="button"
              onClick={onStop}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-red-400/50 bg-red-950/50 text-red-100 font-display text-xs uppercase tracking-wider"
            >
              <Square className="w-3.5 h-3.5" /> Stop
            </button>
          ) : (
            <button
              type="button"
              disabled={!ready || shots.length < 1}
              onClick={onPlay}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-400/40 bg-emerald-950/40 text-emerald-100 font-display text-xs uppercase tracking-wider disabled:opacity-35"
              title="Play camera path through your cuts"
            >
              <CirclePlay className="w-3.5 h-3.5" /> Play
            </button>
          )}
          {!editing && ready && (
            <p className="text-[9px] text-white/55 font-display px-1 leading-snug max-w-[10rem]">
              Drag canvas to orbit. Open Edit to capture stills.
            </p>
          )}
          {!editing && shots.length > 0 && (
            <p className="text-[9px] text-amber-200/70 font-display px-1">
              {shots.length} cut{shots.length === 1 ? "" : "s"} saved
            </p>
          )}
        </div>

        {/* Expanded editor panel — still left only, clears top bar + bottom HUD */}
        {editing && (
          <div className="flex-1 min-h-0 flex flex-col rounded-xl border border-amber-500/30 bg-black/90 backdrop-blur-md p-2.5 shadow-xl overflow-hidden">
            <button
              type="button"
              onClick={onCapture}
              disabled={!ready}
              className="shrink-0 inline-flex items-center justify-center gap-2 w-full px-3 py-3 rounded-lg border-2 border-amber-300 bg-gradient-to-b from-amber-500 to-amber-800 text-black font-display text-xs font-bold uppercase tracking-wider disabled:opacity-40"
            >
              <Camera className="w-4 h-4" /> Capture view
            </button>
            <p className="shrink-0 mt-2 text-[10px] text-slate-400 font-display leading-snug">
              1) Drag to frame · 2) Capture · 3) Move · 4) Capture · Play
            </p>
            <p className="shrink-0 mt-1 text-[9px] text-amber-200/80 font-display leading-snug">
              Browser cache is backup only. Use Download JSON or Copy link to keep / share cuts.
            </p>
            <div className="shrink-0 mt-2 flex flex-col gap-1.5">
              <button
                type="button"
                disabled={shots.length < 1}
                onClick={() => {
                  downloadCutsJson(shots);
                  setShareHint("Downloaded .json — send that file to keep the edit");
                  window.setTimeout(() => setShareHint(null), 4000);
                }}
                className="inline-flex items-center justify-center gap-1.5 px-2 py-1.5 rounded border border-sky-400/40 bg-sky-950/40 text-sky-100 font-display text-[10px] uppercase tracking-wider disabled:opacity-35"
              >
                <Download className="w-3.5 h-3.5" /> Download JSON
              </button>
              <button
                type="button"
                disabled={shots.length < 1}
                onClick={() => {
                  const ok = copyShareUrl(shots);
                  setShareHint(ok ? "Share URL copied to clipboard" : "Copy failed — use Download");
                  window.setTimeout(() => setShareHint(null), 4000);
                }}
                className="inline-flex items-center justify-center gap-1.5 px-2 py-1.5 rounded border border-violet-400/40 bg-violet-950/40 text-violet-100 font-display text-[10px] uppercase tracking-wider disabled:opacity-35"
              >
                <Link2 className="w-3.5 h-3.5" /> Copy share link
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-1.5 px-2 py-1.5 rounded border border-emerald-400/40 bg-emerald-950/40 text-emerald-100 font-display text-[10px] uppercase tracking-wider"
              >
                <Upload className="w-3.5 h-3.5" /> Import JSON
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const reader = new FileReader();
                  reader.onload = () => {
                    try {
                      const data = JSON.parse(String(reader.result || "{}"));
                      const list = Array.isArray(data?.shots)
                        ? data.shots
                        : Array.isArray(data)
                          ? data
                          : null;
                      if (!list?.length) {
                        setShareHint("Invalid cuts file");
                        return;
                      }
                      setShots(list as CamShot[]);
                      setActiveShot(0);
                      setShareHint(`Imported ${list.length} cuts`);
                      window.dispatchEvent(
                        new CustomEvent("warlords-cam-go", { detail: 0 }),
                      );
                    } catch {
                      setShareHint("Could not parse JSON");
                    }
                    window.setTimeout(() => setShareHint(null), 4000);
                  };
                  reader.readAsText(f);
                  e.target.value = "";
                }}
              />
              {shareHint && (
                <p className="text-[9px] text-emerald-200/90 font-display leading-snug">{shareHint}</p>
              )}
            </div>
            <div className="shrink-0 mt-1 flex flex-wrap gap-2">
              {shots.length > 0 && (
                <button
                  type="button"
                  onClick={onClearAll}
                  className="text-[9px] uppercase tracking-wider text-red-300/80 hover:text-red-200"
                >
                  Clear all
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  try {
                    localStorage.removeItem(STORAGE_KEY);
                  } catch {
                    /* */
                  }
                  setShots(DEFAULT_ISLANDS_CUTS.map((s) => ({ ...s }) as CamShot));
                  setActiveShot(0);
                  setShareHint("Restored baked default 4-shot path");
                  window.dispatchEvent(new CustomEvent("warlords-cam-go", { detail: 0 }));
                  window.setTimeout(() => setShareHint(null), 3000);
                }}
                className="text-[9px] uppercase tracking-wider text-amber-200/80 hover:text-amber-100"
              >
                Reset to default path
              </button>
            </div>

            <div className="mt-2 flex-1 min-h-0 overflow-y-auto flex flex-col gap-2 pr-0.5">
              {shots.length === 0 && (
                <p className="text-[11px] text-slate-500 py-3 px-1">
                  No cuts yet. Orbit the islands, then Capture view.
                </p>
              )}
              {shots.map((s, i) => (
                <div
                  key={s.id}
                  className={`relative rounded-lg overflow-hidden border ${
                    activeShot === i
                      ? "border-amber-400 ring-1 ring-amber-300/40"
                      : "border-white/15"
                  } bg-black/60`}
                >
                  <button type="button" className="block w-full text-left" onClick={() => goShot(i)}>
                    {s.thumb ? (
                      <img src={s.thumb} alt="" className="w-full h-20 object-cover" />
                    ) : (
                      <div className="w-full h-14 bg-slate-800 flex items-center justify-center text-slate-500 text-[10px]">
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
                className="shrink-0 py-3 rounded-lg border border-dashed border-amber-500/30 text-amber-200/50 hover:text-amber-100 hover:border-amber-400/50 flex items-center justify-center gap-1"
              >
                <Plus className="w-4 h-4" />
                <span className="text-[9px] uppercase">Add cut</span>
              </button>
            </div>

            {shots.length > 1 && (
              <div className="shrink-0 flex items-center gap-1.5 mt-2 pt-2 border-t border-white/10">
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
                      width: `${
                        playing
                          ? playProgress * 100
                          : shots.length <= 1
                            ? 0
                            : (activeShot / (shots.length - 1)) * 100
                      }%`,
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
        )}
      </div>
      )}
    </div>
  );
}
