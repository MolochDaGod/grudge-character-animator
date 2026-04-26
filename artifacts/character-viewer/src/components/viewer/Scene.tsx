import { Suspense, useEffect, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls, Grid, Environment } from "@react-three/drei";
import * as THREE from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { useFrame } from "@react-three/fiber";
import { useCharacterStore } from "../../hooks/useCharacterStore";
import { AnimationLoader } from "./AnimationLoader";

function retargetAnimation(
  sourceClip: THREE.AnimationClip,
  targetBoneNames: Set<string>
): THREE.AnimationClip {
  const tracks: THREE.KeyframeTrack[] = [];

  for (const track of sourceClip.tracks) {
    const dotIdx = track.name.indexOf(".");
    const boneName = dotIdx !== -1 ? track.name.substring(0, dotIdx) : track.name;
    const suffix = dotIdx !== -1 ? track.name.substring(dotIdx) : "";

    const cleanName = boneName
      .replace(/^mixamorig:/i, "")
      .replace(/^Armature\|/i, "");

    let matchedBone: string | null = null;

    if (targetBoneNames.has(boneName)) {
      matchedBone = boneName;
    } else if (targetBoneNames.has(cleanName)) {
      matchedBone = cleanName;
    } else {
      const lowerClean = cleanName.toLowerCase();
      for (const tb of targetBoneNames) {
        const lowerTb = tb.replace(/^mixamorig:/i, "").toLowerCase();
        if (lowerTb === lowerClean || lowerTb.includes(lowerClean) || lowerClean.includes(lowerTb)) {
          matchedBone = tb;
          break;
        }
      }
    }

    if (matchedBone) {
      const newTrack = track.clone();
      (newTrack as THREE.KeyframeTrack & { name: string }).name = matchedBone + suffix;
      tracks.push(newTrack);
    }
  }

  return new THREE.AnimationClip(sourceClip.name, sourceClip.duration, tracks);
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

  const groupRef = useRef<THREE.Group>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const currentActionRef = useRef<THREE.AnimationAction | null>(null);
  const skeletonRef = useRef<THREE.Skeleton | null>(null);
  const [modelObj, setModelObj] = useState<THREE.Group | null>(null);

  useEffect(() => {
    setIsLoading(true);
    const loader = new FBXLoader();
    loader.load(
      modelUrl,
      (fbx) => {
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
            // Fix black materials: if a material has no texture, give it a visible fallback color
            const mats = Array.isArray(child.material) ? child.material : [child.material];
            mats.forEach((m) => {
              const mat = m as THREE.MeshPhongMaterial | THREE.MeshStandardMaterial;
              if ("map" in mat && !mat.map) {
                const c = mat.color;
                if (c && (c.r + c.g + c.b) < 0.15) {
                  mat.color.set(0x888888);
                }
              }
            });
          }
        });

        // Rotate so the character faces the camera (+Z direction)
        fbx.rotation.y = Math.PI / 2;

        const box = new THREE.Box3().setFromObject(fbx);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        fbx.position.sub(center);
        const maxDim = Math.max(size.x, size.y, size.z);
        if (maxDim > 0) {
          const scale = 2 / maxDim;
          fbx.scale.setScalar(scale);
        }
        fbx.position.y = 0;

        const mixer = new THREE.AnimationMixer(fbx);
        mixerRef.current = mixer;
        skeletonRef.current = foundSkeleton;
        setMeshNames(meshNames);
        setModelObj(fbx);
        setIsLoading(false);
      },
      undefined,
      (err) => {
        setLoadError("Failed to load character model");
        setIsLoading(false);
        console.error("Model load error:", err);
      }
    );
  }, [modelUrl, setMeshNames, setIsLoading, setLoadError]);

  useEffect(() => {
    if (!modelObj) return;
    modelObj.traverse((child) => {
      if (child instanceof THREE.Mesh || child instanceof THREE.SkinnedMesh) {
        child.visible = !hiddenMeshes.has(child.name);
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach((m) => {
          (m as THREE.MeshStandardMaterial).wireframe = showWireframe;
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

export function Scene({ modelUrl }: { modelUrl: string }) {
  const [webglFailed, setWebglFailed] = useState(false);

  if (webglFailed) {
    return (
      <div className="flex-1 flex items-center justify-center bg-slate-900 text-slate-400 flex-col gap-3 p-8">
        <div className="text-5xl">🖥️</div>
        <div className="text-lg font-semibold text-slate-300">WebGL not available</div>
        <p className="text-sm text-center max-w-sm">
          Your browser's WebGL context could not be created. This usually means GPU acceleration is disabled or the browser is running in a sandboxed environment.
          Try opening the app in a new tab using the external link button above.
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
        <ambientLight intensity={0.4} />
        <directionalLight
          castShadow
          position={[5, 8, 5]}
          intensity={1.5}
          shadow-mapSize={[2048, 2048]}
        />
        <directionalLight position={[-5, 3, -5]} intensity={0.5} color="#a0b4ff" />
        <pointLight position={[0, 3, 0]} intensity={0.3} color="#ff9060" />

        <CharacterInner modelUrl={modelUrl} />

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
