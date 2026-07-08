import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import {
  clampRadial,
  layoutRadialItems,
  radialHotIndexFromPoint,
} from "@/lib/radialMenu";
import { useRadialMenuStore } from "@/state/radialMenuStore";
import "@/styles/radialMenu.css";

const PANEL_SIZE = 420;
const PANEL_SIZE_MOBILE = 360;
const ITEM_SIZE = 86;
const STAGGER_MS = 18;

function panelSizeForViewport(): number {
  if (typeof window === "undefined") return PANEL_SIZE;
  return window.innerWidth <= 520 ? PANEL_SIZE_MOBILE : PANEL_SIZE;
}

export function RadialMenuOverlay() {
  const isOpen = useRadialMenuStore((s) => s.isOpen);
  const holding = useRadialMenuStore((s) => s.holding);
  const x = useRadialMenuStore((s) => s.x);
  const y = useRadialMenuStore((s) => s.y);
  const items = useRadialMenuStore((s) => s.items);
  const hotIndex = useRadialMenuStore((s) => s.hotIndex);
  const activeIndex = useRadialMenuStore((s) => s.activeIndex);
  const centerTitle = useRadialMenuStore((s) => s.centerTitle);
  const centerSub = useRadialMenuStore((s) => s.centerSub);
  const theme = useRadialMenuStore((s) => s.theme);
  const spreadDeg = useRadialMenuStore((s) => s.spreadDeg);
  const closeOnOutside = useRadialMenuStore((s) => s.closeOnOutside);

  const setHot = useRadialMenuStore((s) => s.setHot);
  const moveActive = useRadialMenuStore((s) => s.moveActive);
  const close = useRadialMenuStore((s) => s.close);
  const endHold = useRadialMenuStore((s) => s.endHold);

  const panelRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLDivElement | null)[]>([]);

  const positionPanel = useCallback(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const panelW = panelSizeForViewport();
    const panelH = panelW;
    let left = x - panelW / 2;
    let top = y - panelH / 2;
    if (typeof window !== "undefined") {
      left = clampRadial(left, 8, window.innerWidth - panelW - 8);
      top = clampRadial(top, 8, window.innerHeight - panelH - 8);
    }
    panel.style.left = `${left}px`;
    panel.style.top = `${top}px`;
    panel.style.width = `${panelW}px`;
    panel.style.height = `${panelH}px`;
  }, [x, y]);

  const updateHotFromPointer = useCallback(
    (clientX: number, clientY: number) => {
      const panel = panelRef.current;
      if (!panel) return;
      const idx = radialHotIndexFromPoint(
        clientX,
        clientY,
        panel,
        itemRefs.current.filter(Boolean) as HTMLElement[],
        ITEM_SIZE,
      );
      setHot(idx);
    },
    [setHot],
  );

  useLayoutEffect(() => {
    if (!isOpen) return;
    positionPanel();
  }, [isOpen, x, y, positionPanel]);

  useEffect(() => {
    if (!isOpen) return;
    const onResize = () => positionPanel();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [isOpen, positionPanel]);

  useEffect(() => {
    if (!isOpen || !holding) return;

    const onMove = (e: PointerEvent) => updateHotFromPointer(e.clientX, e.clientY);
    const onUp = () => endHold(true);
    const onBlur = () => endHold(false);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        endHold(false);
        return;
      }
      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        e.preventDefault();
        moveActive(1);
        return;
      }
      if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        e.preventDefault();
        moveActive(-1);
        return;
      }
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        endHold(true);
      }
    };

    document.addEventListener("pointermove", onMove);
    document.addEventListener("pointerup", onUp);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("blur", onBlur);

    return () => {
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerup", onUp);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("blur", onBlur);
    };
  }, [isOpen, holding, endHold, moveActive, updateHotFromPointer]);

  useEffect(() => {
    if (!isOpen || !closeOnOutside) return;
    const onDown = (e: PointerEvent) => {
      const panel = panelRef.current;
      if (!panel?.contains(e.target as Node)) endHold(false);
    };
    document.addEventListener("pointerdown", onDown, { capture: true });
    return () => document.removeEventListener("pointerdown", onDown, { capture: true });
  }, [isOpen, closeOnOutside, endHold]);

  if (!isOpen) return null;

  const panelSize = panelSizeForViewport();
  const positions = layoutRadialItems(items.length, panelSize, {
    spreadDeg,
    startAngleDeg: -90,
  });
  const dividerCount = Math.max(4, Math.min(12, items.length));
  const highlight = hotIndex >= 0 ? hotIndex : activeIndex;
  const hotLabel = items[highlight]?.label;

  return createPortal(
    <div
      className={`rm-overlay ${holding ? "rm-overlay--interactive" : ""}`}
      aria-hidden={!isOpen}
    >
      <div
        ref={panelRef}
        className={`rm-panel rm-panel--${theme} rm-open`}
        role="menu"
        aria-label={centerTitle}
      >
        <div className="rm-ring" aria-hidden="true" />
        <div className="rm-center">
          <div>
            <div className="rm-center-primary">{hotLabel ?? centerTitle}</div>
            <div className="rm-center-sub">{centerSub}</div>
          </div>
        </div>

        {Array.from({ length: dividerCount }, (_, k) => {
          const angle = -90 + (k / dividerCount) * 360;
          return (
            <div
              key={`div-${k}`}
              className="rm-divider"
              style={{ transform: `translate(-50%, -50%) rotate(${angle}deg)` }}
            />
          );
        })}

        {items.map((item, i) => {
          const pos = positions[i];
          const Icon = item.Icon;
          const isHot = i === highlight;
          const locked = !!item.disabled;
          return (
            <div
              key={item.id}
              ref={(el) => {
                itemRefs.current[i] = el;
              }}
              className={`rm-item ${isHot ? "rm-hot" : ""} ${locked ? "rm-item--locked" : ""}`}
              role="menuitem"
              aria-label={item.tooltip ?? item.label}
              aria-disabled={locked || undefined}
              aria-current={isHot ? "true" : undefined}
              style={{
                left: `${pos?.x ?? 0}px`,
                top: `${pos?.y ?? 0}px`,
                transitionDelay: `${STAGGER_MS * i}ms`,
              }}
            >
              <div className="rm-icon">
                {item.iconUrl ? (
                  <img src={item.iconUrl} alt="" draggable={false} />
                ) : Icon ? (
                  <Icon className="h-5 w-5 text-amber-200" size={20} />
                ) : (
                  <span className="text-xs text-white/50">•</span>
                )}
              </div>
              <div className="rm-label">{item.label}</div>
            </div>
          );
        })}
      </div>
    </div>,
    document.body,
  );
}