import type { IconCmp } from "@/lib/itemIcons";

export type RadialMenuTheme = "fantasy" | "hydra";

export interface RadialMenuItem {
  id: string;
  label: string;
  iconUrl?: string;
  Icon?: IconCmp;
  disabled?: boolean;
  tooltip?: string;
}

export interface RadialMenuLayoutOptions {
  startAngleDeg?: number;
  spreadDeg?: number;
  radiusPx?: number;
  itemSize?: number;
}

export function clampRadial(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/** Place `count` items on a ring inside a square panel. */
export function layoutRadialItems(
  count: number,
  panelSize: number,
  opts: RadialMenuLayoutOptions = {},
): { x: number; y: number; angleDeg: number }[] {
  const {
    startAngleDeg = -90,
    spreadDeg = 360,
    radiusPx = panelSize * 0.36,
  } = opts;
  const centerX = panelSize / 2;
  const centerY = panelSize / 2;
  const out: { x: number; y: number; angleDeg: number }[] = [];

  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const angleDeg = startAngleDeg + (t - 0.5) * spreadDeg;
    const angleRad = (angleDeg * Math.PI) / 180;
    out.push({
      x: centerX + Math.cos(angleRad) * radiusPx,
      y: centerY + Math.sin(angleRad) * radiusPx,
      angleDeg,
    });
  }
  return out;
}

/** Nearest item index to a pointer inside the panel (or -1). */
export function radialHotIndexFromPoint(
  clientX: number,
  clientY: number,
  panelEl: HTMLElement,
  itemEls: HTMLElement[],
  itemSize = 86,
): number {
  const rect = panelEl.getBoundingClientRect();
  const mx = clientX - rect.left;
  const my = clientY - rect.top;

  let best = -1;
  let bestD = Infinity;
  for (let i = 0; i < itemEls.length; i++) {
    const el = itemEls[i];
    if (!el) continue;
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2 - rect.left;
    const cy = r.top + r.height / 2 - rect.top;
    const d = Math.hypot(cx - mx, cy - my);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }

  const threshold = itemSize * 0.65;
  return bestD <= threshold ? best : -1;
}