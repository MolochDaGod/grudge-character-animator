import { create } from "zustand";
import type { RadialMenuItem, RadialMenuTheme } from "@/lib/radialMenu";

export interface OpenRadialMenuOpts {
  x: number;
  y: number;
  items: RadialMenuItem[];
  centerTitle?: string;
  centerSub?: string;
  theme?: RadialMenuTheme;
  spreadDeg?: number;
  closeOnOutside?: boolean;
  onSelect?: (index: number, item: RadialMenuItem) => void;
}

interface RadialMenuState {
  isOpen: boolean;
  holding: boolean;
  x: number;
  y: number;
  items: RadialMenuItem[];
  hotIndex: number;
  activeIndex: number;
  centerTitle: string;
  centerSub: string;
  theme: RadialMenuTheme;
  spreadDeg: number;
  closeOnOutside: boolean;
  onSelect: ((index: number, item: RadialMenuItem) => void) | null;

  openHold: (opts: OpenRadialMenuOpts) => void;
  setHot: (index: number) => void;
  moveActive: (delta: number) => void;
  close: () => void;
  endHold: (select: boolean) => void;
}

const DEFAULT_CENTER_TITLE = "Actions";
const DEFAULT_CENTER_SUB = "Hold to select";

export const useRadialMenuStore = create<RadialMenuState>((set, get) => ({
  isOpen: false,
  holding: false,
  x: 0,
  y: 0,
  items: [],
  hotIndex: -1,
  activeIndex: 0,
  centerTitle: DEFAULT_CENTER_TITLE,
  centerSub: DEFAULT_CENTER_SUB,
  theme: "fantasy",
  spreadDeg: 300,
  closeOnOutside: false,
  onSelect: null,

  openHold: (opts) => {
    const items = opts.items;
    set({
      isOpen: true,
      holding: true,
      x: opts.x,
      y: opts.y,
      items,
      hotIndex: -1,
      activeIndex: 0,
      centerTitle: opts.centerTitle ?? DEFAULT_CENTER_TITLE,
      centerSub: opts.centerSub ?? DEFAULT_CENTER_SUB,
      theme: opts.theme ?? "fantasy",
      spreadDeg: opts.spreadDeg ?? (items.length > 8 ? 300 : 360),
      closeOnOutside: opts.closeOnOutside ?? false,
      onSelect: opts.onSelect ?? null,
    });
  },

  setHot: (index) => {
    const { hotIndex } = get();
    if (hotIndex === index) return;
    set({ hotIndex: index });
  },

  moveActive: (delta) => {
    const { items, activeIndex } = get();
    const enabled = items.map((it, i) => (!it.disabled ? i : -1)).filter((i) => i >= 0);
    if (!enabled.length) return;
    const cur = enabled.indexOf(activeIndex);
    const base = cur >= 0 ? cur : 0;
    const next = enabled[(base + delta + enabled.length) % enabled.length]!;
    set({ activeIndex: next, hotIndex: next });
  },

  close: () => {
    set({
      isOpen: false,
      holding: false,
      hotIndex: -1,
      onSelect: null,
    });
  },

  endHold: (select) => {
    const { isOpen, items, hotIndex, activeIndex, onSelect } = get();
    if (!isOpen) return;

    if (select && items.length) {
      const idx = hotIndex >= 0 ? hotIndex : activeIndex;
      const item = items[idx];
      if (item?.disabled) {
        get().close();
        return;
      }
      if (item && onSelect) {
        try {
          onSelect(idx, item);
        } finally {
          get().close();
        }
        return;
      }
    }
    get().close();
  },
}));