import { setRadialMenuActive } from "../../controller/combatCursor";
import {
  DEFAULT_RADIAL_LAYOUT,
  type RadialMenuItem,
  type RadialMenuOpenOptions,
  type RadialMenuState,
  type RadialSelectHandler,
} from "./radialMenuTypes";
import { hotIndexFromPointer, layoutRadialItems, panelPositionForAnchor } from "./radialMenuMath";

const listeners = new Set<() => void>();
const contextSelectListeners = new Map<string, Set<RadialSelectHandler>>();

let pendingOnSelect: RadialSelectHandler | null = null;

export const radialMenu: RadialMenuState = {
  open: false,
  contextId: null,
  items: [],
  x: 0,
  y: 0,
  centerTitle: "Actions",
  centerSub: "Release to select",
  hotIndex: -1,
  activeIndex: 0,
  closeOnOutside: true,
  layout: { ...DEFAULT_RADIAL_LAYOUT },
};

function emit(): void {
  for (const l of listeners) l();
}

export function subscribeRadialMenu(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getRadialMenu(): RadialMenuState {
  return radialMenu;
}

export function isRadialMenuOpen(): boolean {
  return radialMenu.open;
}

export function onRadialContextSelect(
  contextId: string,
  fn: RadialSelectHandler,
): () => void {
  let set = contextSelectListeners.get(contextId);
  if (!set) {
    set = new Set();
    contextSelectListeners.set(contextId, set);
  }
  set.add(fn);
  return () => set!.delete(fn);
}

export function openRadialMenu(opts: RadialMenuOpenOptions): void {
  if (radialMenu.open) closeRadialMenu(false);

  const layout = { ...DEFAULT_RADIAL_LAYOUT, ...opts.layout };
  const x = opts.x ?? (typeof window !== "undefined" ? window.innerWidth / 2 : 0);
  const y = opts.y ?? (typeof window !== "undefined" ? window.innerHeight / 2 : 0);

  radialMenu.open = true;
  radialMenu.contextId = opts.contextId;
  radialMenu.items = opts.items.slice(0, 12);
  radialMenu.x = x;
  radialMenu.y = y;
  radialMenu.centerTitle = opts.centerTitle ?? "Actions";
  radialMenu.centerSub = opts.centerSub ?? "Release to select";
  radialMenu.hotIndex = -1;
  radialMenu.activeIndex = 0;
  radialMenu.closeOnOutside = opts.closeOnOutside ?? true;
  radialMenu.layout = layout;
  pendingOnSelect = opts.onSelect ?? null;

  setRadialMenuActive(true);
  emit();
}

export function closeRadialMenu(select = false): void {
  if (!radialMenu.open) return;

  const idx =
    radialMenu.hotIndex >= 0 ? radialMenu.hotIndex : radialMenu.activeIndex;
  const item = radialMenu.items[idx];
  const contextId = radialMenu.contextId;

  radialMenu.open = false;
  radialMenu.hotIndex = -1;
  radialMenu.contextId = null;
  radialMenu.items = [];
  setRadialMenuActive(false);
  emit();

  if (select && item && idx >= 0) {
    pendingOnSelect?.(idx, item);
    if (contextId) {
      const set = contextSelectListeners.get(contextId);
      if (set) {
        for (const fn of set) fn(idx, item);
      }
    }
  }
  pendingOnSelect = null;
}

export function setRadialHotIndex(index: number): void {
  const next = index;
  if (radialMenu.hotIndex === next) return;
  radialMenu.hotIndex = next;
  if (next >= 0) radialMenu.activeIndex = next;
  emit();
}

export function moveRadialActive(delta: number): void {
  const n = radialMenu.items.length;
  if (n === 0) return;
  radialMenu.activeIndex = (radialMenu.activeIndex + delta + n) % n;
  radialMenu.hotIndex = radialMenu.activeIndex;
  emit();
}

export function selectRadialIndex(index: number): void {
  if (!radialMenu.items[index]) return;
  radialMenu.hotIndex = index;
  radialMenu.activeIndex = index;
  emit();
  closeRadialMenu(true);
}

/** Update hover highlight from a viewport pointer (used by input + overlay). */
export function updateRadialHotFromPointer(
  clientX: number,
  clientY: number,
  panelRect: DOMRect,
): void {
  if (!radialMenu.open) return;
  const positions = layoutRadialItems(
    radialMenu.items.length,
    panelRect.width,
    panelRect.height,
    radialMenu.layout,
  );
  const hot = hotIndexFromPointer(
    clientX,
    clientY,
    panelRect,
    positions,
    radialMenu.layout.itemSize,
  );
  setRadialHotIndex(hot);
}

export function radialPanelStyle(): { left: number; top: number } {
  const { layout, x, y } = radialMenu;
  return panelPositionForAnchor(x, y, layout.panelSize, layout.panelSize);
}