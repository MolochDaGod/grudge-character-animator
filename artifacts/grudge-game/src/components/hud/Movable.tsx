import React, { useRef } from "react";
import { useHudStore, useWidgetCfg, SCALE_MIN, SCALE_MAX, type WidgetId } from "@/state/hudStore";

/* ============================================================================
 * Movable — anchored HUD widget wrapper.
 *
 * Each HUD panel is wrapped in a Movable bound to a WidgetId. It positions the
 * panel against a screen corner/edge (anchor) using fixed insets, then applies
 * the user's persisted offset + scale on top.
 *
 *  - Normal mode: purely visual; children receive pointer events as usual.
 *  - Edit mode: the wrapper captures pointer drags (move) and the wheel (scale),
 *    shows a dashed outline + label, and blocks child interaction so dragging
 *    never accidentally fires a button / navigates.
 * ========================================================================== */

export type Anchor = "tl" | "tc" | "tr" | "bl" | "bc" | "br";

const ORIGIN: Record<Anchor, string> = {
  tl: "top left",
  tc: "top center",
  tr: "top right",
  bl: "bottom left",
  bc: "bottom center",
  br: "bottom right",
};

export type Inset = number | { x?: number; y?: number };

function insetStyle(anchor: Anchor, inset: Inset): React.CSSProperties {
  const x = typeof inset === "number" ? inset : (inset.x ?? 12);
  const y = typeof inset === "number" ? inset : (inset.y ?? 12);
  const v: React.CSSProperties = {};
  if (anchor[0] === "t") v.top = y;
  else v.bottom = y;
  if (anchor[1] === "l") v.left = x;
  else if (anchor[1] === "r") v.right = x;
  else v.left = "50%";
  return v;
}

export function Movable({
  id,
  anchor,
  inset = 12,
  label,
  zIndex = 10,
  children,
}: {
  id: WidgetId;
  anchor: Anchor;
  inset?: Inset;
  label: string;
  zIndex?: number;
  children: React.ReactNode;
}) {
  const cfg = useWidgetCfg(id);
  const editMode = useHudStore((s) => s.editMode);
  const moveWidget = useHudStore((s) => s.moveWidget);
  const setWidgetScale = useHudStore((s) => s.setWidgetScale);
  const drag = useRef<{ sx: number; sy: number; dx: number; dy: number } | null>(null);

  if (cfg.hidden && !editMode) return null;

  const centered = anchor[1] === "c";
  const transform = `translate(${centered ? `calc(-50% + ${cfg.dx}px)` : `${cfg.dx}px`}, ${cfg.dy}px) scale(${cfg.scale})`;

  const onPointerDown = (e: React.PointerEvent) => {
    if (!editMode) return;
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { sx: e.clientX, sy: e.clientY, dx: cfg.dx, dy: cfg.dy };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!editMode || !drag.current) return;
    const d = drag.current;
    moveWidget(id, d.dx + (e.clientX - d.sx), d.dy + (e.clientY - d.sy));
  };
  const onPointerUp = (e: React.PointerEvent) => {
    if (!drag.current) return;
    (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    drag.current = null;
  };
  const onWheel = (e: React.WheelEvent) => {
    if (!editMode) return;
    e.preventDefault();
    e.stopPropagation();
    setWidgetScale(id, cfg.scale + (e.deltaY < 0 ? 0.05 : -0.05));
  };

  return (
    <div
      className="absolute"
      style={{
        ...insetStyle(anchor, inset),
        transform,
        transformOrigin: ORIGIN[anchor],
        zIndex: editMode ? 60 : zIndex,
      }}
    >
      <div style={{ opacity: cfg.hidden ? 0.35 : 1 }}>{children}</div>

      {editMode && (
        <div
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onWheel={onWheel}
          className="absolute inset-0 cursor-move rounded-sm"
          style={{
            outline: "1px dashed rgba(245,196,90,0.7)",
            outlineOffset: 2,
            background: "rgba(245,196,90,0.06)",
            touchAction: "none",
          }}
          title={`${label} — drag to move, scroll to scale`}
        >
          <span
            className="pointer-events-none absolute -top-5 left-0 whitespace-nowrap rounded bg-black/80 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-amber-200"
            style={{ transform: `scale(${1 / cfg.scale})`, transformOrigin: "bottom left" }}
          >
            {label}
            {cfg.scale !== 1 ? ` · ${Math.round(cfg.scale * 100)}%` : ""}
            {cfg.hidden ? " · hidden" : ""}
          </span>
        </div>
      )}
    </div>
  );
}

export { SCALE_MIN, SCALE_MAX };
