import { WebGLRenderer } from "three";
import { WebGPURenderer } from "three/webgpu";

// Renderer factory for the 3D world. The user can pick how it renders so the
// world runs on low-end hardware too (WebGPU is preferred where supported, but
// can be slow or buggy on weak GPUs / drivers):
//   - "auto"   : prefer WebGPU when the browser exposes navigator.gpu, and fall
//                back to a classic WebGLRenderer on any init failure.
//   - "webgpu" : force the WebGPU path; if it isn't available or fails to init,
//                still fall back to WebGL so the scene never goes blank.
//   - "webgl"  : skip WebGPU entirely and use the classic WebGLRenderer — the
//                most compatible path for low-end devices.
// WebGPU still needs a real GPU, so none of these make the scene render in the
// headless (no-GPU) sandbox; this only controls real browsers.

export type RendererBackend = "webgpu" | "webgl";
export type RendererMode = "auto" | "webgpu" | "webgl";

export interface WorldRendererProps {
  // R3F passes its own canvas type (a structurally-distinct OffscreenCanvas);
  // keep this loose and cast to three's expected type at construction.
  canvas: unknown;
  antialias?: boolean;
  alpha?: boolean;
  [key: string]: unknown;
}

function makeWebGL(props: WorldRendererProps): WebGLRenderer {
  return new WebGLRenderer({
    canvas: props.canvas as HTMLCanvasElement,
    antialias: props.antialias ?? true,
    alpha: props.alpha ?? false,
    powerPreference: "high-performance",
  });
}

export async function createWorldRenderer(
  props: WorldRendererProps,
  mode: RendererMode = "auto",
  onBackend?: (backend: RendererBackend) => void,
): Promise<WebGPURenderer | WebGLRenderer> {
  // User explicitly wants the most-compatible path — no WebGPU attempt at all.
  if (mode === "webgl") {
    const renderer = makeWebGL(props);
    console.info("[world] renderer: webgl (forced)");
    onBackend?.("webgl");
    return renderer;
  }

  const hasWebGPU =
    typeof navigator !== "undefined" &&
    "gpu" in navigator &&
    Boolean((navigator as Navigator & { gpu?: unknown }).gpu);

  // "auto" only tries WebGPU when the browser advertises it; "webgpu" forces an
  // attempt regardless (it still falls back to WebGL if construction throws).
  if (mode === "webgpu" || (mode === "auto" && hasWebGPU)) {
    try {
      const renderer = new WebGPURenderer({
        canvas: props.canvas as HTMLCanvasElement,
        antialias: props.antialias ?? true,
        alpha: props.alpha ?? false,
        powerPreference: "high-performance",
      });
      await renderer.init();
      const isWebGPU = Boolean(
        (renderer.backend as { isWebGPUBackend?: boolean } | undefined)?.isWebGPUBackend,
      );
      const backend: RendererBackend = isWebGPU ? "webgpu" : "webgl";
      console.info(`[world] renderer: ${backend} (via WebGPURenderer)`);
      onBackend?.(backend);
      return renderer;
    } catch (err) {
      console.warn("[world] WebGPU init failed — falling back to WebGL.", err);
    }
  }

  const renderer = makeWebGL(props);
  console.info("[world] renderer: webgl (WebGLRenderer)");
  onBackend?.("webgl");
  return renderer;
}
