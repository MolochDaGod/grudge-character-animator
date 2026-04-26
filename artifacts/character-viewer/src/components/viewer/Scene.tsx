import { Suspense, useEffect, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls, Grid, Environment } from "@react-three/drei";
import * as THREE from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { TGALoader } from "three/examples/jsm/loaders/TGALoader.js";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { OBJExporter } from "three/examples/jsm/exporters/OBJExporter.js";
import { useFrame } from "@react-three/fiber";
import { useCharacterStore } from "../../hooks/useCharacterStore";
import { AnimationLoader } from "./AnimationLoader";
import type { RaceConfig } from "../../types/races";

// Parse a texture URL that may carry a tint suffix: "path/to.tga#tint-RRGGBB"
function parseTextureUrl(url: string): { baseUrl: string; tintColor: string | null } {
  const idx = url.indexOf("#tint-");
  if (idx === -1) return { baseUrl: url, tintColor: null };
  return { baseUrl: url.slice(0, idx), tintColor: "#" + url.slice(idx + 6) };
}

// Overlay blend of one normalised channel value onto another
function overlayBlend(base: number, tint: number): number {
  return base < 0.5 ? 2 * base * tint : 1 - 2 * (1 - base) * (1 - tint);
}

// Mutate the TGA image data buffer with a 50 % overlay of `hexColor`
function applyOverlayTint(tex: THREE.Texture, hexColor: string): void {
  const img = tex.image as { data: Uint8Array; width: number; height: number } | undefined;
  if (!img?.data) return;
  const r = parseInt(hexColor.slice(1, 3), 16) / 255;
  const g = parseInt(hexColor.slice(3, 5), 16) / 255;
  const b = parseInt(hexColor.slice(5, 7), 16) / 255;
  const data = img.data;
  const alpha = 0.5;
  for (let i = 0; i < data.length; i += 4) {
    const sr = data[i] / 255;
    const sg = data[i + 1] / 255;
    const sb = data[i + 2] / 255;
    data[i]     = Math.round(((1 - alpha) * sr + alpha * overlayBlend(sr, r)) * 255);
    data[i + 1] = Math.round(((1 - alpha) * sg + alpha * overlayBlend(sg, g)) * 255);
    data[i + 2] = Math.round(((1 - alpha) * sb + alpha * overlayBlend(sb, b)) * 255);
  }
  tex.needsUpdate = true;
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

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
    pendingExport,
    clearExport,
  } = useCharacterStore();

  const groupRef = useRef<THREE.Group>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const currentActionRef = useRef<THREE.AnimationAction | null>(null);
  const skeletonRef = useRef<THREE.Skeleton | null>(null);
  const [modelObj, setModelObj] = useState<THREE.Group | null>(null);

  // Load model when race changes; texture is applied separately
  useEffect(() => {
    if (!race?.modelUrl) return;

    setIsLoading(true);
    setModelObj(null);
    mixerRef.current = null;
    skeletonRef.current = null;
    currentActionRef.current = null;

    let cancelled = false;
    const fbxLoader = new FBXLoader();

    fbxLoader.load(
      race.modelUrl,
      (fbx) => {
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
          }
        });

        // Face character toward camera
        fbx.rotation.y = Math.PI / 2;

        // Auto-fit to ~2-unit bounding box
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
      },
      undefined,
      (err) => {
        if (cancelled) return;
        setLoadError(`Failed to load model: ${err instanceof Error ? err.message : String(err)}`);
        setIsLoading(false);
      }
    );

    return () => { cancelled = true; };
  }, [race.modelUrl, setMeshNames, setIsLoading, setLoadError]);

  // Apply (or hot-swap) texture whenever model or textureUrl changes
  useEffect(() => {
    if (!modelObj || !textureUrl) return;

    const { baseUrl, tintColor } = parseTextureUrl(textureUrl);
    const tgaLoader = new TGALoader();
    let cancelled = false;

    tgaLoader.load(
      baseUrl,
      (tex) => {
        if (cancelled) return;
        tex.colorSpace = THREE.SRGBColorSpace;
        // Do NOT override flipY — TGALoader sets flipY=true by default,
        // which correctly cancels FBXLoader's UV-Y flip (v = 1-v).
        // Setting flipY=false breaks atlas lookups (face on wood, etc.).

        // Apply runtime color overlay if this is a synthesised variant
        if (tintColor) applyOverlayTint(tex, tintColor);

        modelObj.traverse((child) => {
          if (child instanceof THREE.SkinnedMesh || child instanceof THREE.Mesh) {
            const mats = Array.isArray(child.material) ? child.material : [child.material];
            mats.forEach((m) => {
              const mat = m as THREE.MeshPhongMaterial;
              mat.map = tex;
              if (mat.color) mat.color.set(0xffffff);
              mat.needsUpdate = true;
            });
          }
        });
      },
      undefined,
      () => { /* texture load failed — keep existing material */ }
    );

    return () => { cancelled = true; };
  }, [modelObj, textureUrl]);

  // Mesh visibility + wireframe
  useEffect(() => {
    if (!modelObj) return;
    modelObj.traverse((child) => {
      if (child instanceof THREE.Mesh || child instanceof THREE.SkinnedMesh) {
        child.visible = !hiddenMeshes.has(child.name);
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach((m) => {
          (m as THREE.MeshPhongMaterial).wireframe = showWireframe;
        });
      }
    });
  }, [modelObj, hiddenMeshes, showWireframe]);

  useEffect(() => {
    if (currentActionRef.current) {
      currentActionRef.current.timeScale = speed;
    }
  }, [speed]);

  // Export handler — triggered by ExportPanel via store
  useEffect(() => {
    if (!pendingExport || !modelObj) return;
    const baseName = `${race.id}-character`;

    if (pendingExport === "glb" || pendingExport === "gltf") {
      const exporter = new GLTFExporter();
      exporter.parse(
        modelObj,
        (result) => {
          if (result instanceof ArrayBuffer) {
            downloadBlob(new Blob([result], { type: "model/gltf-binary" }), `${baseName}.glb`);
          } else {
            const json = JSON.stringify(result, null, 2);
            downloadBlob(new Blob([json], { type: "model/gltf+json" }), `${baseName}.gltf`);
          }
          clearExport();
        },
        (err) => { console.error("GLTF export error", err); clearExport(); },
        { binary: pendingExport === "glb" }
      );
    } else if (pendingExport === "obj") {
      const exporter = new OBJExporter();
      // Export only visible meshes as a static group
      const visGroup = new THREE.Group();
      modelObj.traverse((c) => {
        if ((c instanceof THREE.SkinnedMesh || c instanceof THREE.Mesh) && c.visible) {
          const clone = new THREE.Mesh(
            (c as THREE.SkinnedMesh).geometry.clone(),
            (c as THREE.SkinnedMesh).material
          );
          clone.applyMatrix4(c.matrixWorld);
          visGroup.add(clone);
        }
      });
      const obj = exporter.parse(visGroup);
      downloadBlob(new Blob([obj], { type: "text/plain" }), `${baseName}.obj`);
      clearExport();
    }
  }, [pendingExport, modelObj, race.id, clearExport]);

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
      shadows="soft"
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
