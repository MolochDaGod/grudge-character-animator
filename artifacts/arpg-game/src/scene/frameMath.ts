/** Cap simulation delta to avoid spiral-of-death after tab backgrounding. */
export function clampDelta(rawDt: number, max = 0.05): number {
  return Math.min(rawDt, max);
}