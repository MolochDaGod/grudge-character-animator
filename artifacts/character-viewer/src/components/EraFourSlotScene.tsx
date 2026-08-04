/**
 * EraFourSlotScene — 4-pedestal Three.js selection/creation cinema.
 *
 * One scene per era (warlords / nexus / voxel / armada), always 4 "+" slots.
 * Pattern: painted plate + soft lights + gold rings (grudgewar-puter-scenes).
 */
import { useEffect, useRef } from "react";
import * as THREE from "three";
import type { GameEra } from "../lib/gameEras";
import { ERA_META } from "../lib/gameEras";
import { uiAssetUrl } from "../config/assets";

export interface EraSlotHero {
  id: string;
  name: string;
  raceId?: string;
  classId?: string;
  level?: number;
}

export interface EraFourSlotSceneProps {
  era: GameEra;
  slots: (EraSlotHero | null)[];
  selectedIndex: number | null;
  onSelectSlot: (index: number) => void;
  onCreateSlot: (index: number) => void;
  className?: string;
  /**
   * Full-viewport cinema (warlords production). Removes small frame height cap
   * and fills parent absolutely — used on character.grudge-studio.com hub.
   */
  fullBleed?: boolean;
}

const THEME: Record<
  GameEra,
  { plate: string; accent: string; fog: number; key: number; rim: number }
> = {
  warlords: {
    plate: "/assets/ui/create-bg-undead.jpg",
    accent: "#f6c945",
    fog: 0x1a0a08,
    key: 0xffaa66,
    rim: 0xff4422,
  },
  nexus: {
    plate: "",
    accent: "#6aa9ff",
    fog: 0x0a1020,
    key: 0x88ccff,
    rim: 0x4466ff,
  },
  voxel: {
    // Soft block-world mood (mine / voxel party) — fullBleed uses this plate
    plate: "",
    accent: "#6bdc8b",
    fog: 0x06140c,
    key: 0xaaffcc,
    rim: 0x22aa55,
  },
  armada: {
    plate: "",
    accent: "#88ccee",
    fog: 0x081018,
    key: 0xaaddff,
    rim: 0x4488cc,
  },
};

function raceEmblem(raceId?: string): string {
  const id = (raceId || "human").toLowerCase().replace(/[^a-z]/g, "");
  const map: Record<string, string> = {
    human: "human",
    elf: "elf",
    highelves: "elf",
    dwarf: "dwarf",
    dwarves: "dwarf",
    orc: "orc",
    orcs: "orc",
    barbarian: "barbarian",
    undead: "undead",
  };
  return uiAssetUrl(`/assets/emblems/${map[id] || "human"}.webp`);
}

/** Pedestal X positions in scene units (4 slots, SI-ish spacing). */
const PED_X = [-2.4, -0.8, 0.8, 2.4];

export function EraFourSlotScene({
  era,
  slots,
  selectedIndex,
  onSelectSlot,
  onCreateSlot,
  className = "",
  fullBleed = false,
}: EraFourSlotSceneProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const ringsRef = useRef<THREE.Mesh[]>([]);
  const plusRef = useRef<THREE.Group[]>([]);
  const emblemMeshesRef = useRef<(THREE.Mesh | null)[]>([]);
  const selectedRef = useRef(selectedIndex);
  const slotsRef = useRef(slots);
  selectedRef.current = selectedIndex;
  slotsRef.current = slots;

  const theme = THEME[era];
  const meta = ERA_META[era];

  // Three.js boot
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const w = mount.clientWidth || 800;
    const h = mount.clientHeight || 420;
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(theme.fog, fullBleed ? 0.028 : 0.045);
    scene.background = new THREE.Color(theme.fog);

    const camera = new THREE.PerspectiveCamera(fullBleed ? 42 : 38, w / h, 0.1, 80);
    // Full-bleed: slightly wider establish for airship-scale deck feel
    camera.position.set(0, fullBleed ? 2.85 : 2.35, fullBleed ? 8.6 : 7.2);
    camera.lookAt(0, fullBleed ? 1.05 : 0.9, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    mount.appendChild(renderer.domElement);

    // Lights
    scene.add(new THREE.AmbientLight(0x445566, 0.35));
    const key = new THREE.DirectionalLight(theme.key, 1.35);
    key.position.set(3, 8, 4);
    scene.add(key);
    const rim = new THREE.PointLight(theme.rim, 1.2, 18);
    rim.position.set(-2, 2.5, 2);
    scene.add(rim);
    const fill = new THREE.PointLight(0xffffff, 0.35, 20);
    fill.position.set(0, 1.5, 5);
    scene.add(fill);

    // Ground disk / deck plate
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(fullBleed ? 9 : 6.5, 48),
      new THREE.MeshStandardMaterial({
        color: fullBleed ? 0x1a120c : 0x12141c,
        metalness: fullBleed ? 0.2 : 0.35,
        roughness: fullBleed ? 0.92 : 0.85,
      }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = 0;
    scene.add(ground);

    // Production cinema extras: planks + floating embers for warlords full-bleed
    if (fullBleed) {
      const plankMat = new THREE.MeshStandardMaterial({
        color: 0x3a2818,
        roughness: 0.95,
        metalness: 0.05,
      });
      for (let i = -4; i <= 4; i++) {
        const plank = new THREE.Mesh(new THREE.BoxGeometry(10, 0.06, 0.55), plankMat);
        plank.position.set(0, 0.03, i * 0.62);
        scene.add(plank);
      }
      // Rail posts
      const railMat = new THREE.MeshStandardMaterial({
        color: 0x4a3420,
        roughness: 0.8,
        metalness: 0.15,
      });
      for (const x of [-3.2, -1.6, 0, 1.6, 3.2]) {
        for (const z of [-2.8, 2.8]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.1, 8), railMat);
          post.position.set(x, 0.55, z);
          scene.add(post);
        }
      }
      // Ember particles
      const emberCount = 48;
      const emberGeo = new THREE.BufferGeometry();
      const positions = new Float32Array(emberCount * 3);
      for (let i = 0; i < emberCount; i++) {
        positions[i * 3] = (Math.random() - 0.5) * 10;
        positions[i * 3 + 1] = 0.4 + Math.random() * 3;
        positions[i * 3 + 2] = (Math.random() - 0.5) * 8;
      }
      emberGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      const embers = new THREE.Points(
        emberGeo,
        new THREE.PointsMaterial({
          color: 0xff6622,
          size: 0.06,
          transparent: true,
          opacity: 0.75,
          depthWrite: false,
        }),
      );
      scene.add(embers);
      (mount as HTMLElement & { __embers?: THREE.Points }).__embers = embers;
    }

    // Soft grid ring
    const ringGeo = new THREE.RingGeometry(5.2, 5.35, 64);
    const ringMat = new THREE.MeshBasicMaterial({
      color: theme.accent,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
    });
    const floorRing = new THREE.Mesh(ringGeo, ringMat);
    floorRing.rotation.x = -Math.PI / 2;
    floorRing.position.y = 0.02;
    scene.add(floorRing);

    const pedestals: THREE.Group[] = [];
    const rings: THREE.Mesh[] = [];
    const plusGroups: THREE.Group[] = [];
    const emblems: (THREE.Mesh | null)[] = [null, null, null, null];

    const pedGeo = new THREE.CylinderGeometry(0.55, 0.65, 0.28, 24);
    const pedMat = new THREE.MeshStandardMaterial({
      color: 0x2a2e38,
      metalness: 0.55,
      roughness: 0.4,
    });
    const topGeo = new THREE.CylinderGeometry(0.48, 0.52, 0.08, 24);
    const topMat = new THREE.MeshStandardMaterial({
      color: 0x3a404c,
      metalness: 0.6,
      roughness: 0.35,
      emissive: new THREE.Color(theme.accent),
      emissiveIntensity: 0.08,
    });

    for (let i = 0; i < 4; i++) {
      const g = new THREE.Group();
      g.position.set(PED_X[i], 0, 0);
      const base = new THREE.Mesh(pedGeo, pedMat);
      base.position.y = 0.14;
      const top = new THREE.Mesh(topGeo, topMat.clone());
      top.position.y = 0.32;
      g.add(base, top);

      // Selection ring
      const sel = new THREE.Mesh(
        new THREE.TorusGeometry(0.62, 0.035, 8, 40),
        new THREE.MeshBasicMaterial({
          color: theme.accent,
          transparent: true,
          opacity: 0,
        }),
      );
      sel.rotation.x = Math.PI / 2;
      sel.position.y = 0.36;
      g.add(sel);
      rings.push(sel);

      // Plus for empty
      const plus = new THREE.Group();
      const barMat = new THREE.MeshBasicMaterial({
        color: theme.accent,
        transparent: true,
        opacity: 0.55,
      });
      const hBar = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.06, 0.06), barMat);
      const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.45, 0.06), barMat);
      plus.add(hBar, vBar);
      plus.position.y = 1.15;
      g.add(plus);
      plusGroups.push(plus);

      // Emblem billboard placeholder (texture updated outside)
      const em = new THREE.Mesh(
        new THREE.CircleGeometry(0.42, 32),
        new THREE.MeshBasicMaterial({
          color: 0x222222,
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
        }),
      );
      em.position.y = 1.2;
      g.add(em);
      emblems[i] = em;

      scene.add(g);
      pedestals.push(g);
    }

    ringsRef.current = rings;
    plusRef.current = plusGroups;
    emblemMeshesRef.current = emblems;

    // Raycast click
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const onClick = (ev: MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(pedestals, true);
      if (!hits.length) return;
      let obj: THREE.Object3D | null = hits[0].object;
      while (obj && !pedestals.includes(obj as THREE.Group)) obj = obj.parent;
      const idx = pedestals.indexOf(obj as THREE.Group);
      if (idx < 0) return;
      const hero = slotsRef.current[idx];
      if (hero) onSelectSlot(idx);
      else onCreateSlot(idx);
    };
    renderer.domElement.addEventListener("click", onClick);
    renderer.domElement.style.cursor = "pointer";

    let raf = 0;
    const clock = new THREE.Clock();
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const t = clock.getElapsedTime();
      // gentle camera drift
      camera.position.x = Math.sin(t * 0.12) * 0.15;
      camera.position.y = 2.35 + Math.sin(t * 0.2) * 0.04;
      camera.lookAt(0, 0.95, 0);

      const sel = selectedRef.current;
      for (let i = 0; i < 4; i++) {
        const ring = rings[i];
        const mat = ring.material as THREE.MeshBasicMaterial;
        const on = sel === i;
        mat.opacity = on ? 0.85 + Math.sin(t * 4) * 0.1 : 0.08;
        ring.scale.setScalar(on ? 1.05 : 1);
        plusGroups[i].rotation.y = t * 0.6;
        plusGroups[i].position.y = 1.15 + Math.sin(t * 2 + i) * 0.04;
        const em = emblems[i];
        if (em) em.lookAt(camera.position);
      }
      rim.intensity = 1.0 + Math.sin(t * 1.5) * 0.15;
      const embers = (mount as HTMLElement & { __embers?: THREE.Points }).__embers;
      if (embers) {
        const pos = embers.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < pos.count; i++) {
          let y = pos.getY(i) + 0.004 + Math.sin(t + i) * 0.001;
          if (y > 4) y = 0.3;
          pos.setY(i, y);
          pos.setX(i, pos.getX(i) + Math.sin(t * 0.3 + i) * 0.002);
        }
        pos.needsUpdate = true;
      }
      renderer.render(scene, camera);
    };
    tick();

    const onResize = () => {
      if (!mount) return;
      const nw = mount.clientWidth;
      const nh = mount.clientHeight;
      camera.aspect = nw / Math.max(1, nh);
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener("resize", onResize);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      renderer.domElement.removeEventListener("click", onClick);
      renderer.dispose();
      mount.removeChild(renderer.domElement);
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry?.dispose();
          const m = o.material;
          if (Array.isArray(m)) m.forEach((x) => x.dispose());
          else m?.dispose?.();
        }
      });
    };
  }, [era, theme.accent, theme.fog, theme.key, theme.rim, onSelectSlot, onCreateSlot, fullBleed]);

  // Sync slot filled state → plus / emblem visibility + textures
  useEffect(() => {
    const loader = new THREE.TextureLoader();
    for (let i = 0; i < 4; i++) {
      const hero = slots[i];
      const plus = plusRef.current[i];
      const em = emblemMeshesRef.current[i];
      if (!plus || !em) continue;
      if (hero) {
        plus.visible = false;
        em.visible = true;
        const mat = em.material as THREE.MeshBasicMaterial;
        mat.opacity = 1;
        loader.load(
          raceEmblem(hero.raceId),
          (tex) => {
            tex.colorSpace = THREE.SRGBColorSpace;
            mat.map = tex;
            mat.needsUpdate = true;
          },
          undefined,
          () => {
            mat.color.set(theme.accent);
            mat.opacity = 0.7;
          },
        );
      } else {
        plus.visible = true;
        em.visible = false;
        const mat = em.material as THREE.MeshBasicMaterial;
        if (mat.map) {
          mat.map.dispose();
          mat.map = null;
        }
        mat.opacity = 0;
      }
    }
  }, [slots, theme.accent]);

  const plateStyle =
    theme.plate
      ? {
          backgroundImage: `linear-gradient(180deg,rgba(5,6,12,0.35),rgba(5,6,12,0.82)), url(${uiAssetUrl(theme.plate)})`,
          backgroundSize: "cover",
          backgroundPosition: "center bottom",
        }
      : {
          background: `radial-gradient(ellipse at 50% 40%, ${theme.accent}22 0%, #07090f 65%)`,
        };

  return (
    <div
      className={
        fullBleed
          ? `absolute inset-0 w-full h-full overflow-hidden ${className}`
          : `relative w-full overflow-hidden rounded-xl border border-white/10 ${className}`
      }
    >
      {/* Plate / mood */}
      <div className="absolute inset-0 z-0" style={plateStyle} />
      <div className="absolute inset-0 z-0 bg-gradient-to-b from-black/40 via-transparent to-black/75 pointer-events-none" />

      {/* Title chrome */}
      <div className="absolute top-3 left-0 right-0 z-20 text-center pointer-events-none">
        <div
          className={`font-display font-bold tracking-[0.28em] ${fullBleed ? "text-2xl sm:text-4xl" : "text-lg sm:text-2xl"}`}
          style={{
            color: theme.accent,
            textShadow: `0 0 18px ${theme.accent}88, 0 2px 8px #000`,
          }}
        >
          {meta.sceneTitle}
        </div>
        <div className="text-[10px] uppercase tracking-[0.35em] text-white/50 mt-1">
          {meta.pipeline} · 4 slots · AI deck engagement · Engine Account
        </div>
      </div>

      {/* Three canvas — full bleed fills parent for production cinema */}
      <div
        ref={mountRef}
        className={
          fullBleed
            ? "absolute inset-0 z-10 w-full h-full"
            : "relative z-10 w-full h-[min(52vh,420px)] min-h-[280px]"
        }
      />

      {/* Slot labels + game UI under pedestals */}
      <div className="absolute bottom-3 left-0 right-0 z-20 px-3 sm:px-8">
        <div className="grid grid-cols-4 gap-2 max-w-3xl mx-auto">
          {Array.from({ length: 4 }, (_, i) => {
            const hero = slots[i];
            const on = selectedIndex === i;
            return (
              <button
                key={i}
                type="button"
                onClick={() => (hero ? onSelectSlot(i) : onCreateSlot(i))}
                className={`rounded-lg border px-1.5 py-2 text-center transition backdrop-blur-sm ${
                  on
                    ? "border-amber-400/70 bg-amber-500/15 shadow-[0_0_16px_rgba(246,201,69,0.25)]"
                    : "border-white/10 bg-black/45 hover:border-white/25"
                }`}
              >
                {hero ? (
                  <>
                    <div className="font-display text-[11px] sm:text-xs text-amber-50 truncate">
                      {hero.name}
                    </div>
                    <div className="text-[9px] text-white/45 capitalize truncate">
                      {hero.raceId} · Lv {hero.level ?? 20}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="font-display text-[11px] text-white/55">Slot {i + 1}</div>
                    <div className="text-[9px] font-mono" style={{ color: theme.accent }}>
                      + Add hero
                    </div>
                  </>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
