/**
 * Warlords hub scene — clean opener airship (no pink bird junk).
 *
 * SSOT mesh: GrudgeBuilder `models/airship-zone/opener-scene.glb`
 *   → public `/assets/world/airship/opener-scene.glb`
 * Legacy fallback: interdimensional_floating_islands.glb (has pink decoys).
 *
 * Edit mode: free orbit, Capture shot, Play cuts.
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
import {
  buildIslandsShipDeck,
  makeStationPad,
  sampleIslandsGroundY,
  ISLANDS_DECK_STATIONS,
  ISLANDS_SLOT_HOME,
  type IslandsShipDeck,
} from "./islandsDeckStations";
import {
  createCrewAgent,
  updateCrewAgent,
  type CrewAgentState,
  type CrewAnimHint,
} from "./deck/DeckCrewAI";
import { pathBetween, type DeckLocId } from "./deck/DeckLocations";

/**
 * Primary = clean Warlords opener (scene 2 bake, no pink birds).
 * Matches grudgewarlords.com /airship-zone AIRSHIP_ZONE_PATHS.airship.
 */
const SCENE_URLS = [
  "/assets/world/airship/opener-scene.glb",
  "/models/airship-zone/opener-scene.glb",
  // Legacy only if opener missing (pink decoys — avoid)
  "/assets/world/airship/interdimensional_floating_islands.glb",
  "/assets/world/interdimensional_floating_islands.glb",
];

/** Same SI span as GrudgeBuilder airshipScenePolish OPENER_SCENE_TARGET_SPAN_M */
const OPENER_TARGET_SPAN_M = 72;
/** Old pink islands scene was fit to ~90 m */
const LEGACY_ISLANDS_SPAN_M = 90;

/** v3 — opener-scene deck framing (ignore v2 islands-only cuts) */
const STORAGE_KEY = "warlords_islands_cam_cuts_v3";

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
function shotsFromDeck(deckCenter: THREE.Vector3, deckY: number, shipLenM: number): CamShot[] {
  const look: [number, number, number] = [deckCenter.x, deckY + 0.4, deckCenter.z];
  const r = Math.max(shipLenM * 0.55, 12);
  const h = Math.max(shipLenM * 0.38, 8);
  return [
    {
      id: "shot_opener_establish",
      pos: [deckCenter.x + r * 0.55, deckY + h * 1.15, deckCenter.z + r * 0.35],
      look,
      label: "Open",
      duration: 2.6,
    },
    {
      id: "shot_opener_select",
      pos: [deckCenter.x + r * 0.32, deckY + h * 0.72, deckCenter.z + r * 0.18],
      look,
      label: "Select stage",
      duration: 2.2,
    },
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
  showCombatHud: _showCombatHud,
  showBottomActions: _showBottomActions,
}: FloatingIslandsCinemaProps) {
  void _minimalChrome;
  void _showSlotCircles;
  void _showEditButton;
  void _showCombatHud;
  void _showBottomActions;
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
  useEffect(() => {
    saveShotsLocal(shots);
  }, [shots]);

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
            lastAnim: CrewAnimHint;
          }>;
          _agents?: CrewAgentState[];
          _deck?: IslandsShipDeck | null;
          _groundMeshes?: THREE.Object3D[];
          _ray?: THREE.Raycaster;
        };
        const agents = bag._agents;
        const deck = bag._deck;
        const groundMeshes = bag._groundMeshes;
        const ray = bag._ray;
        const now = performance.now() / 1000;

        if (agents && bag._slotRts && deck) {
          const worldPos = (id: DeckLocId) =>
            deck.locWorld.get(id)?.clone() ?? deck.muster.clone();

          for (const agent of agents) {
            updateCrewAgent(agent, dt, now, camera.position, worldPos);
            // Plant feet on hull / deck
            if (ray && groundMeshes?.length) {
              agent.position.y = sampleIslandsGroundY(
                ray,
                groundMeshes,
                agent.position.x,
                agent.position.z,
                agent.position.y,
                deck.deckY + (ISLANDS_DECK_STATIONS[agent.slotIndex]?.yLift ?? 0),
              );
            }
            const rt = bag._slotRts[agent.slotIndex];
            if (!rt?.root || !rt.crew) continue;
            rt.root.position.copy(agent.position);
            rt.root.rotation.y = agent.yaw;
            const want: CrewAnimHint = agent.anim === "walk" ? "walk" : "idle";
            if (rt.lastAnim !== want) {
              setCrewAnim(rt.crew, want);
              rt.lastAnim = want;
            }
            rt.crew.mixer?.update(dt);
          }
        } else if (bag._slotRts) {
          for (const rt of bag._slotRts) {
            rt.crew?.mixer?.update(dt);
          }
        }

        if (bag._slotRts) {
          for (const rt of bag._slotRts) {
            const sel = selectedRef.current === rt.index;
            rt.ring.visible = sel;
            const mat = rt.pad.material as THREE.MeshBasicMaterial;
            mat.opacity = sel ? 0.55 : rt.crew ? 0.36 : 0.22;
            // Green pad when empty / assigned; gold when selected
            mat.color.setHex(sel ? 0xffe08a : rt.crew ? 0x4ade80 : 0x86efac);
          }
        }
      }

      renderer.render(scene, camera);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    setStatus("Loading opener-scene.glb (clean airship)…");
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
        setStatus("Failed to load opener-scene.glb");
        return;
      }
      const isOpener = /opener-scene/i.test(loadedUrl);
      if (!isOpener) {
        console.warn(
          "[FloatingIslands] using LEGACY pink islands GLB — prefer opener-scene.glb",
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

      // Pink bird junk ONLY on legacy islands bake — opener-scene is clean
      let birdsHidden = 0;
      if (!isOpener) {
        birdsHidden = stripUntexturedBirds(root);
        console.info("[FloatingIslands] hid pink/bird decoys:", birdsHidden);
      } else {
        console.info("[FloatingIslands] opener-scene — skip pink strip (clean bake)");
      }

      // SI fit: opener 72 m (Warlords airship-zone SSOT); legacy islands 90 m
      root.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(root);
      const size = box.getSize(new THREE.Vector3());
      const longest = Math.max(size.x, size.y, size.z, 1);
      const target = isOpener ? OPENER_TARGET_SPAN_M : LEGACY_ISLANDS_SPAN_M;
      if (longest > 0.01) {
        const sc = target / longest;
        if (Math.abs(sc - 1) > 0.02) root.scale.multiplyScalar(sc);
      }
      root.updateMatrixWorld(true);
      const box2 = new THREE.Box3().setFromObject(root);
      const c = box2.getCenter(new THREE.Vector3());
      root.position.x -= c.x;
      root.position.z -= c.z;
      root.position.y -= box2.min.y;
      scene.add(root);

      if (!isOpener) {
        const birdsHidden2 = stripUntexturedBirds(root);
        birdsHidden += birdsHidden2;
        if (birdsHidden2 > 0) {
          console.info("[FloatingIslands] post-fit hid pink/bird decoys:", birdsHidden2);
        }
      }

      animState = buildIslandsAnimState(root);
      animState.hiddenBirds = birdsHidden;
      // Waterfall addons only make sense on the big islands bake
      if (!isOpener) {
        await attachWaterfallAddons(root, scene, animState);
      }
      console.info(
        `[FloatingIslands] scene=${isOpener ? "opener" : "legacy"} water=${animState.waterMats.length} grass=${animState.grassMats.length} cloud=${animState.cloudMats.length} bob=${animState.bobbers.length} falls=${animState.waterfallCount}`,
      );

      // ── 4-hero deck stations on The Grudge (user greens 1–4) + pathfinding ──
      const stageHint = new THREE.Vector3(
        SELECT_STAGE_CENTER.x,
        SELECT_STAGE_CENTER.y,
        SELECT_STAGE_CENTER.z,
      );
      // Prefer hull center after SI fit for opener (stage hint is legacy islands)
      root.updateMatrixWorld(true);
      const sceneBox = new THREE.Box3().setFromObject(root);
      const sceneCtr = sceneBox.getCenter(new THREE.Vector3());
      if (isOpener) {
        stageHint.set(sceneCtr.x, sceneBox.min.y + sceneBox.getSize(new THREE.Vector3()).y * 0.35, sceneCtr.z);
      }
      const deck = buildIslandsShipDeck(root, stageHint);
      if (!deck) {
        console.warn(
          "[FloatingIslands] airship hull not found — pads fall back to stage center",
        );
      }

      const crewRoot = new THREE.Group();
      crewRoot.name = "WarlordsDeckCrew";
      scene.add(crewRoot);

      type SlotRt = {
        index: number;
        pad: THREE.Mesh;
        ring: THREE.Mesh;
        root: THREE.Group | null;
        crew: LoadedCrew | null;
        lastAnim: CrewAnimHint;
      };

      const fallbackFeet = (i: number) => {
        const base = deck?.muster ?? stageHint;
        return new THREE.Vector3(base.x + (i - 1.5) * 1.35, base.y, base.z);
      };

      let agents: CrewAgentState[] = [];
      const groundMeshes: THREE.Object3D[] = deck ? [deck.ship, root] : [root];
      const groundRay = new THREE.Raycaster();

      const plant = (x: number, z: number, fallbackY: number) =>
        sampleIslandsGroundY(groundRay, groundMeshes, x, z, fallbackY, fallbackY);

      // Re-plant station feet on real mesh top (balloon AABB was high)
      if (deck) {
        for (let i = 0; i < 4; i++) {
          const f = deck.slotFeet[i]!;
          f.y = plant(f.x, f.z, f.y);
          deck.locWorld.set(ISLANDS_SLOT_HOME[i]!, f.clone());
        }
        deck.muster.y = plant(deck.muster.x, deck.muster.z, deck.muster.y);
        for (const [id, p] of deck.locWorld) {
          if (ISLANDS_SLOT_HOME.includes(id)) continue;
          p.y = plant(p.x, p.z, p.y);
        }
      }

      const slotRts: SlotRt[] = [0, 1, 2, 3].map((i) => {
        const st = ISLANDS_DECK_STATIONS[i]!;
        const feet = deck?.slotFeet[i]?.clone() ?? fallbackFeet(i);
        const pad = makeStationPad(feet, st.greenR * 0.55, 0x86efac);
        pad.userData.slotIndex = i;
        crewRoot.add(pad);
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(st.greenR * 0.58, st.greenR * 0.68, 32),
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
        return { index: i, pad, ring, root: null, crew: null, lastAnim: "idle" as CrewAnimHint };
      });

      const reloadHeroes = async (next: (FoundryCrewHero | null)[]) => {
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
          const homeFeet = deck?.slotFeet[i]?.clone() ?? fallbackFeet(i);
          const muster = deck?.muster.clone() ?? homeFeet.clone();
          try {
            const loaded = await loadFoundryCrewHero(hero);
            if (disposed) return;
            if (loaded.heightM <= 0 || loaded.root.userData.pipeline === "failed") {
              console.error(
                `[FloatingIslands] slot${i + 1} ${hero.name} deploy FAILED — skip (no 100× capsule)`,
              );
              continue;
            }
            // deployGrudge6 is SI SSOT — never multiply scale again
            const hh = loaded.heightM;
            if (hh > 3.5 || hh < 0.9) {
              console.warn(
                `[FloatingIslands] slot${i + 1} height ${hh.toFixed(2)}m outside SI human band (expect ~1.8m)`,
              );
            } else {
              console.info(
                `[FloatingIslands] slot${i + 1} ${hero.name} h=${hh.toFixed(2)}m → pathfind to green #${i + 1}`,
              );
            }

            const g = loaded.root;
            // Spawn at midship muster, then AI pathfinds to green home
            const spawn = muster.clone();
            spawn.y = plant(spawn.x, spawn.z, homeFeet.y);
            g.position.copy(spawn);
            g.rotation.y = Math.atan2(
              homeFeet.x - spawn.x,
              homeFeet.z - spawn.z,
            );
            crewRoot.add(g);
            setCrewAnim(loaded, "idle");
            loaded.mixer?.update(1 / 30);
            slotRts[i] = {
              ...slotRts[i]!,
              root: g,
              crew: loaded,
              lastAnim: "idle",
            };

            const homeId = (ISLANDS_SLOT_HOME[i] ?? "stairs_mid") as DeckLocId;
            const ag = createCrewAgent({
              slotIndex: i,
              homeId,
              walkSpeed: 1.2 + i * 0.06,
              seed: 40 + i * 23,
              mode: "patrol",
            });
            // Start at muster; pathfind along deck graph → green home
            ag.position.copy(spawn);
            ag.currentLoc = "stairs_mid";
            ag.pathIndex = 0;
            ag.goal = { kind: "goto", targetId: homeId };
            const path = pathBetween("stairs_mid", homeId);
            ag.path = path.length > 1 ? path.slice(1) : [homeId];
            ag.anim = "walk";
            agents.push(ag);
          } catch (e) {
            console.warn("[FloatingIslands] hero load fail", i, e);
          }
        }

        // Keep bag in sync for tick
        if (animState) {
          const bag = animState as IslandsAnimState & {
            _agents?: CrewAgentState[];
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

      // Camera: opener uses deck-derived framing (stale islands cuts ignored via v3 key).
      // User share URL / local edits still win via loadShots().
      let saved = loadShots();
      const useDeckCam =
        isOpener &&
        deck &&
        // Only replace baked DEFAULT_ISLANDS_CUTS — keep user edits / ?cuts=
        (() => {
          try {
            if (new URLSearchParams(window.location.search).get("cuts")) return false;
            if (localStorage.getItem(STORAGE_KEY)) return false;
          } catch {
            /* */
          }
          return true;
        })();
      if (useDeckCam && deck) {
        const shipLen = Math.max(deck.size.x, deck.size.z, 16);
        saved = shotsFromDeck(deck.center, deck.deckY, shipLen);
        setShots(saved);
        console.info(
          `[FloatingIslands] opener deck cam LOA=${shipLen.toFixed(1)}m deckY=${deck.deckY.toFixed(2)}`,
        );
      }
      if (saved[0]) applyShot(saved[0]);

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

      {
        const bag = animState as IslandsAnimState & {
          _slotRts?: SlotRt[];
          _agents?: CrewAgentState[];
          _deck?: IslandsShipDeck | null;
          _groundMeshes?: THREE.Object3D[];
          _ray?: THREE.Raycaster;
        };
        bag._slotRts = slotRts;
        bag._agents = agents;
        bag._deck = deck;
        bag._groundMeshes = groundMeshes;
        bag._ray = groundRay;
      }

      const onReloadHeroes = () => {
        void reloadHeroes(slotsRef.current);
      };
      window.addEventListener("warlords-stage-reload-heroes", onReloadHeroes);

      // stash cleanup on local
      (window as unknown as { __fiExtraDispose?: () => void }).__fiExtraDispose = () => {
        window.removeEventListener("warlords-stage-reload-heroes", onReloadHeroes);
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
  }, [stageReady, slots.map((s) => s?.id ?? "e").join("|")]);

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

      {status && (
        <div className="absolute inset-0 z-[60] flex items-center justify-center bg-black/50 pointer-events-none">
          <p className="font-display text-amber-100 tracking-wider text-sm">{status}</p>
        </div>
      )}

      {/*
        Camera-cut dock: LEFT mid-rail ONLY.
        Never top-right (hub title/slots) or bottom strip (enter play destinations).
      */}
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
    </div>
  );
}
