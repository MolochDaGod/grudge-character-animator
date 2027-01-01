/**
 * Shared GLTFLoader with the meshopt decoder, which the compressed GLBs need (the three pirates, the cabin).
 * The decoder is the one that comes with three.js, so the build always packs it.
 */
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

type MeshoptDecoderLike = Parameters<GLTFLoader["setMeshoptDecoder"]>[0];

let decoderPromise: Promise<MeshoptDecoderLike | null> | null = null;

function loadMeshoptDecoder(): Promise<MeshoptDecoderLike | null> {
  decoderPromise ??= import("three/examples/jsm/libs/meshopt_decoder.module.js")
    .then(async ({ MeshoptDecoder }) => {
      await MeshoptDecoder.ready;
      return MeshoptDecoder as MeshoptDecoderLike;
    })
    .catch((e) => {
      console.warn("[gltfLoader] the meshopt decoder didn't load, compressed models won't show", e);
      return null;
    });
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
