import type * as THREE from "three";

export interface ForestConfig {
  TREE_COUNT: number;
  FOREST_RADIUS: number;
  CLEAR_RADIUS: number;
  CUSTOM_TREE_CULLING: boolean;
  LOD_FADE_START: number;
  LOD_MAX_DISTANCE: number;
  LOD_SWAY_DISTANCE: number;
  LOD_SWAY_FADE_START: number;
  [key: string]: number | number[] | boolean;
}

export const DEFAULT_CONFIG: ForestConfig;

export function createLeafTexture(): THREE.CanvasTexture;
export function createBarkTexture(): THREE.CanvasTexture;

export class InstancedForest {
  constructor(options?: {
    config?: Partial<ForestConfig>;
    treeCount?: number;
    forestRadius?: number;
    forestCenter?: THREE.Vector3;
    groundHeightFn?: ((x: number, z: number) => number) | null;
    groundFilterFn?: ((x: number, y: number, z: number) => boolean) | null;
    treePositions?: Array<{ x: number; z: number }> | null;
    seed?: number;
  });
  generate(
    leafTexture: THREE.Texture,
    barkTexture: THREE.Texture,
  ): { group: THREE.Group; stats: { trees: number; branches: number; leaves: number } };
  barkMat?: THREE.ShaderMaterial;
  leafMat?: THREE.ShaderMaterial;
  visibleTreeCount: number;
  update(elapsedSeconds: number, camera?: THREE.Camera): void;
  updateVisibility(camera: THREE.Camera): number;
  dispose(): void;
}