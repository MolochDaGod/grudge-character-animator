/**
 * Shared GLTFLoader with optional MeshoptDecoder — required for production GLBs
 * optimized with gltf-transform meshopt (toon lords, compressed cabin).
 * Meshopt is loaded dynamically so missing package never blocks the whole hub build.
 */
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type MeshoptDecoderLike = { ready?: Promise<void> } & Record<string, any>;

let decoderPromise: Promise<MeshoptDecoderLike | null> | null = null;

async function loadMeshoptDecoder(): Promise<MeshoptDecoderLike | null> {
  if (!decoderPromise) {
    decoderPromise = (async () => {
      try {
        // Variable path + vite-ignore so Rollup does not hard-fail if package missing
        const decoderPath = "mesh" + "optimizer/decoder";
        const mod = await import(/* @vite-ignore */ decoderPath);
        const d = (mod as { MeshoptDecoder?: MeshoptDecoderLike }).MeshoptDecoder
          ?? (mod as { default?: MeshoptDecoderLike }).default
          ?? (mod as MeshoptDecoderLike);
        if (d?.ready) await d.ready;
        return d ?? null;
      } catch (e) {
        console.warn("[gltfLoader] meshoptimizer/decoder unavailable — loading uncompressed only", e);
        return null;
      }
    })();
  }
  return decoderPromise;
}

/** Fresh loader instance with meshopt support when available. */
export async function createGltfLoader(): Promise<GLTFLoader> {
  const decoder = await loadMeshoptDecoder();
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
  void loadMeshoptDecoder().then((decoder) => {
    if (!decoder) return;
    try {
      loader.setMeshoptDecoder(decoder);
    } catch {
      /* */
    }
  });
  return loader;
}
