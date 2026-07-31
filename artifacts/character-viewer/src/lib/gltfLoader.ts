/**
 * Shared GLTFLoader with MeshoptDecoder — required for production GLBs
 * optimized with gltf-transform meshopt (toon lords, compressed cabin).
 */
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
// meshoptimizer package exports decoder as a separate path
import { MeshoptDecoder } from "meshoptimizer/decoder";

let ready: Promise<void> | null = null;

async function ensureMeshopt(): Promise<typeof MeshoptDecoder | null> {
  if (!ready) {
    ready = (async () => {
      try {
        const d = MeshoptDecoder as { ready?: Promise<void> };
        if (d.ready) await d.ready;
      } catch (e) {
        console.warn("[gltfLoader] MeshoptDecoder init failed", e);
      }
    })();
  }
  await ready;
  return MeshoptDecoder;
}

/** Fresh loader instance with meshopt support. */
export async function createGltfLoader(): Promise<GLTFLoader> {
  const decoder = await ensureMeshopt();
  const loader = new GLTFLoader();
  if (decoder) {
    try {
      loader.setMeshoptDecoder(decoder);
    } catch (e) {
      console.warn("[gltfLoader] setMeshoptDecoder failed", e);
    }
  }
  return loader;
}

/** Sync loader — kicks off meshopt ready in background. */
export function createGltfLoaderSync(): GLTFLoader {
  const loader = new GLTFLoader();
  void ensureMeshopt().then((decoder) => {
    if (!decoder) return;
    try {
      loader.setMeshoptDecoder(decoder);
    } catch {
      /* */
    }
  });
  // Also set immediately if already ready
  try {
    loader.setMeshoptDecoder(MeshoptDecoder);
  } catch {
    /* */
  }
  return loader;
}
