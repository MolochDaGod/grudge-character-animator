import { WebGLRenderer } from "three";
import { WebGPURenderer } from "three/webgpu";

// Renderer factory for the 3D world. Prefers a WebGPU renderer and falls back
// to WebGL automatically:
//   1. If the browser exposes `navigator.gpu`, try WebGPURenderer. Its backend
//      auto-selects WebGPU and degrades to WebGL2 internally; on top of that we
//      catch a hard init failure and drop to a classic WebGLRenderer so the
//      world always renders.
//   2. If there's no `navigator.gpu` at all, go straight to WebGLRenderer (the
//      exact renderer the world used before) — zero behavioural change for
//      browsers without WebGPU.
// WebGPU still needs a real GPU, so this does NOT make the scene render in the
// headless (no-GPU) sandbox; it only upgrades real browsers that support it.

export type RendererBackend = "webgpu" | "webgl";

export interface WorldRendererProps {
  // R3F passes its own canvas type (a structurally-distinct OffscreenCanvas);
  // keep this loose and cast to three's expected type at construction.
  canvas: unknown;
  antialias?: boolean;
  alpha?: boolean;
  [key: string]: unknown;
}

export async function createWorldRenderer(
  props: WorldRendererProps,
  onBackend?: (backend: RendererBackend) => void,
): Promise<WebGPURenderer | WebGLRenderer> {
  const hasWebGPU =
    typeof navigator !== "undefined" &&
    "gpu" in navigator &&
    Boolean((navigator as Navigator & { gpu?: unknown }).gpu);

  if (hasWebGPU) {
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

  const renderer = new WebGLRenderer({
    canvas: props.canvas as HTMLCanvasElement,
    antialias: props.antialias ?? true,
    alpha: props.alpha ?? false,
    powerPreference: "high-performance",
  });
  console.info("[world] renderer: webgl (WebGLRenderer)");
  onBackend?.("webgl");
  return renderer;
}
