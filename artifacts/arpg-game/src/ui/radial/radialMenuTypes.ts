/** One slice on the radial ring. */
export interface RadialMenuItem {
  id: string;
  label: string;
  /** Emoji / short glyph rendered in the icon bubble. */
  iconChar?: string;
  /** Lucide icon key resolved in `RadialMenu` (e.g. `crosshair`, `target`). */
  iconKey?: string;
  disabled?: boolean;
}

export interface RadialMenuLayout {
  startAngleDeg: number;
  spreadDeg: number;
  radiusPx: number;
  itemSize: number;
  panelSize: number;
}

export type RadialSelectHandler = (
  index: number,
  item: RadialMenuItem,
) => void;

export interface RadialMenuOpenOptions {
  contextId: string;
  items: RadialMenuItem[];
  x?: number;
  y?: number;
  centerTitle?: string;
  centerSub?: string;
  layout?: Partial<RadialMenuLayout>;
  closeOnOutside?: boolean;
  onSelect?: RadialSelectHandler;
}

export interface RadialMenuState {
  open: boolean;
  contextId: string | null;
  items: RadialMenuItem[];
  x: number;
  y: number;
  centerTitle: string;
  centerSub: string;
  hotIndex: number;
  activeIndex: number;
  closeOnOutside: boolean;
  layout: RadialMenuLayout;
}

export const DEFAULT_RADIAL_LAYOUT: RadialMenuLayout = {
  startAngleDeg: -90,
  spreadDeg: 300,
  radiusPx: 150,
  itemSize: 86,
  panelSize: 420,
};