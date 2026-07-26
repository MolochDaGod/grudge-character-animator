/**
 * Warlords Foundry hub — real flying airship + floating islands GLBs
 * (downloaded assets), 4 grudge6 crew, cinema camera.
 *
 * NOT procedural pedestals / wood boxes.
 * Plate: scene_airship.png (Puter "The Grudge" mood).
 * Env GLBs: airship_port / airship + interdimensional_floating_islands.
 *
 * Puter grudgewar is 2D lobby — this is the 3D Foundry warlords product surface.
 */
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { SLOT_HOME } from "./deck/DeckLocations";
import {
  createCrewAgent,
  lockAgentToCamera,
  type CrewAgentState,
  type CrewAnimHint,
} from "./deck/DeckCrewAI";
import {
  loadFoundryCrewHero,
  setCrewAnim,
  type FoundryCrewHero,
  type LoadedCrew,
} from "./foundryCrewLoader";
import { loadWarlordsSkyEnv, WARLORDS_FOUNDRY_ENV } from "./loadWarlordsSkyEnv";
import { assetUrl } from "../../config/assets";

export interface WarlordsAirshipCinemaProps {
  slots: (FoundryCrewHero | null)[];
  selectedIndex: number | null;
  onSelectSlot: (index: number) => void;
  onCreateSlot: (index: number) => void;
  className?: string;
}

/** Defaults replaced after env load from ship AABB */
const ESTABLISH = {
  pos: new THREE.Vector3(0.5, 6.5, 16),
  look: new THREE.Vector3(0, 1.4, 0),
};
const INTRO_HIGH = {
  pos: new THREE.Vector3(3, 22, 32),
  look: new THREE.Vector3(0, 2, -2),
};
const INTRO_DESCEND_S = 3.4;

const STATIONS = [
  { label: "Helm", role: "At the wheel" },
  { label: "Main battery", role: "Large cannons" },
  { label: "Fore guns", role: "Forward guns" },
  { label: "Crow's line", role: "Mast watch" },
];

interface SlotRt {
  index: number;
  heroId: string | null;
  root: THREE.Group | null;
  crew: LoadedCrew | null;
  lastAnim: CrewAnimHint;
}

export function WarlordsAirshipCinema({
  slots,
  selectedIndex,
  onSelectSlot,
  onCreateSlot,
  className = "",
}: WarlordsAirshipCinemaProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const selectedRef = useRef(selectedIndex);
  selectedRef.current = selectedIndex;
  const [status, setStatus] = useState("Loading flying airship…");
  const [ready, setReady] = useState(false);

  const runRef = useRef<{
    dispose: () => void;
    setSelection: (idx: number | null) => void;
    reload: (s: (FoundryCrewHero | null)[]) => Promise<void>;
  } | null>(null);

  const slotsKey = slots
    .map((s) => (s ? `${s.id}:${s.raceId}:${s.level}` : "empty"))
    .join("|");

  const plateUrl = assetUrl(WARLORDS_FOUNDRY_ENV.plate);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    let disposed = false;

    const w0 = Math.max(el.clientWidth, 4);
    const h0 = Math.max(el.clientHeight, 4);

    const scene = new THREE.Scene();
    // Light fog so distant islands stay visible
    scene.fog = new THREE.FogExp2(0x1a1410, 0.0065);
    scene.background = null;

    // FOV matches loadWarlordsSkyEnv cameraFromShipBox (CINEMA_VFOV_DEG = 38)
    const camera = new THREE.PerspectiveCamera(38, w0 / h0, 0.15, 400);
    camera.position.copy(INTRO_HIGH.pos);
    camera.lookAt(INTRO_HIGH.look);

    const camPos = INTRO_HIGH.pos.clone();
    const camLook = INTRO_HIGH.look.clone();
    const camPosT = ESTABLISH.pos.clone();
    const camLookT = ESTABLISH.look.clone();
    let introElapsed = 0;
    let introDone = false;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    renderer.setSize(w0, h0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    el.innerHTML = "";
    el.appendChild(renderer.domElement);
    renderer.domElement.style.cssText =
      "width:100%;height:100%;display:block;touch-action:none;";

    scene.add(new THREE.AmbientLight(0xffe8c8, 0.5));
    scene.add(new THREE.HemisphereLight(0xfff0d8, 0x3a2a18, 0.7));
    const sun = new THREE.DirectionalLight(0xfff2d0, 1.4);
    sun.position.set(10, 20, 12);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    scene.add(sun);
    scene.add(new THREE.DirectionalLight(0x88aacc, 0.4).translateX(-12));
    const rim = new THREE.PointLight(0xff6622, 0.9, 30);
    rim.position.set(-3, 4, 3);
    scene.add(rim);

    const crewRoot = new THREE.Group();
    scene.add(crewRoot);

    const rings: THREE.Mesh[] = [];
    const plusGroups: THREE.Group[] = [];
    const slotRuntimes: SlotRt[] = [0, 1, 2, 3].map((index) => ({
      index,
      heroId: null,
      root: null,
      crew: null,
      lastAnim: "idle" as CrewAnimHint,
    }));
    let agents: CrewAgentState[] = [];
    let deckOrigin = new THREE.Vector3(0, 0.12, 0.2);

    // Slot offsets on deck (metres) — scaled ship ~18 m long
    const SLOT_OFFSET = [
      new THREE.Vector3(-2.8, 0, 0.15),
      new THREE.Vector3(-1.0, 0, 0.12),
      new THREE.Vector3(0.9, 0, 0.12),
      new THREE.Vector3(2.6, 0, 0.1),
    ];

    for (let i = 0; i < 4; i++) {
      const off = SLOT_OFFSET[i]!;
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.42, 0.58, 40),
        new THREE.MeshBasicMaterial({
          color: 0xd4a017,
          transparent: true,
          opacity: 0.55,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.copy(off);
      ring.position.y = 0.08;
      ring.userData.slotIndex = i;
      crewRoot.add(ring);
      rings.push(ring);

      const plus = new THREE.Group();
      const mat = new THREE.MeshBasicMaterial({
        color: 0xf6c945,
        transparent: true,
        opacity: 0.8,
      });
      plus.add(new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 0.08), mat));
      plus.add(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.55, 0.08), mat));
      plus.position.copy(off);
      plus.position.y = 1.3;
      plus.userData.slotIndex = i;
      crewRoot.add(plus);
      plusGroups.push(plus);
    }

    const clock = new THREE.Clock();
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    function worldSlotPos(i: number): THREE.Vector3 {
      const off = SLOT_OFFSET[i]!;
      return new THREE.Vector3(
        deckOrigin.x + off.x,
        deckOrigin.y + 0.02,
        deckOrigin.z + off.z,
      );
    }

    async function reload(next: (FoundryCrewHero | null)[]) {
      if (disposed) return;
      agents = [];
      for (let i = 0; i < 4; i++) {
        if (!next[i]) continue;
        const home = SLOT_HOME[i] ?? "midship";
        const ag = createCrewAgent({
          slotIndex: i,
          homeId: home,
          walkSpeed: 1.1 + i * 0.06,
          seed: 21 + i * 77,
        });
        // Re-home agent to our deck pad offsets (not abstract deck graph Y)
        const p = worldSlotPos(i);
        ag.position.copy(p);
        agents.push(ag);
      }

      for (let i = 0; i < 4; i++) {
        const rt = slotRuntimes[i]!;
        const hero = next[i] ?? null;
        plusGroups[i]!.visible = !hero;
        if (rt.root) {
          crewRoot.remove(rt.root);
          rt.crew?.mixer?.stopAllAction();
          rt.root = null;
          rt.crew = null;
        }
        rt.heroId = hero?.id ?? null;
        if (!hero) continue;
        try {
          setStatus(`Boarding ${hero.name}…`);
          const loaded = await loadFoundryCrewHero(hero);
          if (disposed) return;
          const g = loaded.root;
          const p = worldSlotPos(i);
          g.position.copy(p);
          g.userData.slotIndex = i;
          crewRoot.add(g);
          rt.root = g;
          rt.crew = loaded;
          setCrewAnim(loaded, "idle");
        } catch (e) {
          console.error("[WarlordsAirship] crew", i, e);
        }
      }
      if (!disposed) {
        setStatus("");
        setReady(true);
        setSelection(selectedRef.current);
      }
    }

    function setSelection(idx: number | null) {
      rings.forEach((ring, i) => {
        const mat = ring.material as THREE.MeshBasicMaterial;
        const sel = idx === i && !!slotRuntimes[i]?.heroId;
        mat.color.setHex(sel ? 0x4ade80 : 0xd4a017);
        mat.opacity = sel ? 0.95 : 0.5;
        ring.scale.setScalar(sel ? 1.15 : 1);
      });
      for (const ag of agents) {
        const isSel = idx === ag.slotIndex && !!slotRuntimes[ag.slotIndex]?.heroId;
        lockAgentToCamera(ag, isSel);
        if (isSel) {
          const p = ag.position;
          camPosT.set(p.x * 0.35 + 0.5, p.y + 2.8, p.z + 5.2);
          camLookT.set(p.x, p.y + 1.45, p.z);
        }
      }
      if (idx == null || !slotRuntimes[idx]?.heroId) {
        camPosT.copy(ESTABLISH.pos);
        camLookT.copy(ESTABLISH.look);
      }
    }

    const onClick = (ev: MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const objs: THREE.Object3D[] = [...rings, ...plusGroups];
      slotRuntimes.forEach((rt) => {
        if (rt.root) objs.push(rt.root);
      });
      const hits = raycaster.intersectObjects(objs, true);
      if (!hits.length) return;
      let o: THREE.Object3D | null = hits[0]!.object;
      while (o) {
        if (typeof o.userData.slotIndex === "number") {
          const i = o.userData.slotIndex as number;
          if (slotRuntimes[i]?.heroId) onSelectSlot(i);
          else onCreateSlot(i);
          return;
        }
        o = o.parent;
      }
    };
    renderer.domElement.addEventListener("click", onClick);
    renderer.domElement.style.cursor = "pointer";

    const onResize = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w < 2 || h < 2) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", onResize);

    let raf = 0;
    const tick = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;

      if (!introDone) {
        introElapsed += dt;
        const u = Math.min(1, introElapsed / INTRO_DESCEND_S);
        const s = u * u * (3 - 2 * u);
        camPos.lerpVectors(INTRO_HIGH.pos, ESTABLISH.pos, s);
        camLook.lerpVectors(INTRO_HIGH.look, ESTABLISH.look, s);
        if (u >= 1) {
          introDone = true;
          camPosT.copy(ESTABLISH.pos);
          camLookT.copy(ESTABLISH.look);
        }
        camera.position.copy(camPos);
        camera.lookAt(camLook);
      } else {
        camPos.lerp(camPosT, 1 - Math.exp(-2.5 * dt));
        camLook.lerp(camLookT, 1 - Math.exp(-2.5 * dt));
        camera.position.set(
          camPos.x + Math.sin(t * 0.06) * 0.25,
          camPos.y + Math.sin(t * 0.1) * 0.06,
          camPos.z,
        );
        camera.lookAt(camLook);
      }

      // Soft bob — small so SI framing stays stable
      scene.traverse((o) => {
        if (o.name === "WarlordsSkyEnv") {
          o.position.y = Math.sin(t * 0.3) * 0.05;
        }
      });

      for (const agent of agents) {
        // Keep AI near slot pads (light idle sway only — deck graph is abstract)
        const base = worldSlotPos(agent.slotIndex);
        if (!agent.locked) {
          agent.position.x = base.x + Math.sin(t * 0.4 + agent.slotIndex) * 0.15;
          agent.position.z = base.z + Math.cos(t * 0.35 + agent.slotIndex) * 0.1;
          agent.position.y = base.y;
          agent.yaw = Math.sin(t * 0.2 + agent.slotIndex) * 0.15;
          agent.anim = "idle";
        }
        const rt = slotRuntimes[agent.slotIndex];
        if (!rt?.root || !rt.crew) continue;
        rt.root.position.copy(agent.position);
        rt.root.rotation.y = agent.yaw;
        rings[agent.slotIndex]!.position.set(
          agent.position.x,
          agent.position.y + 0.04,
          agent.position.z,
        );
        setCrewAnim(rt.crew, agent.anim === "walk" ? "walk" : "idle");
        rt.crew.mixer?.update(dt);
      }

      plusGroups.forEach((p, i) => {
        if (!p.visible) return;
        const base = worldSlotPos(i);
        p.position.set(base.x, base.y + 1.25 + Math.sin(t * 2 + i) * 0.08, base.z);
        p.rotation.y = t * 0.8;
      });

      rim.intensity = 0.75 + Math.sin(t * 1.1) * 0.15;
      renderer.render(scene, camera);
      raf = requestAnimationFrame(tick);
    };

    setStatus("Loading flying airship + floating islands…");
    void loadWarlordsSkyEnv()
      .then((env) => {
        if (disposed) return;
        scene.add(env.root);
        deckOrigin.copy(env.deckOrigin);
        // Camera from measured ship bounds (SI scale)
        ESTABLISH.pos.copy(env.establish.pos);
        ESTABLISH.look.copy(env.establish.look);
        INTRO_HIGH.pos.copy(env.intro.pos);
        INTRO_HIGH.look.copy(env.intro.look);
        camPos.copy(env.intro.pos);
        camLook.copy(env.intro.look);
        camPosT.copy(env.establish.pos);
        camLookT.copy(env.establish.look);
        camera.position.copy(env.intro.pos);
        camera.lookAt(env.intro.look);
        camera.near = 0.15;
        camera.far = Math.max(400, env.shipBox.getSize(new THREE.Vector3()).length() * 12);
        camera.updateProjectionMatrix();
        return reload(slots);
      })
      .then(() => {
        if (!disposed) raf = requestAnimationFrame(tick);
      })
      .catch((e) => {
        console.error(e);
        setStatus("Env load failed — check /models/warlords/foundry/");
        void reload(slots).then(() => {
          if (!disposed) raf = requestAnimationFrame(tick);
        });
      });

    runRef.current = {
      dispose: () => {
        disposed = true;
        cancelAnimationFrame(raf);
        renderer.domElement.removeEventListener("click", onClick);
        window.removeEventListener("resize", onResize);
        slotRuntimes.forEach((rt) => rt.crew?.mixer?.stopAllAction());
        renderer.dispose();
        if (renderer.domElement.parentNode) {
          renderer.domElement.parentNode.removeChild(renderer.domElement);
        }
      },
      setSelection,
      reload,
    };

    return () => {
      runRef.current?.dispose();
      runRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    runRef.current?.setSelection(selectedIndex);
  }, [selectedIndex]);

  useEffect(() => {
    void runRef.current?.reload(slots);
  }, [slotsKey]);

  const selected = selectedIndex != null ? slots[selectedIndex] : null;

  return (
    <div className={`absolute inset-0 w-full h-full overflow-hidden ${className}`}>
      {/* Puter plate — sky mood only; 3D GLB is the ship/islands */}
      <div
        className="absolute inset-0 z-0"
        style={{
          backgroundImage: `linear-gradient(180deg,rgba(8,6,4,0.2),rgba(8,6,4,0.45)), url(${plateUrl})`,
          backgroundSize: "cover",
          backgroundPosition: "center bottom",
          filter: "saturate(1.05)",
        }}
      />
      <div
        className="absolute inset-0 z-[1] pointer-events-none"
        style={{
          background:
            "radial-gradient(ellipse at 50% 75%, transparent 15%, rgba(0,0,0,0.4) 100%)",
        }}
      />

      <div ref={mountRef} className="absolute inset-0 z-[2]" />

      <div className="absolute top-2 left-0 right-0 z-[8] flex flex-col items-center gap-1 pointer-events-none">
        <div
          className="font-display text-xl sm:text-3xl font-bold tracking-[0.28em]"
          style={{
            color: "#f6c945",
            textShadow: "0 0 24px rgba(246,201,69,0.45), 0 2px 12px #000",
          }}
        >
          THE GRUDGE
        </div>
        <p className="text-[10px] uppercase tracking-[0.3em] text-amber-100/70 font-display">
          Flying airship · floating islands · 4 crew
        </p>
        <div className="flex gap-2 sm:gap-3 pointer-events-auto px-2 mt-1">
          {STATIONS.map((st, i) => {
            const hero = slots[i];
            const sel = selectedIndex === i;
            return (
              <button
                key={st.label}
                type="button"
                title={hero ? hero.name : `${st.label} empty`}
                onClick={() => (hero ? onSelectSlot(i) : onCreateSlot(i))}
                className={`relative w-14 h-14 sm:w-16 sm:h-16 rounded-full border-2 overflow-hidden transition shadow-xl ${
                  sel
                    ? "border-emerald-400 scale-110 shadow-emerald-500/50"
                    : hero
                      ? "border-amber-500/70 hover:border-amber-300"
                      : "border-dashed border-sky-400/40 opacity-70"
                }`}
                style={{ background: "rgba(8,12,20,0.9)" }}
              >
                {hero ? (
                  <span className="flex flex-col items-center justify-center w-full h-full text-[9px] font-display text-amber-100 px-0.5">
                    <span className="truncate max-w-full font-bold text-[10px]">
                      {hero.name.slice(0, 8)}
                    </span>
                    <span className="text-amber-200/60">Lv {hero.level ?? 20}</span>
                  </span>
                ) : (
                  <span className="flex items-center justify-center w-full h-full text-amber-400 text-xl">
                    +
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {!ready && (
        <div className="absolute inset-0 z-[5] flex items-center justify-center pointer-events-none">
          <div className="px-5 py-3 rounded-lg bg-black/75 border border-amber-600/50 text-amber-100 text-sm font-display tracking-wider">
            {status}
          </div>
        </div>
      )}

      <div className="absolute bottom-28 sm:bottom-32 left-1/2 -translate-x-1/2 z-[6] flex flex-wrap gap-1.5 justify-center max-w-[96vw] pointer-events-none">
        {STATIONS.map((st, i) => {
          const hero = slots[i];
          const sel = selectedIndex === i;
          return (
            <button
              key={st.label}
              type="button"
              onClick={() => (hero ? onSelectSlot(i) : onCreateSlot(i))}
              className={`pointer-events-auto px-3 py-1.5 rounded-md border text-[10px] font-display uppercase tracking-wider backdrop-blur-md ${
                sel
                  ? "border-emerald-400/70 bg-emerald-500/25 text-emerald-50"
                  : "border-amber-600/40 bg-black/60 text-amber-100/90"
              }`}
            >
              {hero ? hero.name : st.label}
            </button>
          );
        })}
      </div>

      {selected && (
        <div className="absolute bottom-20 left-1/2 -translate-x-1/2 z-[6] text-center pointer-events-none">
          <div className="font-display text-lg tracking-[0.2em] text-amber-50 drop-shadow-lg">
            {selected.name?.toUpperCase()}
          </div>
        </div>
      )}
    </div>
  );
}

export default WarlordsAirshipCinema;
