/**
 * Warlords era scene layers — bit flags for camera / raycast / systems.
 * Matches warlords_era_manifest.json layers.
 */
export const WARLORDS_LAYER = {
  environment: 0,
  colliders: 1,
  characters: 2,
  vfx: 3,
  uiHelpers: 4,
} as const;

export type WarlordsLayerName = keyof typeof WARLORDS_LAYER;

/** Assign object to a single logical layer (Three.js layer mask). */
export function setObjectLayer(
  obj: { layers: { set: (n: number) => void; enable: (n: number) => void } },
  layer: WarlordsLayerName,
  exclusive = true,
): void {
  const bit = WARLORDS_LAYER[layer];
  if (exclusive) obj.layers.set(bit);
  else obj.layers.enable(bit);
}

export function setSubtreeLayer(
  root: {
    traverse: (
      fn: (o: {
        layers: { set: (n: number) => void; enable: (n: number) => void };
      }) => void,
    ) => void;
  },
  layer: WarlordsLayerName,
): void {
  root.traverse((o) => setObjectLayer(o, layer, true));
}

/** Camera sees env + characters + vfx (+ optional helpers). */
export function enableCameraLayers(
  camera: { layers: { enable: (n: number) => void } },
  opts?: { helpers?: boolean },
): void {
  camera.layers.enable(WARLORDS_LAYER.environment);
  camera.layers.enable(WARLORDS_LAYER.characters);
  camera.layers.enable(WARLORDS_LAYER.vfx);
  if (opts?.helpers) camera.layers.enable(WARLORDS_LAYER.uiHelpers);
  // colliders stay invisible (layer 1 only, camera does not enable)
}
