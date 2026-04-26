import { Suspense, useEffect, useRef, useState } from "react";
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

function upgradeMaterial(mat: THREE.Material, wireframe: boolean): THREE.MeshStandardMaterial {
  let std: THREE.MeshStandardMaterial;

  if (mat instanceof THREE.MeshStandardMaterial) {
    std = mat;
  } else if (mat instanceof THREE.MeshPhongMaterial) {
    std = new THREE.MeshStandardMaterial({
      map: mat.map,
      color: mat.color.clone(),
      normalMap: mat.normalMap,
      emissive: mat.emissive.clone(),
      emissiveMap: mat.emissiveMap,
      roughness: 0.7,
      metalness: 0.15,
      name: mat.name,
    });
  } else {
    std = new THREE.MeshStandardMaterial({
      color: (mat as THREE.MeshBasicMaterial).color?.clone() ?? new THREE.Color(0x888888),
      roughness: 0.75,
      metalness: 0.1,
      name: mat.name,
    });
  }

  std.wireframe = wireframe;
  std.side = THREE.FrontSide;
  std.shadowSide = THREE.BackSide;
  return std;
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
            child.frustumCulled = false;

            const mats = Array.isArray(child.material) ? child.material : [child.material];
            const upgraded = mats.map((m) => upgradeMaterial(m, showWireframe));
            child.material = upgraded.length === 1 ? upgraded[0] : upgraded;

            if (child.name) meshNames.push(child.name);
            if (!foundSkeleton && child.skeleton) {
              foundSkeleton = child.skeleton;
            }
          } else if (child instanceof THREE.Mesh) {
            child.castShadow = true;
            child.receiveShadow = true;
            child.frustumCulled = false;

            const mats = Array.isArray(child.material) ? child.material : [child.material];
            const upgraded = mats.map((m) => upgradeMaterial(m, showWireframe));
            child.material = upgraded.length === 1 ? upgraded[0] : upgraded;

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
          if (m instanceof THREE.MeshStandardMaterial) {
            m.wireframe = showWireframe;
          }
        });
      }
    });
  }, [modelObj, hiddenMeshes, showWireframe]);

  useEffect(() => {
    if (!modelObj) return;
    if (skeletonHelperRef.current) {
      skeletonHelperRef.current.visible = showSkeleton;
    } else if (showSkeleton) {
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
        toneMappingExposure: 1.1,
        outputColorSpace: THREE.SRGBColorSpace,
        failIfMajorPerformanceCaveat: false,
      }}
      onCreated={({ gl }) => {
        gl.shadowMap.enabled = true;
        gl.shadowMap.type = THREE.PCFShadowMap;
        if (!gl.getContext()) setWebglError("WebGL context creation failed.");
      }}
    >
      <Suspense fallback={null}>
        {/* Key light — main directional from upper-front-right */}
        <directionalLight
          castShadow
          position={[4, 8, 4]}
          intensity={2.2}
          color="#fff8f0"
          shadow-mapSize-width={2048}
          shadow-mapSize-height={2048}
          shadow-camera-near={0.5}
          shadow-camera-far={30}
          shadow-camera-left={-4}
          shadow-camera-right={4}
          shadow-camera-top={6}
          shadow-camera-bottom={-2}
          shadow-bias={-0.0004}
        />

        {/* Fill light — cool rim from back-left */}
        <directionalLight
          position={[-5, 4, -5]}
          intensity={0.55}
          color="#8ab4f8"
        />

        {/* Bounce light — warm from below */}
        <pointLight
          position={[0, 0.3, 2]}
          intensity={0.5}
          color="#ffcc88"
          distance={8}
          decay={2}
        />

        {/* Ambient to fill shadow side */}
        <ambientLight intensity={0.35} color="#c8d8ff" />

        <CharacterInner modelUrl={modelUrl} />

        <Grid
          args={[20, 20]}
          position={[0, -0.01, 0]}
          cellSize={0.5}
          cellThickness={0.5}
          cellColor="#1e1e3c"
          sectionSize={2}
          sectionThickness={1}
          sectionColor="#3a3a6a"
          fadeDistance={14}
          fadeStrength={1}
          infiniteGrid
        />

        <OrbitControls
          target={[0, 1.2, 0]}
          minDistance={1.5}
          maxDistance={12}
          enablePan
          enableDamping
          dampingFactor={0.06}
        />

        <Environment preset="city" environmentIntensity={0.4} />
      </Suspense>
    </Canvas>
  );
}
