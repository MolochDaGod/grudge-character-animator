// ── Pure input math (graphics-free, headlessly testable) ──────────────────────
//
// Double-tap detection for the /world directional dodges. Kept free of DOM and
// React so the /world headless harness can assert the timing logic without a
// browser. The keyboard hook owns the wall-clock timestamps; this module just
// decides whether a tap completes a same-direction double-tap inside a window.

/** Directional tap, mapped 1:1 to the dodge directions. */
export type TapDir = "f" | "b" | "l" | "r";

export interface DoubleTapState {
  lastDir: TapDir | null;
  lastTime: number;
}

export function createDoubleTapState(): DoubleTapState {
  return { lastDir: null, lastTime: -Infinity };
}

/**
 * Register a directional tap and report whether it completes a double-tap of the
 * SAME direction within `windowMs`. On a successful double-tap the state RESETS,
 * so a third quick tap starts a fresh single (a triple-tap can't re-fire on the
 * 3rd press). A different direction, or a tap outside the window, also resets to
 * a fresh single in that new direction.
 */
export function registerTap(
  state: DoubleTapState,
  dir: TapDir,
  now: number,
  windowMs: number,
): boolean {
  const isDouble = state.lastDir === dir && now - state.lastTime <= windowMs;
  if (isDouble) {
    state.lastDir = null;
    state.lastTime = -Infinity;
    return true;
  }
  state.lastDir = dir;
  state.lastTime = now;
  return false;
}
