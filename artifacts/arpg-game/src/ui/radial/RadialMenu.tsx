import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import {
  CircleDot,
  Crosshair,
  Hammer,
  MessageCircle,
  ShoppingBag,
  Target,
  type LucideIcon,
} from "lucide-react";
import { layoutRadialItems } from "./radialMenuMath";
import {
  closeRadialMenu,
  getRadialMenu,
  moveRadialActive,
  radialPanelStyle,
  selectRadialIndex,
  subscribeRadialMenu,
  updateRadialHotFromPointer,
} from "./radialMenuStore";

const ICON_MAP: Record<string, LucideIcon> = {
  crosshair: Crosshair,
  target: Target,
  "circle-dot": CircleDot,
  "shopping-bag": ShoppingBag,
  hammer: Hammer,
  chat: MessageCircle,
};

const STAGGER_MS = 18;

export function RadialMenu() {
  const state = useSyncExternalStore(
    subscribeRadialMenu,
    getRadialMenu,
    getRadialMenu,
  );
  const panelRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  const panelPos = useMemo(() => {
    if (!state.open) return { left: 0, top: 0 };
    return radialPanelStyle();
  }, [state.open, state.x, state.y, state.layout.panelSize]);

  const positions = useMemo(() => {
    if (!state.open) return [];
    return layoutRadialItems(
      state.items.length,
      state.layout.panelSize,
      state.layout.panelSize,
      state.layout,
    );
  }, [state.open, state.items.length, state.layout]);

  const relayout = useCallback(() => {
    // positions recompute via useMemo on resize
  }, []);

  useLayoutEffect(() => {
    if (!state.open) return;
    relayout();
  }, [state.open, relayout, state.items.length]);

  useEffect(() => {
    if (!state.open) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeRadialMenu(false);
        return;
      }
      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        e.preventDefault();
        moveRadialActive(1);
        return;
      }
      if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        e.preventDefault();
        moveRadialActive(-1);
        return;
      }
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        const idx = state.hotIndex >= 0 ? state.hotIndex : state.activeIndex;
        selectRadialIndex(idx);
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (!state.closeOnOutside) return;
      const panel = panelRef.current;
      if (panel && !panel.contains(e.target as Node)) {
        closeRadialMenu(false);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const panel = panelRef.current;
      if (!panel) return;
      updateRadialHotFromPointer(e.clientX, e.clientY, panel.getBoundingClientRect());
    };

    const onResize = () => relayout();

    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown, { capture: true });
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("resize", onResize);

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown, { capture: true });
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("resize", onResize);
    };
  }, [state.open, state.closeOnOutside, state.hotIndex, state.activeIndex, relayout]);

  if (!state.open) return null;

  const hot = state.hotIndex >= 0 ? state.hotIndex : state.activeIndex;
  const hotItem = state.items[hot];

  const dividerCount = Math.max(4, Math.min(12, state.items.length));

  const menu = (
    <div
      ref={overlayRef}
      className="arpg-radial-overlay arpg-hud-interactive"
      aria-hidden={false}
    >
      <div className="arpg-radial-dim" />
      <div
        ref={panelRef}
        className="arpg-radial-panel arpg-radial-panel-open"
        role="menu"
        aria-label={state.centerTitle}
        style={{
          left: panelPos.left,
          top: panelPos.top,
          width: state.layout.panelSize,
          height: state.layout.panelSize,
        }}
      >
        <div className="arpg-radial-ring" aria-hidden />
        {Array.from({ length: dividerCount }, (_, k) => {
          const angle =
            state.layout.startAngleDeg + (k / dividerCount) * 360;
          return (
            <div
              key={`div-${k}`}
              className="arpg-radial-divider"
              style={{ transform: `translate(-50%, -50%) rotate(${angle}deg)` }}
            />
          );
        })}
        <div className="arpg-radial-center">
          <div className="arpg-radial-center-title">{state.centerTitle}</div>
          <div className="arpg-radial-center-sub">
            {hotItem ? hotItem.label : state.centerSub}
          </div>
        </div>
        {state.items.map((item, i) => {
          const pos = positions[i];
          if (!pos) return null;
          const Icon = item.iconKey ? ICON_MAP[item.iconKey] : null;
          const isHot = i === state.hotIndex || (state.hotIndex < 0 && i === state.activeIndex);
          return (
            <div
              key={item.id}
              className={`arpg-radial-item${isHot ? " arpg-radial-item-hot" : ""}${item.disabled ? " arpg-radial-item-disabled" : ""}`}
              style={{
                left: pos.x,
                top: pos.y,
                transitionDelay: `${STAGGER_MS * i}ms`,
              }}
              role="none"
            >
              <button
                type="button"
                role="menuitem"
                aria-label={item.label}
                disabled={item.disabled}
                onClick={(e) => {
                  e.stopPropagation();
                  selectRadialIndex(i);
                }}
              >
                <span className="arpg-radial-icon">
                  {Icon ? (
                    <Icon size={20} strokeWidth={2.2} />
                  ) : (
                    <span className="arpg-radial-icon-char">{item.iconChar ?? "●"}</span>
                  )}
                </span>
                <span className="arpg-radial-label">{item.label}</span>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );

  if (typeof document === "undefined") return menu;
  return createPortal(menu, document.body);
}