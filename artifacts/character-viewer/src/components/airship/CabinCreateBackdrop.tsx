/**
 * Captain's quarters interior stage for Foundry create.
 * Loads captains_cabin.glb behind the create form (warlords cabin create).
 */
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { createGltfLoader } from "../../lib/gltfLoader";

const CABIN_URLS = [
  "/assets/world/airship/captains_quarters.glb",
  "/assets/world/airship/captains_cabin.glb",
  "https://character.grudge-studio.com/assets/world/airship/captains_quarters.glb",
  "https://character.grudge-studio.com/assets/world/airship/captains_cabin.glb",
];

export function CabinCreateBackdrop({ className = "" }: { className?: string }) {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    let disposed = false;
    let raf = 0;

    const w = el.clientWidth || 800;
    const h = el.clientHeight || 600;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1a100c);
    // project (3).json Camera — same as CaptainsQuartersCinema
    const camera = new THREE.PerspectiveCamera(42, w / Math.max(h, 1), 0.35, 80);
    camera.position.set(0.15, 1.55, 4.75);
    camera.lookAt(0, 0.95, 0.55);

    scene.add(new THREE.HemisphereLight(0xffe8c8, 0x2a1810, 0.7));
    const key = new THREE.DirectionalLight(0xffd9a0, 1.1);
    key.position.set(2, 4, 3);
    scene.add(key);
    const lamp = new THREE.PointLight(0xffaa55, 1.4, 12);
    lamp.position.set(0.2, 2.1, 0.5);
    scene.add(lamp);

    let root: THREE.Object3D | null = null;

    void (async () => {
      const loader = await createGltfLoader();
      for (const url of CABIN_URLS) {
        try {
          const gltf = await loader.loadAsync(url);
          if (disposed) return;
          root = gltf.scene;
          root.traverse((o) => {
            const m = o as THREE.Mesh;
            if (!m.isMesh) return;
            m.castShadow = true;
            m.receiveShadow = true;
            const mats = Array.isArray(m.material) ? m.material : [m.material];
            for (const mat of mats) {
              if (mat && "map" in mat && (mat as THREE.MeshStandardMaterial).map) {
                (mat as THREE.MeshStandardMaterial).map!.colorSpace =
                  THREE.SRGBColorSpace;
              }
            }
          });
          // Strip example characters; SI cabin for project-3 camera
          root.traverse((o) => {
            const n = (o.name || "").toLowerCase();
            if (/slot\d|armature|mixamo|bip001|mannequin|example/i.test(n)) {
              o.visible = false;
            }
            if ((o as THREE.SkinnedMesh).isSkinnedMesh) o.visible = false;
          });
          const box = new THREE.Box3().setFromObject(root);
          const size = box.getSize(new THREE.Vector3());
          const longest = Math.max(size.x, size.z, 0.01);
          const s = 6.5 / longest;
          root.scale.multiplyScalar(s);
          root.updateMatrixWorld(true);
          const box2 = new THREE.Box3().setFromObject(root);
          const c = box2.getCenter(new THREE.Vector3());
          root.position.x -= c.x;
          root.position.z -= c.z;
          root.position.y -= box2.min.y;
          scene.add(root);
          camera.position.set(0.15, 1.55, 4.75);
          camera.lookAt(0, 0.95, 0.55);
          console.info("[CabinCreate] loaded", url);
          return;
        } catch (e) {
          console.warn("[CabinCreate] fail", url, e);
        }
      }
      // Fallback room if cabin missing
      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(8, 8),
        new THREE.MeshStandardMaterial({ color: 0x3a2818 }),
      );
      floor.rotation.x = -Math.PI / 2;
      scene.add(floor);
    })();

    const clock = new THREE.Clock();
    const tick = () => {
      if (disposed) return;
      const t = clock.getElapsedTime();
      camera.position.x = 0.15 + Math.sin(t * 0.14) * 0.04;
      camera.position.y = 1.55 + Math.sin(t * 0.11) * 0.02;
      camera.lookAt(0, 0.95, 0.55);
      lamp.intensity = 1.25 + Math.sin(t * 2.1) * 0.12;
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
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      renderer.dispose();
      if (renderer.domElement.parentNode) {
        renderer.domElement.parentNode.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={mountRef}
      className={`absolute inset-0 z-0 ${className}`}
      aria-hidden
    />
  );
}
