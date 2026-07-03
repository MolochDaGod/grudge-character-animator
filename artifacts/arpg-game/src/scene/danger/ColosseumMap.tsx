import { useEffect, useRef, useState } from "react";
import { Grid } from "@react-three/drei";
import * as THREE from "three";
import { createGltfLoader, resolveAssetUrl } from "@workspace/character-kit";
import { ROOM_PRESETS } from "./roomPresets";

/** CDN-first; local LFS pointer must not shadow this path on Vercel. */
const COLOSSEUM_URL = "/assets/danger/colosseum.glb";
const preset = ROOM_PRESETS.colosseum;

/** Tune PBR materials so Meshy stone/sand reads richer under lab lighting. */
function enhanceMapMaterials(root: THREE.Object3D): void {
  const maxAniso =
    typeof THREE.Texture.DEFAULT_ANISOTROPY === "number"
      ? THREE.Texture.DEFAULT_ANISOTROPY
      : 8;
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const raw of mats) {
      if (!raw || !(raw instanceof THREE.MeshStandardMaterial)) continue;
      const mat = raw;
      mat.envMapIntensity = 0.35;
      if (typeof mat.roughness === "number") {
        mat.roughness = THREE.MathUtils.clamp(mat.roughness * 0.92, 0.35, 1);
      }
      if (typeof mat.metalness === "number") {
        mat.metalness = THREE.MathUtils.clamp(mat.metalness * 0.85, 0, 0.45);
      }
      for (const key of [
        "map",
        "normalMap",
        "roughnessMap",
        "metalnessMap",
        "aoMap",
        "emissiveMap",
      ] as const) {
        const tex = mat[key];
        if (!tex) continue;
        tex.anisotropy = maxAniso;
        if (key === "map" || key === "emissiveMap") tex.colorSpace = THREE.SRGBColorSpace;
      }
      mat.needsUpdate = true;
    }
  });
}

/** Procedural stone arena when the baked GLB is missing (LFS not pulled / CDN not seeded). */
function ColosseumProceduralFallback() {
  const HALF = 18;
  const HEIGHT = 14;
  const columnR = 0.55;
  const columnH = 10;
  const ring = 12;
  const cols = 16;

  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} receiveShadow position={[0, 0, 0]}>
        <circleGeometry args={[HALF, 64]} />
        <meshStandardMaterial
          color={preset.floorColor}
          roughness={preset.floorRoughness}
          metalness={preset.floorMetalness}
        />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.04, 0]}>
        <ringGeometry args={[ring - 1.2, ring + 1.2, 64]} />
        <meshStandardMaterial color={0x8a7a5a} roughness={0.95} />
      </mesh>
      {Array.from({ length: cols }, (_, i) => {
        const a = (i / cols) * Math.PI * 2;
        const x = Math.cos(a) * ring;
        const z = Math.sin(a) * ring;
        return (
          <mesh key={i} position={[x, columnH / 2, z]} castShadow receiveShadow>
            <cylinderGeometry args={[columnR, columnR * 1.08, columnH, 10]} />
            <meshStandardMaterial
              color={preset.pillarColor}
              emissive={preset.pillarGlowColor}
              emissiveIntensity={0.22}
              roughness={0.88}
            />
          </mesh>
        );
      })}
      <mesh position={[0, HEIGHT, 0]} rotation-x={Math.PI / 2} receiveShadow>
        <circleGeometry args={[HALF, 48]} />
        <meshStandardMaterial color={preset.ceilColor} side={THREE.DoubleSide} />
      </mesh>
      <Grid
        args={[HALF * 2, HALF * 2]}
        cellSize={2}
        cellColor="#5a4a38"
        sectionSize={8}
        sectionColor="#7a6a50"
        fadeDistance={48}
        fadeStrength={1}
        position={[0, 0.02, 0]}
      />
    </group>
  );
}

/** Eternal Colosseum environment — baked GLB with procedural fallback. */
export function ColosseumMap() {
  const rootRef = useRef<THREE.Group>(null);
  const [useFallback, setUseFallback] = useState(false);

  useEffect(() => {
    if (useFallback) return;
    const root = rootRef.current;
    if (!root) return;
    let cancelled = false;
    let loaded: THREE.Object3D | null = null;

    createGltfLoader()
      .loadAsync(resolveAssetUrl(COLOSSEUM_URL))
      .then((gltf) => {
        if (cancelled) return;
        loaded = gltf.scene;
        enhanceMapMaterials(loaded);
        root.add(loaded);
      })
      .catch((err) => {
        console.warn("[danger] colosseum GLB unavailable — procedural fallback", err);
        if (!cancelled) setUseFallback(true);
      });

    return () => {
      cancelled = true;
      if (loaded) {
        root.remove(loaded);
        loaded.traverse((o) => {
          const m = o as THREE.Mesh;
          if (!m.isMesh) return;
          m.geometry?.dispose();
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          for (const mat of mats) mat?.dispose();
        });
      }
    };
  }, [useFallback]);

  if (useFallback) return <ColosseumProceduralFallback />;

  return <group ref={rootRef} />;
}