import { Suspense, useEffect, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls, Grid, Environment } from "@react-three/drei";
import * as THREE from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { TGALoader } from "three/examples/jsm/loaders/TGALoader.js";
import { useFrame } from "@react-three/fiber";
import { useCharacterStore } from "../../hooks/useCharacterStore";
import { AnimationLoader } from "./AnimationLoader";
import type { RaceConfig } from "../../types/races";

interface CharacterInnerProps {
  race: RaceConfig;
  textureUrl: string;
}

function CharacterInner({ race, textureUrl }: CharacterInnerProps) {
  const {
    currentAnim,
    hiddenMeshes,
    speed,
    showWireframe,
    showSkeleton,
    setMeshNames,
    setIsLoading,
    setLoadError,
  } = useCharacterStore();

  const groupRef = useRef<THREE.Group>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const currentActionRef = useRef<THREE.AnimationAction | null>(null);
  const skeletonRef = useRef<THREE.Skeleton | null>(null);
  const [modelObj, setModelObj] = useState<THREE.Group | null>(null);

  // Load model + texture in parallel; reload both when race changes
  useEffect(() => {
    if (!race?.modelUrl || !textureUrl) return;

    setIsLoading(true);
    setModelObj(null);
    mixerRef.current = null;
    skeletonRef.current = null;
    currentActionRef.current = null;

    let cancelled = false;

    const tgaLoader = new TGALoader();
    const fbxLoader = new FBXLoader();

    const texturePromise = new Promise<THREE.Texture>((res, rej) => {
      tgaLoader.load(textureUrl, (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.flipY = false;
        res(tex);
      }, undefined, rej);
    });

    const modelPromise = new Promise<THREE.Group>((res, rej) => {
      fbxLoader.load(race.modelUrl, res, undefined, rej);
    });

    Promise.all([modelPromise, texturePromise]).then(([fbx, texture]) => {
      if (cancelled) return;

      const meshNames: string[] = [];
      let foundSkeleton: THREE.Skeleton | null = null;

      fbx.traverse((child) => {
        if (child instanceof THREE.SkinnedMesh || child instanceof THREE.Mesh) {
          child.castShadow = true;
          child.receiveShadow = true;
          if (child.name) meshNames.push(child.name);

          if (child instanceof THREE.SkinnedMesh && !foundSkeleton && child.skeleton) {
            foundSkeleton = child.skeleton;
          }

          // Replace with Lambert (toon: no specular highlights, matching .mat shader settings)
          const origMats = Array.isArray(child.material) ? child.material : [child.material];
          const newMats = origMats.map(() => {
            const mat = new THREE.MeshLambertMaterial({
              map: texture,
              color: 0xffffff,
            });
            return mat;
          });
          child.material = newMats.length === 1 ? newMats[0] : newMats;
        }
      });

      // Face the character toward the camera
      fbx.rotation.y = Math.PI / 2;

      // Auto-fit to a ~2-unit bounding box
      fbx.updateWorldMatrix(true, true);
      const box = new THREE.Box3().setFromObject(fbx);
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z);
      if (maxDim > 0) fbx.scale.setScalar(2 / maxDim);

      // Sit model on y=0
      fbx.updateWorldMatrix(true, true);
      const box2 = new THREE.Box3().setFromObject(fbx);
      fbx.position.set(-center.x * fbx.scale.x, -box2.min.y, -center.z * fbx.scale.z);

      mixerRef.current = new THREE.AnimationMixer(fbx);
      skeletonRef.current = foundSkeleton;
      setMeshNames(meshNames);
      setModelObj(fbx);
      setIsLoading(false);
    }).catch((err) => {
      if (cancelled) return;
      setLoadError(`Failed to load: ${err instanceof Error ? err.message : String(err)}`);
      setIsLoading(false);
    });

    return () => { cancelled = true; };
  }, [race.modelUrl, setMeshNames, setIsLoading, setLoadError]);

  // Hot-swap texture when variant changes without reloading the model
  useEffect(() => {
    if (!modelObj || !textureUrl) return;

    const tgaLoader = new TGALoader();
    tgaLoader.load(textureUrl, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.flipY = false;

      modelObj.traverse((child) => {
        if (child instanceof THREE.SkinnedMesh || child instanceof THREE.Mesh) {
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          mats.forEach((m) => {
            const lam = m as THREE.MeshLambertMaterial;
            lam.map = tex;
            lam.needsUpdate = true;
          });
        }
      });
    });
  }, [textureUrl, modelObj]);

  // Mesh visibility + wireframe
  useEffect(() => {
    if (!modelObj) return;
    modelObj.traverse((child) => {
      if (child instanceof THREE.Mesh || child instanceof THREE.SkinnedMesh) {
        child.visible = !hiddenMeshes.has(child.name);
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach((m) => {
          (m as THREE.MeshLambertMaterial).wireframe = showWireframe;
        });
      }
    });
  }, [modelObj, hiddenMeshes, showWireframe]);

  useEffect(() => {
    if (currentActionRef.current) {
      currentActionRef.current.timeScale = speed;
    }
  }, [speed]);

  useFrame((_, delta) => {
    if (mixerRef.current) mixerRef.current.update(delta);
  });

  return (
    <group ref={groupRef}>
      {modelObj && <primitive object={modelObj} />}
      {modelObj && showSkeleton && <skeletonHelper args={[modelObj]} />}
      {mixerRef.current && skeletonRef.current && (
        <AnimationLoader
          mixer={mixerRef.current}
          skeleton={skeletonRef.current}
          anim={currentAnim}
          speed={speed}
          currentActionRef={currentActionRef}
        />
      )}
    </group>
  );
}

export function Scene({ race, textureUrl }: { race: RaceConfig; textureUrl: string }) {
  const [webglFailed, setWebglFailed] = useState(false);

  if (webglFailed) {
    return (
      <div className="flex-1 flex items-center justify-center bg-slate-900 text-slate-400 flex-col gap-3 p-8">
        <div className="text-5xl">🖥️</div>
        <div className="text-lg font-semibold text-slate-300">WebGL not available</div>
        <p className="text-sm text-center max-w-sm">
          Your browser's WebGL context could not be created. Try opening in a new tab.
        </p>
      </div>
    );
  }

  return (
    <Canvas
      shadows
      camera={{ position: [0, 1.5, 4], fov: 50 }}
      style={{ background: "#1a1a2e" }}
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, failIfMajorPerformanceCaveat: false }}
      onCreated={({ gl }) => {
        if (!gl) setWebglFailed(true);
      }}
    >
      <Suspense fallback={null}>
        <ambientLight intensity={0.5} />
        <directionalLight
          castShadow
          position={[5, 8, 5]}
          intensity={1.5}
          shadow-mapSize={[2048, 2048]}
        />
        <directionalLight position={[-5, 3, -5]} intensity={0.5} color="#a0b4ff" />
        <pointLight position={[0, 3, 0]} intensity={0.3} color="#ff9060" />

        <CharacterInner race={race} textureUrl={textureUrl} />

        <Grid
          args={[20, 20]}
          position={[0, -0.01, 0]}
          cellSize={0.5}
          cellThickness={0.5}
          cellColor="#3a3a5c"
          sectionSize={2}
          sectionThickness={1}
          sectionColor="#6060aa"
          fadeDistance={15}
          fadeStrength={1}
        />

        <OrbitControls
          target={[0, 1, 0]}
          minDistance={1}
          maxDistance={10}
          enablePan={true}
        />
        <Environment preset="city" />
      </Suspense>
    </Canvas>
  );
}
