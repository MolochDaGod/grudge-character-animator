import { useGLTF } from "@react-three/drei";
import { VFX_URLS } from "./vfxCatalog";

/** Warm GLB caches for dragon / meteor summons (no render output). */
export function VfxPreload() {
  useGLTF(VFX_URLS.dragon);
  useGLTF(VFX_URLS.meteor);
  return null;
}