/**
 * Captain's quarters 4-hero stage — SSOT from project (3).json / scene cabin.
 *
 * Authoring:
 *   D:\Games\Models\project (3).json
 *   - captains_quarters_SI
 *   - slot1_hero … slot4_hero at x = −1.05, −0.35, 0.35, 1.05 · z = 0.55
 *   - Camera eye (0.15, 1.55, 4.75) → look (0, 0.95, 0.55) · fov 42 · near 0.35
 *
 * Example Armature characters are stripped; slots load real Warlords grudge6 heroes.
 */
import { useEffect, useRef } from "react";
import * as THREE from "three";
import type { FoundryCrewHero } from "./foundryCrewLoader";
import {
  loadFoundryCrewHero,
  setCrewAnim,
  type LoadedCrew,
} from "./foundryCrewLoader";
import { createGltfLoader } from "../../lib/gltfLoader";

/** project (3) Camera — already SI metres relative to cabin floor */
export const CABIN_CAMERA = {
  position: new THREE.Vector3(0.15, 1.55, 4.75),
  lookAt: new THREE.Vector3(0, 0.95, 0.55),
  fov: 42,
  near: 0.35,
  far: 80,
} as const;

/** project (3) slot*_hero local feet (metres on cabin floor) */
export const CABIN_SLOT_FEET: THREE.Vector3[] = [
  new THREE.Vector3(-1.05, 0, 0.55),
  new THREE.Vector3(-0.35, 0, 0.55),
  new THREE.Vector3(0.35, 0, 0.55),
  new THREE.Vector3(1.05, 0, 0.55),
];

const CABIN_URLS = [
  "/assets/world/airship/captains_quarters.glb",
  "/assets/world/airship/captains_cabin.glb",
  "https://character.grudge-studio.com/assets/world/airship/captains_cabin.glb",
];

export interface CaptainsQuartersCinemaProps {
  slots: (FoundryCrewHero | null)[];
  selectedIndex: number | null;
  onSelectSlot: (index: number) => void;
  onCreateSlot: (index: number) => void;
  onEnterPlay?: () => void;
  className?: string;
}

/** Remove example/demo characters from cabin GLB (keep furniture + architecture). */
function stripExampleCharacters(root: THREE.Object3D): number {
  const kill: THREE.Object3D[] = [];
  root.traverse((o) => {
    const n = (o.name || "").toLowerCase();
    if (
      /slot\d*_?hero|example|mannequin|mixamo|bip001|armature|skeleton|dummy|placeholder|preview.?char/i.test(
        n,
      )
    ) {
      kill.push(o);
      return;
    }
    // Skinned meshes not part of furniture — hide (demo NPCs)
    const m = o as THREE.SkinnedMesh;
    if (m.isSkinnedMesh && !/cloth|curtain|flag|banner|carpet/i.test(n)) {
      kill.push(o);
    }
  });
  let removed = 0;
  for (const o of kill) {
    o.parent?.remove(o);
    removed++;
  }
  return removed;
}

function fitCabinToSi(root: THREE.Object3D): void {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  if (box.isEmpty()) return;
  const size = box.getSize(new THREE.Vector3());
  // Cabin interior ~5–7 m deep for camera at z=4.75
  const longest = Math.max(size.x, size.z, 0.01);
  const target = 6.5;
  const s = target / longest;
  if (Math.abs(s - 1) > 0.08) {
    root.scale.multiplyScalar(s);
    root.updateMatrixWorld(true);
  }
  const box2 = new THREE.Box3().setFromObject(root);
  const c = box2.getCenter(new THREE.Vector3());
  // Center XZ on 0; feet of floor at y=0
  root.position.x -= c.x;
  root.position.z -= c.z;
  root.position.y -= box2.min.y;
  root.updateMatrixWorld(true);
}

export function CaptainsQuartersCinema({
  slots,
  selectedIndex,
  onSelectSlot,
  onCreateSlot,
  className = "",
}: CaptainsQuartersCinemaProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const slotsRef = useRef(slots);
  slotsRef.current = slots;
  const selectedRef = useRef(selectedIndex);
  selectedRef.current = selectedIndex;
  const onSelectRef = useRef(onSelectSlot);
  onSelectRef.current = onSelectSlot;
  const onCreateRef = useRef(onCreateSlot);
  onCreateRef.current = onCreateSlot;

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    let disposed = false;
    let raf = 0;

    const w0 = el.clientWidth || 1280;
    const h0 = el.clientHeight || 720;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w0, h0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = true;
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x120c0a);
    scene.fog = new THREE.Fog(0x1a100c, 8, 28);

    const camera = new THREE.PerspectiveCamera(
      CABIN_CAMERA.fov,
      w0 / Math.max(h0, 1),
      CABIN_CAMERA.near,
      CABIN_CAMERA.far,
    );
    camera.position.copy(CABIN_CAMERA.position);
    camera.lookAt(CABIN_CAMERA.lookAt);

    scene.add(new THREE.HemisphereLight(0xffe8c8, 0x2a1810, 0.65));
    const key = new THREE.DirectionalLight(0xffd9a0, 1.15);
    key.position.set(2.2, 4.5, 3.5);
    key.castShadow = true;
    scene.add(key);
    const lamp = new THREE.PointLight(0xffaa55, 1.5, 14);
    lamp.position.set(0.15, 2.15, 0.4);
    scene.add(lamp);
    const fill = new THREE.PointLight(0x88aacc, 0.35, 16);
    fill.position.set(-1.5, 1.8, 2.5);
    scene.add(fill);

    const heroRoot = new THREE.Group();
    heroRoot.name = "WarlordsHeroes";
    scene.add(heroRoot);

    type SlotRt = {
      index: number;
      root: THREE.Group | null;
      crew: LoadedCrew | null;
      pad: THREE.Mesh;
    };
    const slotRts: SlotRt[] = CABIN_SLOT_FEET.map((feet, i) => {
      const pad = new THREE.Mesh(
        new THREE.CircleGeometry(0.38, 28),
        new THREE.MeshBasicMaterial({
          color: 0xc8a84b,
          transparent: true,
          opacity: 0.22,
          depthWrite: false,
        }),
      );
      pad.rotation.x = -Math.PI / 2;
      pad.position.copy(feet);
      pad.position.y = 0.02;
      pad.userData.slotIndex = i;
      scene.add(pad);
      return { index: i, root: null, crew: null, pad };
    });

    const reloadHeroes = async (next: (FoundryCrewHero | null)[]) => {
      for (const rt of slotRts) {
        rt.crew?.mixer?.stopAllAction();
        if (rt.root) heroRoot.remove(rt.root);
        rt.root = null;
        rt.crew = null;
      }
      for (let i = 0; i < 4; i++) {
        const hero = next[i];
        const feet = CABIN_SLOT_FEET[i]!;
        if (!hero) continue;
        try {
          const loaded = await loadFoundryCrewHero(hero);
          if (disposed) return;
          const g = loaded.root;
          g.position.copy(feet);
          // Face camera (camera is +Z looking toward −Z roughly at slots)
          g.rotation.y = Math.PI;
          heroRoot.add(g);
          setCrewAnim(loaded, "idle");
          slotRts[i] = { ...slotRts[i]!, root: g, crew: loaded };
        } catch (e) {
          console.warn("[CaptainsQuarters] hero load fail", i, e);
        }
      }
    };

    void (async () => {
      const loader = await createGltfLoader();
      let cabin: THREE.Object3D | null = null;
      for (const url of CABIN_URLS) {
        try {
          const gltf = await loader.loadAsync(url);
          if (disposed) return;
          cabin = gltf.scene;
          console.info("[CaptainsQuarters] cabin loaded", url);
          break;
        } catch (e) {
          console.warn("[CaptainsQuarters] cabin fail", url, e);
        }
      }
      if (cabin) {
        const stripped = stripExampleCharacters(cabin);
        console.info("[CaptainsQuarters] stripped example meshes", stripped);
        cabin.traverse((o) => {
          const m = o as THREE.Mesh;
          if (!m.isMesh) return;
          m.castShadow = true;
          m.receiveShadow = true;
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          for (const mat of mats) {
            if (!mat) continue;
            const sm = mat as THREE.MeshStandardMaterial;
            if (sm.map) sm.map.colorSpace = THREE.SRGBColorSpace;
          }
        });
        fitCabinToSi(cabin);
        // Room opening toward +Z camera (project 3). If we face a wall, flip.
        cabin.rotation.y = Math.PI;
        cabin.updateMatrixWorld(true);
        const b3 = new THREE.Box3().setFromObject(cabin);
        const c3 = b3.getCenter(new THREE.Vector3());
        cabin.position.x -= c3.x;
        cabin.position.z -= c3.z;
        cabin.position.y -= b3.min.y;
        scene.add(cabin);
      } else {
        // Minimal cabin fallback — open toward camera at +Z
        const floor = new THREE.Mesh(
          new THREE.PlaneGeometry(7, 6),
          new THREE.MeshStandardMaterial({ color: 0x3a2818, roughness: 0.9 }),
        );
        floor.rotation.x = -Math.PI / 2;
        scene.add(floor);
        const wall = new THREE.Mesh(
          new THREE.BoxGeometry(7, 3, 0.15),
          new THREE.MeshStandardMaterial({ color: 0x2a1c14 }),
        );
        wall.position.set(0, 1.5, -1.8);
        scene.add(wall);
      }

      // LOCK project (3) camera after cabin fit
      camera.position.copy(CABIN_CAMERA.position);
      camera.lookAt(CABIN_CAMERA.lookAt);
      camera.fov = CABIN_CAMERA.fov;
      camera.near = CABIN_CAMERA.near;
      camera.far = CABIN_CAMERA.far;
      camera.updateProjectionMatrix();

      await reloadHeroes(slotsRef.current);
    })();

    // Re-load when slots prop identity changes via external signal
    const slotsWatch = setInterval(() => {
      /* parent re-mounts effect when slots change via key if needed */
    }, 999999);

    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const onClick = (ev: MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      ndc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      ray.setFromCamera(ndc, camera);
      const pads = slotRts.map((s) => s.pad);
      const hits = ray.intersectObjects(pads, false);
      if (hits[0]) {
        const i = hits[0].object.userData.slotIndex as number;
        const hero = slotsRef.current[i];
        if (hero) onSelectRef.current(i);
        else onCreateRef.current(i);
      }
    };
    renderer.domElement.addEventListener("click", onClick);

    const clock = new THREE.Clock();
    const tick = () => {
      if (disposed) return;
      const t = clock.getElapsedTime();
      const dt = Math.min(clock.getDelta(), 0.05);
      // Locked cam — micro breathe only (project 3 framing)
      camera.position.x = CABIN_CAMERA.position.x + Math.sin(t * 0.14) * 0.04;
      camera.position.y = CABIN_CAMERA.position.y + Math.sin(t * 0.11) * 0.02;
      camera.lookAt(CABIN_CAMERA.lookAt);
      lamp.intensity = 1.35 + Math.sin(t * 2.0) * 0.12;

      for (const rt of slotRts) {
        const sel = selectedRef.current === rt.index;
        const mat = rt.pad.material as THREE.MeshBasicMaterial;
        mat.opacity = sel ? 0.55 : rt.crew ? 0.28 : 0.18;
        mat.color.setHex(sel ? 0xffe08a : rt.crew ? 0x6ecbff : 0xc8a84b);
        rt.crew?.mixer?.update(dt);
      }
      renderer.render(scene, camera);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    const onResize = () => {
      const ww = el.clientWidth;
      const hh = el.clientHeight;
      camera.aspect = ww / Math.max(hh, 1);
      camera.updateProjectionMatrix();
      renderer.setSize(ww, hh);
    };
    window.addEventListener("resize", onResize);

    return () => {
      disposed = true;
      clearInterval(slotsWatch);
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      renderer.domElement.removeEventListener("click", onClick);
      renderer.dispose();
      if (renderer.domElement.parentNode) {
        renderer.domElement.parentNode.removeChild(renderer.domElement);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- remount on slots signature
  }, [slots.map((s) => s?.id ?? "empty").join("|")]);

  return (
    <div
      ref={mountRef}
      className={`absolute inset-0 w-full h-full ${className}`}
      aria-label="Captain's quarters · 4 Warlords heroes"
    />
  );
}
