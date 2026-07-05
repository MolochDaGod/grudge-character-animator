import { useEffect, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { VFX_SCALE, VFX_URLS } from "./vfxCatalog";

export interface EarthquakeRequest {
  x: number;
  y: number;
  z: number;
  power: number;
}

interface ActiveBurst extends EarthquakeRequest {
  t: number;
}

interface EarthquakeCache {
  template: THREE.Group;
  clip: THREE.AnimationClip | null;
}

let cachePromise: Promise<EarthquakeCache> | null = null;
const pending: EarthquakeRequest[] = [];

function loadEarthquake(): Promise<EarthquakeCache> {
  if (!cachePromise) {
    cachePromise = new Promise((resolve, reject) => {
      new GLTFLoader().load(
        VFX_URLS.earthquake,
        (gltf) => {
          const template = gltf.scene;
          template.traverse((node) => {
            if (!(node instanceof THREE.Mesh)) return;
            node.castShadow = false;
            node.receiveShadow = false;
            const mats = Array.isArray(node.material) ? node.material : [node.material];
            for (const mat of mats) {
              if (mat instanceof THREE.MeshStandardMaterial) {
                mat.transparent = true;
                mat.depthWrite = false;
              }
            }
          });
          resolve({ template, clip: gltf.animations[0] ?? null });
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

/** Queue a ground/wall earthquake burst at world position. */
export function queueEarthquake(x: number, y: number, z: number, power = 1): void {
  pending.push({ x, y, z, power });
}

/**
 * Ground-impact earthquake GLB — plays on knockback slams and wall hits.
 */
export function EarthquakeBurst() {
  const poolRef = useRef<THREE.Group[]>([]);
  const mixersRef = useRef<THREE.AnimationMixer[]>([]);
  const activeRef = useRef<ActiveBurst[]>([]);
  const rootRef = useRef<THREE.Group>(null);
  const clipRef = useRef<THREE.AnimationClip | null>(null);
  const readyRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    loadEarthquake()
      .then((cache) => {
        if (cancelled) return;
        clipRef.current = cache.clip;
        readyRef.current = true;
        for (let i = 0; i < 3; i++) {
          const inst = cache.template.clone(true);
          inst.visible = false;
          inst.scale.setScalar(VFX_SCALE.earthquake);
          rootRef.current?.add(inst);
          poolRef.current.push(inst);
          if (cache.clip) mixersRef.current.push(new THREE.AnimationMixer(inst));
        }
      })
      .catch((err) => console.warn("[world] earthquake VFX load failed", err));
    return () => {
      cancelled = true;
      for (const m of mixersRef.current) m.stopAllAction();
    };
  }, []);

  const spawn = (req: EarthquakeRequest): void => {
    const inst = poolRef.current.find((g) => !g.visible);
    if (!inst) return;
    const idx = poolRef.current.indexOf(inst);
    const mixer = mixersRef.current[idx];
    const scale = VFX_SCALE.earthquake * (0.65 + req.power * 0.7);
    inst.position.set(req.x, req.y, req.z);
    inst.scale.setScalar(scale);
    inst.visible = true;
    if (mixer && clipRef.current) {
      mixer.stopAllAction();
      const action = mixer.clipAction(clipRef.current);
      action.reset();
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = true;
      action.play();
    }
    activeRef.current.push({ ...req, t: 1.35 });
  };

  useFrame((_, delta) => {
    for (const m of mixersRef.current) m.update(delta);

    while (pending.length > 0 && readyRef.current) {
      const req = pending.shift();
      if (req) spawn(req);
    }

    activeRef.current = activeRef.current.filter((b) => {
      b.t -= delta;
      if (b.t > 0) return true;
      const inst = poolRef.current.find(
        (g) => g.visible && g.position.x === b.x && g.position.z === b.z,
      );
      if (inst) inst.visible = false;
      return false;
    });
  });

  return <group ref={rootRef} />;
}