import { useEffect, useRef } from "react";
import * as THREE from "three";
import { createGltfLoader, resolveAssetUrl } from "@workspace/character-kit";

const COLOSSEUM_URL = "/assets/danger/colosseum.glb";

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

/** Eternal Colosseum environment — baked GLB replaces procedural walls for this preset. */
export function ColosseumMap() {
  const rootRef = useRef<THREE.Group>(null);

  useEffect(() => {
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
      .catch((err) => console.error("[danger] colosseum map load failed", err));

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
  }, []);

  return <group ref={rootRef} />;
}