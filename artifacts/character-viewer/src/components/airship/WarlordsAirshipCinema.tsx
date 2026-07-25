/**
 * WarlordsAirshipCinema — production Foundry hub scene.
 *
 * NOT pedestals. Full "The Grudge" airship:
 *  - Painted sky plate + visible hull/deck/mast/cannons/helm
 *  - Camera sky → deck cinema descend
 *  - Up to 4 grudge6 race kits with idle/walk
 *  - Deck crew AI (wander work posts: wheel, batteries, crow)
 *  - Portrait strip + station chips + click-to-select zoom
 *
 * Ported quality from GrudgeBuilder HeroesBlackTideScene for character.grudge-studio.com
 */
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { DECK_LOCATIONS, SLOT_HOME, getDeckLocation } from "./deck/DeckLocations";
import { sampleDeckHeight } from "./deck/DeckPhysics";
import {
  createCrewAgent,
  lockAgentToCamera,
  updateCrewAgent,
  type CrewAgentState,
  type CrewAnimHint,
} from "./deck/DeckCrewAI";
import { buildVisibleAirship, buildSkyAccent } from "./buildAirshipDeck";
import {
  loadFoundryCrewHero,
  setCrewAnim,
  type FoundryCrewHero,
  type LoadedCrew,
} from "./foundryCrewLoader";
import { uiAssetUrl } from "../../config/assets";

export interface WarlordsAirshipCinemaProps {
  slots: (FoundryCrewHero | null)[];
  selectedIndex: number | null;
  onSelectSlot: (index: number) => void;
  onCreateSlot: (index: number) => void;
  className?: string;
}

const ESTABLISH = {
  pos: new THREE.Vector3(0.2, 3.8, 11.2),
  look: new THREE.Vector3(0, 1.2, 0),
};
const INTRO_HIGH = {
  pos: new THREE.Vector3(1.2, 16, 22),
  look: new THREE.Vector3(0, 0.5, -1),
};
const INTRO_DESCEND_S = 3.4;

const AIRSHIP_BG =
  "https://assets.grudge-studio.com/backgrounds/scene_airship.png";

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
  const [status, setStatus] = useState("Boarding The Grudge…");
  const [ready, setReady] = useState(false);

  const runRef = useRef<{
    dispose: () => void;
    setSelection: (idx: number | null) => void;
    reload: (s: (FoundryCrewHero | null)[]) => Promise<void>;
  } | null>(null);

  const slotsKey = slots
    .map((s) => (s ? `${s.id}:${s.raceId}:${s.level}` : "empty"))
    .join("|");

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    let disposed = false;

    const w0 = Math.max(el.clientWidth, 4);
    const h0 = Math.max(el.clientHeight, 4);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x1a1008, 0.018);
    scene.background = null;

    const camera = new THREE.PerspectiveCamera(40, w0 / h0, 0.1, 200);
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
    renderer.toneMappingExposure = 1.08;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    el.innerHTML = "";
    el.appendChild(renderer.domElement);
    renderer.domElement.style.cssText =
      "width:100%;height:100%;display:block;touch-action:none;";

    // Lights — warm pirate dusk
    scene.add(new THREE.AmbientLight(0xffe8c8, 0.55));
    scene.add(new THREE.HemisphereLight(0xfff0d8, 0x4a3a28, 0.65));
    const sun = new THREE.DirectionalLight(0xfff2d0, 1.35);
    sun.position.set(8, 16, 10);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 50;
    sun.shadow.camera.left = -15;
    sun.shadow.camera.right = 15;
    sun.shadow.camera.top = 15;
    sun.shadow.camera.bottom = -15;
    scene.add(sun);
    const fill = new THREE.DirectionalLight(0x88aacc, 0.35);
    fill.position.set(-10, 5, -6);
    scene.add(fill);
    const rim = new THREE.PointLight(0xff6622, 0.8, 25);
    rim.position.set(-2, 3, 2);
    scene.add(rim);

    // Ship + sky accents
    const ship = buildVisibleAirship();
    scene.add(ship);
    scene.add(buildSkyAccent());

    // Station glow rings
    const rings: THREE.Mesh[] = [];
    for (let i = 0; i < 4; i++) {
      const home = getDeckLocation(SLOT_HOME[i]!);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.42, 0.58, 40),
        new THREE.MeshBasicMaterial({
          color: 0xd4a017,
          transparent: true,
          opacity: 0.5,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(
        home.position.x,
        sampleDeckHeight(home.position.x, home.position.z) + 0.04,
        home.position.z,
      );
      ring.userData.slotIndex = i;
      scene.add(ring);
      rings.push(ring);
    }

    // Empty-slot floating "+"
    const plusGroups: THREE.Group[] = [];
    for (let i = 0; i < 4; i++) {
      const home = getDeckLocation(SLOT_HOME[i]!);
      const plus = new THREE.Group();
      const mat = new THREE.MeshBasicMaterial({
        color: 0xf6c945,
        transparent: true,
        opacity: 0.75,
      });
      plus.add(new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 0.08), mat));
      plus.add(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.55, 0.08), mat));
      plus.position.set(
        home.position.x,
        sampleDeckHeight(home.position.x, home.position.z) + 1.25,
        home.position.z,
      );
      plus.userData.slotIndex = i;
      scene.add(plus);
      plusGroups.push(plus);
    }

    const crewRoot = new THREE.Group();
    scene.add(crewRoot);

    const slotRuntimes: SlotRt[] = [0, 1, 2, 3].map((index) => ({
      index,
      heroId: null,
      root: null,
      crew: null,
      lastAnim: "idle" as CrewAnimHint,
    }));

    let agents: CrewAgentState[] = [];
    const clock = new THREE.Clock();
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    function placeRing(i: number, pos: THREE.Vector3) {
      const ring = rings[i];
      if (!ring) return;
      ring.position.set(pos.x, sampleDeckHeight(pos.x, pos.z) + 0.04, pos.z);
    }

    async function reload(next: (FoundryCrewHero | null)[]) {
      if (disposed) return;
      // One AI agent per occupied slot index (not dense 0..n-1)
      agents = [];
      for (let i = 0; i < 4; i++) {
        if (!next[i]) continue;
        agents.push(
          createCrewAgent({
            slotIndex: i,
            homeId: SLOT_HOME[i] ?? "midship",
            walkSpeed: 1.15 + i * 0.08,
            seed: 17 + i * 91,
          }),
        );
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
        rt.lastAnim = "idle";
        if (!hero) continue;

        try {
          setStatus(`Loading crew: ${hero.name}…`);
          const loaded = await loadFoundryCrewHero(hero);
          if (disposed) return;
          const g = loaded.root;
          const agent = agents.find((a) => a.slotIndex === i);
          if (agent) {
            g.position.copy(agent.position);
            g.position.y = sampleDeckHeight(agent.position.x, agent.position.z);
            g.rotation.y = agent.yaw;
            placeRing(i, agent.position);
          }
          g.userData.slotIndex = i;
          g.userData.heroId = hero.id;
          crewRoot.add(g);
          rt.root = g;
          rt.crew = loaded;
          setCrewAnim(loaded, "idle");
        } catch (e) {
          console.error("[WarlordsAirship] slot", i, e);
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
        mat.opacity = sel ? 0.95 : 0.45;
        ring.scale.setScalar(sel ? 1.15 : 1);
      });

      for (const ag of agents) {
        const isSel = idx === ag.slotIndex && !!slotRuntimes[ag.slotIndex]?.heroId;
        lockAgentToCamera(ag, isSel);
        if (isSel) {
          const p = ag.position;
          camPosT.set(p.x * 0.4 + 0.2, p.y + 2.5, p.z + 4.0);
          camLookT.set(p.x, p.y + 1.4, p.z);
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

      // Cinema descend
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
        camPos.lerp(camPosT, 1 - Math.exp(-2.6 * dt));
        camLook.lerp(camLookT, 1 - Math.exp(-2.6 * dt));
        if (camPosT.distanceTo(ESTABLISH.pos) < 0.5) {
          camera.position.set(
            camPos.x + Math.sin(t * 0.07) * 0.32,
            camPos.y + Math.sin(t * 0.11) * 0.07,
            camPos.z,
          );
        } else {
          camera.position.copy(camPos);
        }
        camera.lookAt(camLook);
      }

      // Helm spin when AI works wheel
      ship.traverse((o) => {
        if (o.name === "HelmWheel") {
          const worker = agents.find(
            (a) => !a.locked && a.currentLoc === "wheel" && a.anim !== "walk",
          );
          o.rotation.z += dt * (worker ? 1.5 : 0.1);
        }
      });

      // Crew AI
      for (const agent of agents) {
        updateCrewAgent(agent, dt, t, camera.position);
        const rt = slotRuntimes[agent.slotIndex];
        if (!rt?.root || !rt.crew) continue;
        rt.root.position.copy(agent.position);
        rt.root.position.y = sampleDeckHeight(agent.position.x, agent.position.z);
        rt.root.rotation.y = agent.yaw;
        placeRing(agent.slotIndex, agent.position);
        const want: "idle" | "walk" = agent.anim === "walk" ? "walk" : "idle";
        if (rt.lastAnim !== agent.anim) {
          setCrewAnim(rt.crew, want);
          rt.lastAnim = agent.anim;
        }
        rt.crew.mixer?.update(dt);
      }

      // Empty plus bob
      plusGroups.forEach((p, i) => {
        if (!p.visible) return;
        p.rotation.y = t * 0.8;
        p.position.y =
          sampleDeckHeight(p.position.x, p.position.z) +
          1.2 +
          Math.sin(t * 2 + i) * 0.08;
      });

      rim.intensity = 0.7 + Math.sin(t * 1.2) * 0.15;
      renderer.render(scene, camera);
      raf = requestAnimationFrame(tick);
    };

    void reload(slots).then(() => {
      if (!disposed) raf = requestAnimationFrame(tick);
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
      {/* Painted airship plate (Puter GrudgeWar style) */}
      <div
        className="absolute inset-0 z-0"
        style={{
          backgroundImage: `linear-gradient(180deg,rgba(8,6,4,0.25),rgba(8,6,4,0.55)), url(${AIRSHIP_BG})`,
          backgroundSize: "cover",
          backgroundPosition: "center bottom",
          filter: "saturate(1.08) brightness(1.05)",
        }}
      />
      <div
        className="absolute inset-0 z-[1] pointer-events-none"
        style={{
          background:
            "radial-gradient(ellipse at 50% 70%, transparent 20%, rgba(0,0,0,0.45) 100%)",
        }}
      />

      <div ref={mountRef} className="absolute inset-0 z-[2]" />

      {/* Title + portrait strip */}
      <div className="absolute top-2 left-0 right-0 z-[8] flex flex-col items-center gap-1.5 pointer-events-none">
        <div
          className="font-display text-xl sm:text-3xl font-bold tracking-[0.28em]"
          style={{
            color: "#f6c945",
            textShadow: "0 0 24px rgba(246,201,69,0.45), 0 2px 12px #000",
          }}
        >
          THE GRUDGE
        </div>
        <p className="text-[10px] uppercase tracking-[0.35em] text-amber-100/70 font-display">
          Pirate airship · 4 crew · AI deck stations · grudge6
        </p>
        <div className="flex gap-2 sm:gap-3 pointer-events-auto px-2 mt-1">
          {STATIONS.map((st, i) => {
            const hero = slots[i];
            const sel = selectedIndex === i;
            return (
              <button
                key={st.label}
                type="button"
                title={hero ? `${hero.name}` : `${st.label} empty — create`}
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
            {status || "Preparing crew…"}
          </div>
        </div>
      )}

      {/* Station chips */}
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
                  : "border-amber-600/40 bg-black/60 text-amber-100/90 hover:border-amber-400/60"
              }`}
            >
              {hero ? hero.name : st.label}
              <span className="block text-[8px] opacity-60 normal-case tracking-normal">
                {st.role}
              </span>
            </button>
          );
        })}
      </div>

      {selected && (
        <div className="absolute bottom-20 left-1/2 -translate-x-1/2 z-[6] text-center pointer-events-none">
          <div className="font-display text-lg tracking-[0.2em] text-amber-50 drop-shadow-lg">
            {selected.name?.toUpperCase()}
          </div>
          <div className="text-xs text-amber-100/70 capitalize">
            {selected.raceId} · {selected.classId} · Lv {selected.level ?? 20} · deck AI
          </div>
        </div>
      )}
    </div>
  );
}

export default WarlordsAirshipCinema;
