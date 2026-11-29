/**
 * VoxelPartyScene — product at character.grudge-studio.com/?era=voxel
 *
 * Four play kits from D:\Games\Models\4character (Explorer / Brute / Striker / Skeleton).
 * Empty slot = claim that kit onto Railway era=voxel. Not Warlords airship. Not Toon crew.
 */
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { assetUrl } from "../../config/assets";
import { createGltfLoader } from "../../lib/gltfLoader";
import { HUMAN_HEIGHT_M, fitCharacterRootToHeightM } from "../../lib/siCharacterFit";
import {
  VOXEL_ERA_FOUR,
  voxelEraKitById,
  voxelEraKitBySlot,
  voxelEraKitUrls,
} from "../../lib/voxelEraFour";

export interface VoxelPartyHero {
  id: string;
  name: string;
  raceId?: string;
  classId?: string;
  level?: number;
  modelPath?: string | null;
}

export interface VoxelPartySceneProps {
  slots: (VoxelPartyHero | null)[];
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
    const mixers: (THREE.AnimationMixer | null)[] = [null, null, null, null];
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

    async function reload(next: (VoxelPartyHero | null)[]) {
      if (disposed) return;
      const loader = await createGltfLoader();
      for (let i = 0; i < 4; i++) {
        const hero = next[i];
        const kit = hero
          ? voxelEraKitById(hero.classId || hero.raceId || hero.modelPath || voxelEraKitBySlot(i).id)
          : voxelEraKitBySlot(i);
        plusGroups[i]!.visible = !hero;
        if (roots[i]) {
          scene.remove(roots[i]!);
          mixers[i]?.stopAllAction();
          roots[i] = null;
          mixers[i] = null;
        }
        try {
          setStatus(`Loading ${kit.name}…`);
          let gltf: Awaited<ReturnType<typeof loader.loadAsync>> | null = null;
          for (const url of voxelEraKitUrls(kit)) {
            try {
              gltf = await loader.loadAsync(url);
              break;
            } catch {
              /* next */
            }
          }
          if (disposed) return;
          if (!gltf) throw new Error(`no glb for ${kit.id}`);
          const g = new THREE.Group();
          const model = gltf.scene;
          model.rotation.y = kit.modelYaw;
          g.add(model);
          fitCharacterRootToHeightM(g, HUMAN_HEIGHT_M, { label: kit.id, ground: true });
          g.position.set(SLOT_X[i]!, 0, 0);
          g.traverse((o) => {
            const m = o as THREE.Mesh;
            if (m.isMesh) {
              m.castShadow = true;
              m.receiveShadow = true;
            }
          });
          if (!hero) {
            g.traverse((o) => {
              const m = o as THREE.Mesh;
              if (!m.isMesh) return;
              const mats = Array.isArray(m.material) ? m.material : [m.material];
              for (const mat of mats) {
                const std = mat as THREE.MeshStandardMaterial;
                if (std && "opacity" in std) {
                  std.transparent = true;
                  std.opacity = 0.45;
                }
              }
            });
          }
          scene.add(g);
          roots[i] = g;
          const mixer = new THREE.AnimationMixer(model);
          const clips = gltf.animations || [];
          const idle =
            (kit.idleClip && clips.find((c) => c.name === kit.idleClip)) ||
            clips.find((c) => /idle|idol/i.test(c.name)) ||
            clips[0];
          if (idle) mixer.clipAction(idle).play();
          mixers[i] = mixer;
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
        mixers[i]?.update(dt);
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
      mixers.forEach((m) => m?.stopAllAction());
      renderer.dispose();
      if (renderer.domElement.parentNode) {
        renderer.domElement.parentNode.removeChild(renderer.domElement);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const el = mountRef.current as (HTMLElement & { __reload?: (s: (VoxelPartyHero | null)[]) => Promise<void> }) | null;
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
            title={hero ? hero.name : `Claim ${VOXEL_ERA_FOUR[i]!.name}`}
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
              {hero ? hero.name : `${VOXEL_ERA_FOUR[i]!.name} · +`}
              <div
                style={{
                  fontSize: 9,
                  fontWeight: 500,
                  color: "rgba(255,255,255,0.55)",
                  textTransform: "capitalize",
                }}
              >
                {hero
                  ? `Lv ${hero.level ?? 1} · ${VOXEL_ERA_FOUR[i]!.name}`
                  : "Tap to claim this kit"}
              </div>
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
          GATHER YOUR BAND
        </div>
        <p
          className="text-[10px] uppercase tracking-[0.35em] mt-1"
          style={{ color: "rgba(251,191,36,0.65)", textShadow: "0 1px 4px #000" }}
        >
          Choose a hero · era=voxel · GRUDOX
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
