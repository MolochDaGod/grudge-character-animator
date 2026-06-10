import { useRef, type ReactNode } from "react";
import { GripVertical, Minus, X } from "lucide-react";

// ── Draggable + resizable + scalable HUD window ───────────────────────────────
//
// A self-contained floating panel chrome for the /world editor. It owns NO panel
// logic — callers pass existing panel bodies as children, so nothing is
// duplicated. Drag by the header, resize from the bottom-right grip, and the body
// content is zoomed by `scale` (the editor is scalable). Position / size live in
// the parent (persisted via hudConfig); this component just reports deltas.

export interface EditWindowProps {
  title: string;
  icon?: ReactNode;
  pos: { x: number; y: number };
  size: { w: number; h: number };
  scale: number;
  onMove: (pos: { x: number; y: number }) => void;
  onResize: (size: { w: number; h: number }) => void;
  onClose?: () => void;
  /** Optional controls rendered in the header (right side). */
  headerRight?: ReactNode;
  children: ReactNode;
}

export function EditWindow({
  title,
  icon,
  pos,
  size,
  scale,
  onMove,
  onResize,
  onClose,
  headerRight,
  children,
}: EditWindowProps) {
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const resize = useRef<{ x: number; y: number; ow: number; oh: number } | null>(null);

  const onHeaderDown = (e: React.PointerEvent) => {
    // Ignore drags that start on header buttons (close, etc.).
    if ((e.target as HTMLElement).closest("button[data-no-drag]")) return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, ox: pos.x, oy: pos.y };
  };
  const onHeaderMove = (e: React.PointerEvent) => {
    if (!drag.current) return;
    const maxX = Math.max(0, window.innerWidth - 60);
    const maxY = Math.max(0, window.innerHeight - 40);
    onMove({
      x: Math.min(maxX, Math.max(0, drag.current.ox + (e.clientX - drag.current.x))),
      y: Math.min(maxY, Math.max(0, drag.current.oy + (e.clientY - drag.current.y))),
    });
  };
  const onHeaderUp = (e: React.PointerEvent) => {
    drag.current = null;
    (e.currentTarget as HTMLElement).releasePointerCapture?.(e.pointerId);
  };

  const onResizeDown = (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    resize.current = { x: e.clientX, y: e.clientY, ow: size.w, oh: size.h };
  };
  const onResizeMove = (e: React.PointerEvent) => {
    if (!resize.current) return;
    onResize({
      w: Math.min(640, Math.max(240, resize.current.ow + (e.clientX - resize.current.x))),
      h: Math.min(
        Math.max(260, window.innerHeight - 24),
        Math.max(220, resize.current.oh + (e.clientY - resize.current.y)),
      ),
    });
  };
  const onResizeUp = (e: React.PointerEvent) => {
    resize.current = null;
    (e.currentTarget as HTMLElement).releasePointerCapture?.(e.pointerId);
  };

  return (
    <div
      className="pointer-events-auto absolute z-40 flex flex-col rounded-lg border border-white/15 bg-black/70 shadow-2xl backdrop-blur"
      style={{ left: pos.x, top: pos.y, width: size.w, maxHeight: size.h }}
    >
      {/* Header — drag handle */}
      <div
        onPointerDown={onHeaderDown}
        onPointerMove={onHeaderMove}
        onPointerUp={onHeaderUp}
        onPointerCancel={onHeaderUp}
        style={{ touchAction: "none" }}
        className="flex cursor-grab items-center gap-1.5 rounded-t-lg border-b border-white/10 bg-white/5 px-2 py-1.5 active:cursor-grabbing select-none"
      >
        <GripVertical className="h-3.5 w-3.5 shrink-0 text-white/35" />
        {icon}
        <span className="min-w-0 flex-1 truncate text-[11px] font-bold uppercase tracking-[0.18em] text-amber-200/90">
          {title}
        </span>
        {headerRight}
        {onClose && (
          <button
            type="button"
            data-no-drag
            onClick={onClose}
            title="Close editor"
            className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-white/55 hover:bg-white/15 hover:text-white/90"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Body — scaled (zoomed) content */}
      <div
        className="min-h-0 flex-1 overflow-y-auto p-2"
        style={{ zoom: scale } as React.CSSProperties}
      >
        {children}
      </div>

      {/* Resize grip (bottom-right) */}
      <div
        onPointerDown={onResizeDown}
        onPointerMove={onResizeMove}
        onPointerUp={onResizeUp}
        onPointerCancel={onResizeUp}
        style={{ touchAction: "none" }}
        title="Drag to resize"
        className="absolute bottom-0 right-0 flex h-5 w-5 cursor-nwse-resize items-center justify-center text-white/30 hover:text-white/70"
      >
        <X className="h-2.5 w-2.5 rotate-45" />
      </div>
    </div>
  );
}
