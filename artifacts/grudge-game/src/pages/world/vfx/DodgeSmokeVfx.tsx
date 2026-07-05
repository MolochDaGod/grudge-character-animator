import { useEffect, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { VFX_SCALE, VFX_URLS } from "./vfxCatalog";

export interface DodgeSmokeRequest {
  x: number;
  y: number;
  z: number;
  /** World yaw — smoke trails opposite dodge direction. */
  yaw: number;
}

interface ActivePuff extends DodgeSmokeRequest {
  t: number;
}

interface SmokeCache {
  template: THREE.Group;
  clip: THREE.AnimationClip | null;
}

let cachePromise: Promise<SmokeCache> | null = null;
const pending: DodgeSmokeRequest[] = [];

function loadSmoke(): Promise<SmokeCache> {
  if (!cachePromise) {
    cachePromise = new Promise((resolve, reject) => {
      new GLTFLoader().load(
        VFX_URLS.teleportSmoke,
        (gltf) => {
          gltf.scene.traverse((node) => {
            if (!(node instanceof THREE.Mesh)) return;
            const mats = Array.isArray(node.material) ? node.material : [node.material];
            for (const mat of mats) {
              if (mat instanceof THREE.MeshStandardMaterial) {
                mat.transparent = true;
                mat.depthWrite = false;
                mat.opacity = 0.85;
              }
            }
          });
          resolve({ template: gltf.scene, clip: gltf.animations[0] ?? null });
        },
        undefined,
        (err) => {
          cachePromise = null;
          reject(err);
        },
      );
    });
  }
  return cachePromise;
}

/** Queue teleport smoke at the player's feet on dodge / shadow-step. */
export function queueDodgeSmoke(x: number, y: number, z: number, yaw: number): void {
  pending.push({ x, y, z, yaw });
}

export function DodgeSmokeVfx() {
  const rootRef = useRef<THREE.Group>(null);
  const poolRef = useRef<THREE.Group[]>([]);
  const mixersRef = useRef<THREE.AnimationMixer[]>([]);
  const activeRef = useRef<ActivePuff[]>([]);
  const clipRef = useRef<THREE.AnimationClip | null>(null);
  const readyRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    loadSmoke()
      .then((cache) => {
        if (cancelled) return;
        clipRef.current = cache.clip;
        readyRef.current = true;
        for (let i = 0; i < 4; i++) {
          const inst = cache.template.clone(true);
          inst.visible = false;
          inst.scale.setScalar(VFX_SCALE.teleportSmoke);
          rootRef.current?.add(inst);
          poolRef.current.push(inst);
          if (cache.clip) mixersRef.current.push(new THREE.AnimationMixer(inst));
        }
      })
      .catch((err) => console.warn("[world] dodge smoke load failed", err));
    return () => {
      cancelled = true;
      for (const m of mixersRef.current) m.stopAllAction();
    };
  }, []);

  const spawn = (req: DodgeSmokeRequest): void => {
    const inst = poolRef.current.find((g) => !g.visible);
    if (!inst) return;
    const idx = poolRef.current.indexOf(inst);
    const mixer = mixersRef.current[idx];
    inst.position.set(req.x, req.y + 0.05, req.z);
    inst.rotation.y = req.yaw + Math.PI;
    inst.visible = true;
    if (mixer && clipRef.current) {
      mixer.stopAllAction();
      const action = mixer.clipAction(clipRef.current);
      action.reset();
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = true;
      action.play();
    }
    activeRef.current.push({ ...req, t: 0.9 });
  };

  useFrame((_, delta) => {
    for (const m of mixersRef.current) m.update(delta);

    while (pending.length > 0 && readyRef.current) {
      const req = pending.shift();
      if (req) spawn(req);
    }

    activeRef.current = activeRef.current.filter((p) => {
      p.t -= delta;
      if (p.t > 0) return true;
      const inst = poolRef.current.find(
        (g) => g.visible && Math.abs(g.position.x - p.x) < 0.01 && Math.abs(g.position.z - p.z) < 0.01,
      );
      if (inst) inst.visible = false;
      return false;
    });
  });

  return <group ref={rootRef} />;
}