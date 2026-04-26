import { Suspense, useEffect, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Grid, Environment } from "@react-three/drei";
import {
  EffectComposer,
  SMAA,
  SSAO,
  Bloom,
  Vignette,
} from "@react-three/postprocessing";
import * as THREE from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OBJLoader } from "three/examples/jsm/loaders/OBJLoader.js";
import { useCharacterStore } from "../../hooks/useCharacterStore";
import { AnimationLoader } from "./AnimationLoader";
import {
  DQS_PARS_VERTEX,
  DQS_POSITION_VERTEX,
  DQS_NORMAL_VERTEX,
} from "../../shaders/dqs";

// ── Format detection ───────────────────────────────────────────────────────────
export type ModelFormat = "fbx" | "gltf" | "glb" | "obj";

function detectFormat(url: string): ModelFormat {
  const ext = url.split("?")[0].split(".").pop()?.toLowerCase();
  if (ext === "glb" || ext === "gltf") return "gltf";
  if (ext === "obj") return "obj";
  return "fbx";
}

// ── Model loader ───────────────────────────────────────────────────────────────
// All loaders return a THREE.Group already in metres.
// FBX-specific: Three.js FBXLoader stores UnitScaleFactor in userData but never
// applies it — we do it here once so no downstream code ever touches scale again.
//   USF=1    (cm)   → scale 0.01  m/unit
//   USF=2.54 (inch) → scale 0.0254 m/unit   ← our barbarian FBX
//   USF=100  (m)    → scale 1.0   m/unit
async function loadModel(url: string): Promise<THREE.Group> {
  const format = detectFormat(url);

  if (format === "gltf") {
    const loader = new GLTFLoader();
    return new Promise((res, rej) =>
      loader.load(url, (g) => res(g.scene), undefined, rej)
    );
  }

  if (format === "obj") {
    const loader = new OBJLoader();
    return new Promise((res, rej) => loader.load(url, res, undefined, rej));
  }

  // FBX — apply unit conversion at load time, once, here, never anywhere else.
  const loader = new FBXLoader();
  return new Promise((res, rej) =>
    loader.load(url, (fbx) => {
      const usf: number =
        typeof fbx.userData.unitScaleFactor === "number"
          ? fbx.userData.unitScaleFactor
          : 1; // FBX spec default: 1 = centimetres
      fbx.scale.setScalar(usf / 100); // → metres

      // Original load orientation has the character facing ±X (arm span along Z).
      // Rotate +90° around Y so the character faces +Z (toward the camera).
      fbx.rotation.y = Math.PI / 2;

      res(fbx);
    }, undefined, rej)
  );
}

// ── DQS shader injection ───────────────────────────────────────────────────────
// Patches onBeforeCompile on a MeshStandardMaterial to replace LBS shader
// chunks with Dual Quaternion Skinning. This is the Kavan 2008 algorithm.
function injectDQS(mat: THREE.MeshStandardMaterial): void {
  mat.onBeforeCompile = (shader) => {
    // 1. Replace the pars chunk (adds our DQ helper functions + uniforms)
    shader.vertexShader = shader.vertexShader.replace(
      "#include <skinning_pars_vertex>",
      DQS_PARS_VERTEX
    );
    // 2. Replace the normal transform chunk (DQ-rotate normals/tangents)
    shader.vertexShader = shader.vertexShader.replace(
      "#include <skinnormal_vertex>",
      DQS_NORMAL_VERTEX
    );
    // 3. Replace the position transform chunk (DQ-transform vertices)
    shader.vertexShader = shader.vertexShader.replace(
      "#include <skinning_vertex>",
      DQS_POSITION_VERTEX
    );
  };
  // Needed so Three.js recompiles the shader when switching materials
  mat.needsUpdate = true;
}

// ── PBR material upgrade ───────────────────────────────────────────────────────
// FBX files often use MeshPhongMaterial. We upgrade to MeshStandardMaterial
// for full PBR (energy conservation, metalness/roughness workflow) and inject DQS.
function makePBRMaterial(
  src: THREE.Material,
  wireframe: boolean
): THREE.MeshStandardMaterial {
  let mat: THREE.MeshStandardMaterial;

  if (src instanceof THREE.MeshStandardMaterial) {
    mat = src.clone() as THREE.MeshStandardMaterial;
  } else if (src instanceof THREE.MeshPhongMaterial) {
    // Convert Phong → Standard, preserving albedo + normal maps
    mat = new THREE.MeshStandardMaterial({
      name: src.name,
      map: src.map,
      color: src.color.clone(),
      normalMap: src.normalMap,
      emissive: src.emissive.clone(),
      emissiveMap: src.emissiveMap,
      // For stylized low-poly MMO characters: slight metalness on armor parts
      roughness: 0.65,
      metalness: 0.18,
    });
  } else {
    const base = src as THREE.MeshBasicMaterial;
    mat = new THREE.MeshStandardMaterial({
      name: src.name,
      map: base.map ?? null,
      color: base.color?.clone() ?? new THREE.Color(0x999999),
      roughness: 0.7,
      metalness: 0.1,
    });
  }

  mat.wireframe = wireframe;
  mat.side = THREE.FrontSide;
  // shadowSide=BackSide prevents self-shadowing artifacts on thin meshes
  mat.shadowSide = THREE.BackSide;
  mat.envMapIntensity = 0.8;

  // Inject DQS skinning shader (safe to call on both skinned + non-skinned,
  // the #ifdef USE_SKINNING guard in the GLSL makes it a no-op for static meshes)
  injectDQS(mat);

  return mat;
}

// ── Character scene inner component ───────────────────────────────────────────
function CharacterInner({ modelUrl }: { modelUrl: string }) {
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

  const mixerRef          = useRef<THREE.AnimationMixer | null>(null);
  const currentActionRef  = useRef<THREE.AnimationAction | null>(null);
  const skeletonRef       = useRef<THREE.Skeleton | null>(null);
  const skeletonHelperRef = useRef<THREE.SkeletonHelper | null>(null);
  const [modelObj, setModelObj] = useState<THREE.Group | null>(null);

  // ── Load & set up model ──────────────────────────────────────────────────
  useEffect(() => {
    setIsLoading(true);
    setLoadError(null);
    let cancelled = false;

    loadModel(modelUrl).then((fbx) => {
      if (cancelled) return;

      const meshNames: string[] = [];
      let foundSkeleton: THREE.Skeleton | null = null;

      fbx.traverse((child) => {
        if (child instanceof THREE.SkinnedMesh) {
          child.castShadow     = true;
          child.receiveShadow  = true;
          child.frustumCulled  = false;

          // Upgrade materials to PBR + DQS
          const mats = Array.isArray(child.material)
            ? child.material
            : [child.material];
          const upgraded = mats.map((m) => makePBRMaterial(m, showWireframe));
          child.material = upgraded.length === 1 ? upgraded[0] : upgraded;

          if (child.name) meshNames.push(child.name);
          if (!foundSkeleton && child.skeleton) foundSkeleton = child.skeleton;

        } else if (child instanceof THREE.Mesh) {
          child.castShadow     = true;
          child.receiveShadow  = true;
          child.frustumCulled  = false;

          const mats = Array.isArray(child.material)
            ? child.material
            : [child.material];
          const upgraded = mats.map((m) => makePBRMaterial(m, showWireframe));
          child.material = upgraded.length === 1 ? upgraded[0] : upgraded;

          if (child.name) meshNames.push(child.name);
        }
      });

      // Measure bounding box to log actual height + rotation of root.
      fbx.updateWorldMatrix(true, true);
      const box    = new THREE.Box3().setFromObject(fbx);
      const height = box.max.y - box.min.y;
      const width  = box.max.x - box.min.x;
      const depth  = box.max.z - box.min.z;
      console.log(
        `[Scene] Model loaded — scale=${fbx.scale.x.toFixed(6)} ` +
        `usf=${fbx.userData.unitScaleFactor ?? "undefined"} ` +
        `h=${height.toFixed(3)} w=${width.toFixed(3)} d=${depth.toFixed(3)} units`
      );

      // Centre horizontally and sit the model on y = 0.
      const center = box.getCenter(new THREE.Vector3());
      fbx.position.set(-center.x, -box.min.y, -center.z);

      mixerRef.current   = new THREE.AnimationMixer(fbx);
      skeletonRef.current = foundSkeleton;
      setMeshNames(meshNames);
      setModelObj(fbx);
      setIsLoading(false);
    }).catch((err) => {
      if (cancelled) return;
      setLoadError(`Failed to load model: ${err instanceof Error ? err.message : String(err)}`);
      setIsLoading(false);
    });

    return () => { cancelled = true; };
  }, [modelUrl, setMeshNames, setIsLoading, setLoadError]);

  // ── Mesh visibility + wireframe ──────────────────────────────────────────
  useEffect(() => {
    if (!modelObj) return;
    modelObj.traverse((child) => {
      if (child instanceof THREE.Mesh || child instanceof THREE.SkinnedMesh) {
        child.visible = !hiddenMeshes.has(child.name);
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach((m) => {
          if (m instanceof THREE.MeshStandardMaterial) m.wireframe = showWireframe;
        });
      }
    });
  }, [modelObj, hiddenMeshes, showWireframe]);

  // ── Skeleton helper ──────────────────────────────────────────────────────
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

  // ── Speed ────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (currentActionRef.current) currentActionRef.current.timeScale = speed;
  }, [speed]);

  // ── Animation tick ───────────────────────────────────────────────────────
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

// ── Root Scene component ───────────────────────────────────────────────────────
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
      shadows={{ type: THREE.PCFShadowMap }}
      camera={{ position: [0, 1.2, 3.5], fov: 50 }}
      style={{ background: "linear-gradient(to bottom, #0b1020 0%, #141830 100%)" }}
      gl={{
        antialias: false,        // SMAA postprocess handles AA
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.15,
        outputColorSpace: THREE.SRGBColorSpace,
        failIfMajorPerformanceCaveat: false,
      }}
      onCreated={({ gl }) => {
        if (!gl.getContext()) setWebglError("WebGL context creation failed.");
      }}
    >
      <Suspense fallback={null}>

        {/* ── Lighting ─────────────────────────────────────────────────── */}
        {/* Key: warm sun — main source of shadows */}
        <directionalLight
          castShadow
          position={[4, 9, 4]}
          intensity={2.4}
          color="#ffe8c8"
          shadow-mapSize-width={2048}
          shadow-mapSize-height={2048}
          shadow-camera-near={0.5}
          shadow-camera-far={30}
          shadow-camera-left={-4}
          shadow-camera-right={4}
          shadow-camera-top={6}
          shadow-camera-bottom={-2}
          shadow-bias={-0.0005}
        />
        {/* Fill: cool overcast sky from back-left */}
        <directionalLight
          position={[-5, 5, -6]}
          intensity={0.65}
          color="#9ab8f0"
        />
        {/* Bounce: subtle warm ground bounce */}
        <pointLight
          position={[0, 0.2, 2.5]}
          intensity={0.45}
          color="#ffcc88"
          distance={7}
          decay={2}
        />
        {/* Ambient: fill shadow side so it's never pure black */}
        <ambientLight intensity={0.28} color="#b0c8f8" />

        <CharacterInner modelUrl={modelUrl} />

        {/* ── Ground grid ──────────────────────────────────────────────── */}
        <Grid
          args={[20, 20]}
          position={[0, -0.01, 0]}
          cellSize={0.5}
          cellThickness={0.5}
          cellColor="#1a1a38"
          sectionSize={2}
          sectionThickness={1}
          sectionColor="#333366"
          fadeDistance={14}
          fadeStrength={1}
          infiniteGrid
        />

        {/* ── Controls ─────────────────────────────────────────────────── */}
        <OrbitControls
          target={[0, 1.0, 0]}
          minDistance={1}
          maxDistance={10}
          enablePan
          enableDamping
          dampingFactor={0.06}
        />

        {/* ── HDR Environment — Poly Haven "Approaching Storm" 1K ──────── */}
        {/* Overcast dramatic sky: equal light from all directions,         */}
        {/* ideal for evaluating armor material response without bias.      */}
        <Environment
          files="/envmaps/approaching_storm_1k.hdr"
          environmentIntensity={0.55}
          background={false}
        />

        {/* ── Postprocessing pipeline ───────────────────────────────────── */}
        {/* SMAA: high-quality anti-aliasing (better than MSAA for skinned  */}
        {/*       meshes with transparency and postprocessing passes)        */}
        {/* SSAO: ambient occlusion darkens crevices / joint intersections   */}
        {/*       — makes the model read with far more depth and weight      */}
        {/* Bloom: very subtle — picks up any bright metallic spec highlights*/}
        {/* Vignette: focuses the eye on the character center                */}
        {/* enableNormalPass is required for SSAO to function */}
        <EffectComposer multisampling={0} enableNormalPass>
          <SMAA />
          <SSAO
            samples={30}
            rings={4}
            radius={20}
            bias={0.05}
            intensity={25}
            luminanceInfluence={0.6}
            distanceThreshold={0.4}
            distanceFalloff={0.15}
            rangeThreshold={0.3}
            rangeFalloff={0.1}
          />
          <Bloom
            luminanceThreshold={0.55}
            luminanceSmoothing={0.7}
            intensity={0.22}
            mipmapBlur
          />
          <Vignette eskil={false} offset={0.35} darkness={0.55} />
        </EffectComposer>

      </Suspense>
    </Canvas>
  );
}
