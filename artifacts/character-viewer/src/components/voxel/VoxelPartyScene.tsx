/**
 * VoxelPartyScene — Puter GrudgeWar 4-character party select (parity).
 *
 * Pattern from puter.com/app/grudgewar (grudgewar-puter-scenes skill):
 *  - L0 full-bleed painted plate (scene_field / outdoor party)
 *  - L1 light dim
 *  - L2 actors at viewport % with feet anchor translate(-50%, -100%)
 *  - L3 Cinzel gold names under feet
 *  - L4 title chrome
 *  - Exactly 4 slots (empty = + create)
 *
 * NOT Warlords airship. NOT generic Three pedestals in a box.
 */
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { loadFoundryCrewHero, setCrewAnim, type FoundryCrewHero, type LoadedCrew } from "../airship/foundryCrewLoader";
import { assetUrl } from "../../config/assets";

export interface VoxelPartySceneProps {
  slots: (FoundryCrewHero | null)[];
  selectedIndex: number | null;
  onSelectSlot: (index: number) => void;
  onCreateSlot: (index: number) => void;
  className?: string;
}

/** Puter-style ground line placements (% of plate) — 4 party slots */
const SLOT_LAYOUT = [
  { left: 18, top: 74, label: "Slot 1" },
  { left: 38, top: 76, label: "Slot 2" },
  { left: 58, top: 76, label: "Slot 3" },
  { left: 78, top: 74, label: "Slot 4" },
] as const;

/** Prefer GrudgeWars field plate; CDN / local public */
const PLATE_CANDIDATES = [
  "/backgrounds/scene_field.png",
  "https://assets.grudge-studio.com/backgrounds/scene_field.png",
  "/backgrounds/scene_camp.png",
  "https://assets.grudge-studio.com/backgrounds/scene_camp.png",
  "/backgrounds/scene_airship.png",
];

const GOLD = "#fbbf24";
const GOLD_DIM = "#d4a017";

export function VoxelPartyScene({
  slots,
  selectedIndex,
  onSelectSlot,
  onCreateSlot,
  className = "",
}: VoxelPartySceneProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [plateUrl, setPlateUrl] = useState(PLATE_CANDIDATES[0]!);
  const [status, setStatus] = useState("Loading party…");
  const [ready, setReady] = useState(false);
  const selectedRef = useRef(selectedIndex);
  selectedRef.current = selectedIndex;

  const slotsKey = slots
    .map((s) => (s ? `${s.id}:${s.raceId}:${s.level}` : "empty"))
    .join("|");

  // Resolve first available plate
  useEffect(() => {
    let cancelled = false;
    (async () => {
      for (const u of PLATE_CANDIDATES) {
        try {
          const url = u.startsWith("http") ? u : assetUrl(u);
          const r = await fetch(url, { method: "HEAD" });
          if (r.ok && !cancelled) {
            setPlateUrl(url);
            return;
          }
        } catch {
          /* try next */
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Three.js: transparent overlay, 4 characters at deck-like X positions
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    let disposed = false;

    const w0 = Math.max(el.clientWidth, 4);
    const h0 = Math.max(el.clientHeight, 4);

    const scene = new THREE.Scene();
    scene.background = null;

    // Camera framed for "plate bottom third" characters (Puter feet on ground art)
    const camera = new THREE.PerspectiveCamera(32, w0 / h0, 0.1, 80);
    camera.position.set(0, 1.65, 7.2);
    camera.lookAt(0, 0.95, 0);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    renderer.setSize(w0, h0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    el.innerHTML = "";
    el.appendChild(renderer.domElement);
    renderer.domElement.style.cssText =
      "width:100%;height:100%;display:block;background:transparent;pointer-events:none;";

    scene.add(new THREE.AmbientLight(0xc8e8d0, 0.55));
    scene.add(new THREE.HemisphereLight(0xb8ffd0, 0x2a4030, 0.5));
    const sun = new THREE.DirectionalLight(0xfff5e0, 1.15);
    sun.position.set(3, 10, 5);
    sun.castShadow = true;
    scene.add(sun);
    const fill = new THREE.DirectionalLight(0x88ccaa, 0.35);
    fill.position.set(-5, 3, -2);
    scene.add(fill);

    // Invisible ground plane for feet
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(8, 32),
      new THREE.MeshStandardMaterial({
        color: 0x1a2a18,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
      }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = 0;
    scene.add(ground);

    // World X for 4 slots (spread across camera view)
    const SLOT_X = [-2.7, -0.9, 0.9, 2.7];

    const rings: THREE.Mesh[] = [];
    const plusGroups: THREE.Group[] = [];
    const crews: (LoadedCrew | null)[] = [null, null, null, null];
    const roots: (THREE.Group | null)[] = [null, null, null, null];

    for (let i = 0; i < 4; i++) {
      const x = SLOT_X[i]!;
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.4, 0.52, 32),
        new THREE.MeshBasicMaterial({
          color: 0x6bdc8b,
          transparent: true,
          opacity: 0.35,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(x, 0.03, 0);
      scene.add(ring);
      rings.push(ring);

      const plus = new THREE.Group();
      const mat = new THREE.MeshBasicMaterial({
        color: 0x6bdc8b,
        transparent: true,
        opacity: 0.8,
      });
      plus.add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.07, 0.07), mat));
      plus.add(new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.5, 0.07), mat));
      plus.position.set(x, 1.15, 0);
      scene.add(plus);
      plusGroups.push(plus);
    }

    async function reload(next: (FoundryCrewHero | null)[]) {
      if (disposed) return;
      for (let i = 0; i < 4; i++) {
        const hero = next[i];
        plusGroups[i]!.visible = !hero;
        if (roots[i]) {
          scene.remove(roots[i]!);
          crews[i]?.mixer?.stopAllAction();
          roots[i] = null;
          crews[i] = null;
        }
        if (!hero) continue;
        try {
          setStatus(`Loading ${hero.name}…`);
          const loaded = await loadFoundryCrewHero(hero);
          if (disposed) return;
          const g = loaded.root;
          g.position.set(SLOT_X[i]!, 0, 0);
          g.rotation.y = Math.PI * 0.08 * (i - 1.5);
          scene.add(g);
          roots[i] = g;
          crews[i] = loaded;
          setCrewAnim(loaded, "idle");
        } catch (e) {
          console.error("[VoxelParty] slot", i, e);
        }
      }
      if (!disposed) {
        setStatus("");
        setReady(true);
      }
    }

    const clock = new THREE.Clock();
    let raf = 0;
    const tick = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;

      // Gentle camera drift (Puter: no free orbit)
      camera.position.x = Math.sin(t * 0.1) * 0.12;
      camera.position.y = 1.65 + Math.sin(t * 0.15) * 0.04;
      camera.lookAt(0, 0.95, 0);

      const sel = selectedRef.current;
      for (let i = 0; i < 4; i++) {
        const mat = rings[i]!.material as THREE.MeshBasicMaterial;
        const on = sel === i;
        mat.color.setHex(on ? 0x4ade80 : 0x6bdc8b);
        mat.opacity = on ? 0.9 : 0.35;
        rings[i]!.scale.setScalar(on ? 1.12 : 1);
        plusGroups[i]!.rotation.y = t * 0.7;
        plusGroups[i]!.position.y = 1.15 + Math.sin(t * 2 + i) * 0.06;
        crews[i]?.mixer?.update(dt);
        if (roots[i] && on) {
          roots[i]!.rotation.y = Math.PI * 0.08 * (i - 1.5) + Math.sin(t * 0.5) * 0.05;
        }
      }

      renderer.render(scene, camera);
      raf = requestAnimationFrame(tick);
    };

    void reload(slots).then(() => {
      if (!disposed) raf = requestAnimationFrame(tick);
    });

    const onResize = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w < 2 || h < 2) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", onResize);

    (el as HTMLElement & { __reload?: typeof reload }).__reload = reload;

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      crews.forEach((c) => c?.mixer?.stopAllAction());
      renderer.dispose();
      if (renderer.domElement.parentNode) {
        renderer.domElement.parentNode.removeChild(renderer.domElement);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const el = mountRef.current as (HTMLElement & { __reload?: (s: (FoundryCrewHero | null)[]) => Promise<void> }) | null;
    void el?.__reload?.(slots);
  }, [slotsKey]);

  return (
    <div className={`absolute inset-0 w-full h-full overflow-hidden ${className}`}>
      {/* L0 plate — Puter GrudgeWar pattern */}
      <div
        className="absolute inset-0 z-0"
        style={{
          backgroundImage: `url(${plateUrl})`,
          backgroundSize: "cover",
          backgroundPosition: "center bottom",
          filter: "saturate(1.05) brightness(1.02)",
        }}
      />
      {/* L1 ambient dim — light only */}
      <div
        className="absolute inset-0 z-[1] pointer-events-none"
        style={{ background: "rgba(0,0,0,0.14)" }}
      />

      {/* L2 Three.js characters (transparent WebGL over plate) */}
      <div ref={mountRef} className="absolute inset-0 z-[2] pointer-events-none" />

      {/* L2b HTML hit targets at Puter % (feet anchor) */}
      {SLOT_LAYOUT.map((layout, i) => {
        const hero = slots[i];
        const sel = selectedIndex === i;
        return (
          <button
            key={layout.label}
            type="button"
            onClick={() => (hero ? onSelectSlot(i) : onCreateSlot(i))}
            className="absolute z-[4] flex flex-col items-center pointer-events-auto bg-transparent border-0 cursor-pointer p-0"
            style={{
              left: `${layout.left}%`,
              top: `${layout.top}%`,
              transform: "translate(-50%, -100%)",
              minWidth: 72,
            }}
            title={hero ? hero.name : `${layout.label} empty`}
          >
            {/* invisible tall hit area over character */}
            <div
              className="w-20 sm:w-24"
              style={{ height: "22vh", minHeight: 120 }}
            />
            {/* L3 name under feet */}
            <div
              className="text-center mt-0.5 px-1.5 py-0.5 rounded"
              style={{
                fontFamily: "Cinzel, Georgia, serif",
                fontSize: 11,
                fontWeight: 700,
                color: sel ? "#4ade80" : GOLD,
                textShadow:
                  "0 0 8px rgba(0,0,0,0.95), 0 2px 4px rgba(0,0,0,0.9), 0 0 12px rgba(107,220,139,0.25)",
                background: sel ? "rgba(0,40,20,0.55)" : "rgba(0,0,0,0.45)",
                border: sel
                  ? "1px solid rgba(74,222,128,0.5)"
                  : "1px solid rgba(212,160,23,0.25)",
              }}
            >
              {hero ? hero.name : "Empty · +"}
              {hero && (
                <div
                  style={{
                    fontSize: 9,
                    fontWeight: 500,
                    color: "rgba(255,255,255,0.55)",
                    textTransform: "capitalize",
                  }}
                >
                  Lv {hero.level ?? 20} · {hero.raceId || "voxel"}
                </div>
              )}
            </div>
          </button>
        );
      })}

      {/* L4 title chrome */}
      <div className="absolute top-3 left-0 right-0 z-[5] text-center pointer-events-none">
        <div
          className="font-display text-2xl sm:text-3xl font-bold tracking-[0.28em]"
          style={{
            color: GOLD,
            textShadow: `0 0 20px rgba(251,191,36,0.4), 0 2px 10px #000, 0 0 1px ${GOLD_DIM}`,
          }}
        >
          VOXEL PARTY
        </div>
        <p
          className="text-[10px] uppercase tracking-[0.35em] mt-1"
          style={{ color: "rgba(251,191,36,0.65)", textShadow: "0 1px 4px #000" }}
        >
          4 characters · puter.com/app/grudgewar select pattern
        </p>
      </div>

      {!ready && (
        <div className="absolute inset-0 z-[6] flex items-center justify-center pointer-events-none">
          <div
            className="px-4 py-2 rounded-md text-sm font-display tracking-wider"
            style={{
              background: "rgba(0,0,0,0.7)",
              border: `1px solid ${GOLD_DIM}`,
              color: GOLD,
            }}
          >
            {status}
          </div>
        </div>
      )}
    </div>
  );
}

export default VoxelPartyScene;
