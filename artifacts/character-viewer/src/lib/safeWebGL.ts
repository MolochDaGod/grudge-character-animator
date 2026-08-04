/**
 * Safe WebGLRenderer create/dispose for production hubs.
 *
 * Chrome blocks new contexts with:
 *   "Web page caused context loss and was blocked"
 * after repeated GPU context losses (OOM / too many live contexts / no
 * forceContextLoss on unmount). Always dispose with forceContextLoss and never
 * throw an uncaught error from the constructor.
 */
import * as THREE from "three";

export type SafeWebGLOptions = THREE.WebGLRendererParameters & {
  /** Cap devicePixelRatio (default 1.5 — 2× shadows are a common GPU killer). */
  maxPixelRatio?: number;
  /** Shadow map edge length (default 1024). */
  shadowMapSize?: number;
  enableShadows?: boolean;
};

export type SafeWebGLResult =
  | { ok: true; renderer: THREE.WebGLRenderer }
  | { ok: false; error: Error };

/** Prefer balanced GPU power; fall back if the browser rejects the choice. */
export function createSafeWebGLRenderer(
  opts: SafeWebGLOptions = {},
): SafeWebGLResult {
  const {
    maxPixelRatio = 1.5,
    shadowMapSize = 1024,
    enableShadows = true,
    antialias = true,
    alpha = false,
    powerPreference = "high-performance",
    failIfMajorPerformanceCaveat = false,
    ...rest
  } = opts;

  const attempts: THREE.WebGLRendererParameters[] = [
    {
      antialias,
      alpha,
      powerPreference,
      failIfMajorPerformanceCaveat,
      ...rest,
    },
    // Softer fallback after a prior context-loss block / low-end GPU
    {
      antialias: false,
      alpha,
      powerPreference: "default",
      failIfMajorPerformanceCaveat: false,
      ...rest,
    },
  ];

  let lastErr: Error = new Error("WebGL unavailable");
  for (const params of attempts) {
    try {
      const renderer = new THREE.WebGLRenderer(params);
      renderer.setPixelRatio(
        Math.min(
          typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1,
          maxPixelRatio,
        ),
      );
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      if (enableShadows) {
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      }
      // Tag for diagnostics
      (renderer.domElement as HTMLCanvasElement).dataset.grudgeWebgl = "1";
      // Prevent default so we can recover once; still dispose cleanly on unmount.
      renderer.domElement.addEventListener(
        "webglcontextlost",
        (e) => {
          e.preventDefault();
          console.warn("[safeWebGL] context lost — will rebuild on remount");
        },
        false,
      );
      // Keep shadow map size modest when a light is attached later
      (renderer as THREE.WebGLRenderer & { __shadowMapSize?: number }).__shadowMapSize =
        shadowMapSize;
      return { ok: true, renderer };
    } catch (e) {
      lastErr = e instanceof Error ? e : new Error(String(e));
      console.warn("[safeWebGL] create failed, trying fallback…", lastErr.message);
    }
  }
  return { ok: false, error: lastErr };
}

/** Tear down a renderer and free the GPU context so Chrome will not block the origin. */
export function disposeSafeWebGL(renderer: THREE.WebGLRenderer | null | undefined): void {
  if (!renderer) return;
  try {
    renderer.setAnimationLoop(null);
  } catch {
    /* ignore */
  }
  try {
    const ext = renderer.getContext()?.getExtension?.("WEBGL_lose_context");
    ext?.loseContext?.();
  } catch {
    /* ignore */
  }
  try {
    renderer.forceContextLoss();
  } catch {
    /* ignore */
  }
  try {
    renderer.dispose();
  } catch {
    /* ignore */
  }
  try {
    const el = renderer.domElement;
    if (el?.parentNode) el.parentNode.removeChild(el);
  } catch {
    /* ignore */
  }
}

/** Apply a safe shadow map size to a DirectionalLight. */
export function applySafeShadowMap(
  light: THREE.DirectionalLight,
  size = 1024,
): void {
  light.castShadow = true;
  light.shadow.mapSize.set(size, size);
}
