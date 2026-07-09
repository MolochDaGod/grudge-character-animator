import type { RadialMenuLayout } from "./radialMenuTypes";

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/** Item centers in panel-local coordinates (origin = panel top-left). */
export function layoutRadialItems(
  count: number,
  panelW: number,
  panelH: number,
  layout: RadialMenuLayout,
): { x: number; y: number; angleDeg: number }[] {
  if (count <= 0) return [];
  const radius = layout.radiusPx ?? Math.min(panelW, panelH) * 0.36;
  const centerX = panelW / 2;
  const centerY = panelH / 2;
  const { startAngleDeg, spreadDeg } = layout;
  const out: { x: number; y: number; angleDeg: number }[] = [];

  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const angleDeg = startAngleDeg + (t - 0.5) * spreadDeg;
    const angleRad = (angleDeg * Math.PI) / 180;
    out.push({
      x: centerX + Math.cos(angleRad) * radius,
      y: centerY + Math.sin(angleRad) * radius,
      angleDeg,
    });
  }
  return out;
}

/** Nearest item index to a pointer inside the panel (viewport coords). */
export function hotIndexFromPointer(
  clientX: number,
  clientY: number,
  panelRect: DOMRect,
  itemPositions: { x: number; y: number }[],
  itemSize: number,
): number {
  const mx = clientX - panelRect.left;
  const my = clientY - panelRect.top;
  let best = -1;
  let bestD = Infinity;
  for (let i = 0; i < itemPositions.length; i++) {
    const p = itemPositions[i]!;
    const d = Math.hypot(p.x - mx, p.y - my);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  const threshold = itemSize * 0.65;
  return bestD <= threshold ? best : -1;
}

/** Panel top-left that keeps the disc inside the viewport. */
export function panelPositionForAnchor(
  anchorX: number,
  anchorY: number,
  panelW: number,
  panelH: number,
): { left: number; top: number } {
  let left = anchorX - panelW / 2;
  let top = anchorY - panelH / 2;
  if (typeof window !== "undefined") {
    left = clamp(left, 8, window.innerWidth - panelW - 8);
    top = clamp(top, 8, window.innerHeight - panelH - 8);
  }
  return { left, top };
}