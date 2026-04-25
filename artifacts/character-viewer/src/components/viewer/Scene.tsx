import { Suspense, useEffect, useRef, useState, useCallback } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Grid, Environment } from "@react-three/drei";
import * as THREE from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OBJLoader } from "three/examples/jsm/loaders/OBJLoader.js";
import { useCharacterStore } from "../../hooks/useCharacterStore";
import { AnimationLoader } from "./AnimationLoader";

export type ModelFormat = "fbx" | "gltf" | "glb" | "obj";

function detectFormat(url: string): ModelFormat {
  const ext = url.split("?")[0].split(".").pop()?.toLowerCase();
  if (ext === "glb" || ext === "gltf") return "gltf";
  if (ext === "obj") return "obj";
  return "fbx";
}

async function loadModel(url: string): Promise<THREE.Group> {
  const format = detectFormat(url);

  if (format === "gltf") {
    const loader = new GLTFLoader();
    return new Promise((resolve, reject) => {
      loader.load(url, (gltf) => resolve(gltf.scene), undefined, reject);
    });
  }

  if (format === "obj") {
    const loader = new OBJLoader();
    return new Promise((resolve, reject) => {
      loader.load(url, resolve, undefined, reject);
    });
  }

  const loader = new FBXLoader();
  return new Promise((resolve, reject) => {
    loader.load(url, resolve, undefined, reject);
  });
}

interface CharacterInnerProps {
  modelUrl: string;
}

function CharacterInner({ modelUrl }: CharacterInnerProps) {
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

  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const currentActionRef = useRef<THREE.AnimationAction | null>(null);
  const skeletonRef = useRef<THREE.Skeleton | null>(null);
  const skeletonHelperRef = useRef<THREE.SkeletonHelper | null>(null);
  const [modelObj, setModelObj] = useState<THREE.Group | null>(null);

  useEffect(() => {
    setIsLoading(true);
    setLoadError(null);
    let cancelled = false;

    loadModel(modelUrl)
      .then((fbx) => {
        if (cancelled) return;

        const meshNames: string[] = [];
        let foundSkeleton: THREE.Skeleton | null = null;

        fbx.traverse((child) => {
          if (child instanceof THREE.SkinnedMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
            if (child.name) meshNames.push(child.name);
            if (!foundSkeleton && child.skeleton) {
              foundSkeleton = child.skeleton;
            }
          } else if (child instanceof THREE.Mesh) {
            child.castShadow = true;
            child.receiveShadow = true;
            if (child.name) meshNames.push(child.name);
          }
        });

        const box = new THREE.Box3().setFromObject(fbx);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z);

        if (maxDim > 0) {
          const scale = 3 / maxDim;
          fbx.scale.setScalar(scale);
          fbx.position.x = -center.x * scale;
          fbx.position.z = -center.z * scale;
          fbx.position.y = -box.min.y * scale;
        }

        const mixer = new THREE.AnimationMixer(fbx);
        mixerRef.current = mixer;
        skeletonRef.current = foundSkeleton;

        if (meshNames.length === 0) {
          fbx.traverse((child) => {
            if (child.name) meshNames.push(child.name);
          });
        }

        setMeshNames(meshNames);
        setModelObj(fbx);
        setIsLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : String(err);
        setLoadError(`Failed to load model: ${msg}`);
        setIsLoading(false);
        console.error("Model load error:", err);
      });

    return () => {
      cancelled = true;
    };
  }, [modelUrl, setMeshNames, setIsLoading, setLoadError]);

  useEffect(() => {
    if (!modelObj) return;
    modelObj.traverse((child) => {
      if (child instanceof THREE.Mesh || child instanceof THREE.SkinnedMesh) {
        child.visible = !hiddenMeshes.has(child.name);
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach((m) => {
          if (m instanceof THREE.Material) {
            (m as THREE.MeshStandardMaterial & { wireframe?: boolean }).wireframe = showWireframe;
          }
        });
      }
    });
  }, [modelObj, hiddenMeshes, showWireframe]);

  useEffect(() => {
    if (!modelObj) return;
    if (skeletonHelperRef.current) {
      skeletonHelperRef.current.visible = showSkeleton;
    } else if (showSkeleton && modelObj) {
      const helper = new THREE.SkeletonHelper(modelObj);
      skeletonHelperRef.current = helper;
      modelObj.add(helper);
    }
  }, [modelObj, showSkeleton]);

  useEffect(() => {
    if (currentActionRef.current) {
      currentActionRef.current.timeScale = speed;
    }
  }, [speed]);

  useFrame((_, delta) => {
    if (mixerRef.current) mixerRef.current.update(delta);
  });

  return (
    <>
      {modelObj && <primitive object={modelObj} />}
      {mixerRef.current && skeletonRef.current && (
        <AnimationLoader
          mixer={mixerRef.current}
          skeleton={skeletonRef.current}
          anim={currentAnim}
          speed={speed}
          currentActionRef={currentActionRef}
        />
      )}
    </>
  );
}

export function Scene({ modelUrl }: { modelUrl: string }) {
  const [webglError, setWebglError] = useState<string | null>(null);

  if (webglError) {
    return (
      <div className="flex-1 flex items-center justify-center bg-slate-900 text-slate-400 flex-col gap-3 p-8">
        <div className="text-5xl">🖥️</div>
        <div className="text-lg font-semibold text-slate-300">WebGL unavailable</div>
        <p className="text-sm text-center max-w-sm text-slate-500">{webglError}</p>
      </div>
    );
  }

  return (
    <Canvas
      shadows
      camera={{ position: [0, 1.5, 5], fov: 50 }}
      style={{ background: "linear-gradient(to bottom, #0f1529 0%, #1a1a2e 100%)" }}
      gl={{
        antialias: true,
        toneMapping: THREE.ACESFilmicToneMapping,
        failIfMajorPerformanceCaveat: false,
      }}
      onCreated={({ gl }) => {
        if (!gl.getContext()) setWebglError("WebGL context creation failed.");
      }}
    >
      <Suspense fallback={null}>
        <ambientLight intensity={0.5} />
        <directionalLight
          castShadow
          position={[5, 8, 5]}
          intensity={1.8}
          shadow-mapSize-width={2048}
          shadow-mapSize-height={2048}
        />
        <directionalLight position={[-4, 4, -4]} intensity={0.5} color="#a0b4ff" />
        <pointLight position={[0, 2, 2]} intensity={0.6} color="#ffc080" distance={10} />

        <CharacterInner modelUrl={modelUrl} />

        <Grid
          args={[20, 20]}
          position={[0, -0.01, 0]}
          cellSize={0.5}
          cellThickness={0.5}
          cellColor="#2a2a4c"
          sectionSize={2}
          sectionThickness={1}
          sectionColor="#4a4a80"
          fadeDistance={14}
          fadeStrength={1}
          infiniteGrid
        />

        <OrbitControls
          target={[0, 1, 0]}
          minDistance={1.5}
          maxDistance={12}
          enablePan
          enableDamping
          dampingFactor={0.05}
        />

        <Environment preset="city" />
      </Suspense>
    </Canvas>
  );
}
