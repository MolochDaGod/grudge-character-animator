import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import {
  InstancedForest,
  createBarkTexture,
  createLeafTexture,
  DEFAULT_CONFIG,
} from "./forest/RedReddingtonForest.js";

// ── Procedural instanced forest (R3F port) ───────────────────────────────────
//
// MIT-licensed L-system forest by red-reddington (CodePen JoXxmzY).
// https://discourse.threejs.org/t/procedural-instanced-forest-high-performance-real-trees/88610
//
// 2 draw calls (bark cylinders + leaf quads), vertex-shader LOD, leaf sway,
// optional per-tree CPU frustum culling (CUSTOM_TREE_CULLING).
// Purely visual — no Rapier colliders (same seam as GrassField).
// Requires classic WebGLRenderer (raw ShaderMaterial); skipped on WebGPU mode.

// Match GrassField / Atmosphere sun direction for consistent lighting.
const SUN_DIR = new THREE.Vector3(8, 14, 6).normalize();
const SUN_COLOR = new THREE.Color(0.85, 0.86, 0.72);
const AMBIENT_COLOR = new THREE.Color(0.22, 0.2, 0.28);

/** Tuned for the ~60 m playable disc (grass radius 60, fog far 60). */
const WORLD_FOREST_CONFIG = {
  ...DEFAULT_CONFIG,
  TREE_COUNT: 320,
  FOREST_RADIUS: 54,
  CLEAR_RADIUS: 14,
  CUSTOM_TREE_CULLING: true,
  LOD_FADE_START: 30,
  LOD_MAX_DISTANCE: 50,
  LOD_SWAY_DISTANCE: 22,
  LOD_SWAY_FADE_START: 10,
};

export function ProceduralForest() {
  const gl = useThree((s) => s.gl) as unknown as { isWebGLRenderer?: boolean };
  const camera = useThree((s) => s.camera);
  const canRawGlsl = Boolean(gl?.isWebGLRenderer);

  const forestRef = useRef<InstancedForest | null>(null);
  const elapsedRef = useRef(0);
  const [root, setRoot] = useState<THREE.Group | null>(null);

  const leafTex = useMemo(() => createLeafTexture(), []);
  const barkTex = useMemo(() => createBarkTexture(), []);

  useEffect(() => {
    if (!canRawGlsl) return;

    const forest = new InstancedForest({
      config: WORLD_FOREST_CONFIG,
      treeCount: WORLD_FOREST_CONFIG.TREE_COUNT,
      forestRadius: WORLD_FOREST_CONFIG.FOREST_RADIUS,
      forestCenter: new THREE.Vector3(0, 0, 0),
      seed: 1337,
    });
    const { group } = forest.generate(leafTex, barkTex);

    // Re-tint shader uniforms to match the moody /world scene (built with demo defaults).
    const { barkMat, leafMat } = forest;
    if (barkMat?.uniforms) {
      barkMat.uniforms.sunDirection.value.copy(SUN_DIR);
      barkMat.uniforms.sunColor.value.copy(SUN_COLOR);
      barkMat.uniforms.ambientLight.value.copy(AMBIENT_COLOR);
    }
    if (leafMat?.uniforms) {
      leafMat.uniforms.sunDirection.value.copy(SUN_DIR);
      leafMat.uniforms.sunColor.value.copy(SUN_COLOR);
      leafMat.uniforms.ambientLight.value.copy(AMBIENT_COLOR);
    }

    forestRef.current = forest;
    setRoot(group);

    return () => {
      forest.dispose();
      forestRef.current = null;
      setRoot(null);
    };
  }, [canRawGlsl, leafTex, barkTex]);

  useFrame((_, delta) => {
    const forest = forestRef.current;
    if (!forest) return;
    elapsedRef.current += delta;
    forest.update(elapsedRef.current, camera);
  });

  if (!root) return null;
  return <primitive object={root} />;
}