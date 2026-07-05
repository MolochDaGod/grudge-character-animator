import { useEffect, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { ENV_SCALE, ENV_URLS } from "../world/vfx/vfxCatalog";

interface IslandCache {
  root: THREE.Group;
  clip: THREE.AnimationClip | null;
}

let islandPromise: Promise<IslandCache> | null = null;

function loadIsland(): Promise<IslandCache> {
  if (!islandPromise) {
    islandPromise = new Promise((resolve, reject) => {
      new GLTFLoader().load(
        ENV_URLS.pirateIsland,
        (gltf) => resolve({ root: gltf.scene, clip: gltf.animations[0] ?? null }),
        undefined,
        (err) => {
          islandPromise = null;
          reject(err);
        },
      );
    });
  }
  return islandPromise;
}

/** Slow orbit camera for the class-select pirate island hero shot. */
function OrbitCamera() {
  const { camera } = useThree();
  const tRef = useRef(0);
  useFrame((_, delta) => {
    tRef.current += delta * 0.12;
    const t = tRef.current;
    const r = 14;
    camera.position.set(Math.sin(t) * r, 5.5 + Math.sin(t * 0.7) * 0.6, Math.cos(t) * r);
    camera.lookAt(0, 1.2, 0);
  });
  return null;
}

/**
 * Pirate island GLB backdrop — dock + palms for the race/class selector.
 * Characters post on the central dock (silhouette markers until live avatars wire in).
 */
export function PirateIslandBackdrop() {
  const rootRef = useRef<THREE.Group>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadIsland()
      .then((cache) => {
        if (cancelled || !rootRef.current) return;
        const island = cache.root.clone(true);
        island.scale.setScalar(ENV_SCALE.pirateIsland);
        island.position.set(0, 0, 0);
        island.traverse((node) => {
          if (node instanceof THREE.Mesh) {
            node.castShadow = true;
            node.receiveShadow = true;
          }
        });
        rootRef.current.add(island);
        if (cache.clip) {
          mixerRef.current = new THREE.AnimationMixer(island);
          const action = mixerRef.current.clipAction(cache.clip);
          action.play();
        }
      })
      .catch((err) => console.warn("[classSelect] pirate island load failed", err));
    return () => {
      cancelled = true;
      mixerRef.current?.stopAllAction();
    };
  }, []);

  useFrame((_, delta) => mixerRef.current?.update(delta));

  return (
    <>
      <color attach="background" args={["#05060c"]} />
      <fog attach="fog" args={["#0a0e1a", 18, 42]} />
      <ambientLight intensity={0.45} color="#8ab4ff" />
      <directionalLight position={[8, 14, 6]} intensity={1.1} color="#ffe8c8" castShadow />
      <hemisphereLight args={["#6ec8ff", "#1a1020", 0.35]} />
      <group ref={rootRef} />
      {/* Dock posting markers — where locked builds stand on the island */}
      {[[-1.2, 0.15, 0.8], [0, 0.15, 1.1], [1.2, 0.15, 0.8]].map(([x, y, z], i) => (
        <mesh key={i} position={[x, y, z]} rotation-x={-Math.PI / 2}>
          <ringGeometry args={[0.42, 0.52, 32]} />
          <meshBasicMaterial color="#f6c945" transparent opacity={0.35} side={THREE.DoubleSide} />
        </mesh>
      ))}
      <OrbitCamera />
    </>
  );
}