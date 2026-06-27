// ── HUD / menu UI store (persisted settings + runtime panel state) ───────────

export type HudPanel = "loadout" | "danger" | "range" | "anim" | "tune" | "settings";
export type UiOverlay = "inventory" | "shop" | null;

export interface UiSettings {
  showViewportFrame: boolean;
  showRangeHud: boolean;
  showWeaponBar: boolean;
  showCombatHud: boolean;
  showStatusStrip: boolean;
  compactMode: boolean;
}

const SETTINGS_KEY = "arpg-ui-settings:v1";

const DEFAULT_SETTINGS: UiSettings = {
  showViewportFrame: true,
  showRangeHud: true,
  showWeaponBar: true,
  showCombatHud: true,
  showStatusStrip: true,
  compactMode: false,
};

function loadSettings(): UiSettings {
  if (typeof localStorage === "undefined") return { ...DEFAULT_SETTINGS };
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<UiSettings>) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

let settings: UiSettings = loadSettings();
let dockOpen = false;
let activePanel: HudPanel = "loadout";
let overlay: UiOverlay = null;
const listeners = new Set<() => void>();

function emit(): void {
  if (typeof localStorage !== "undefined") {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      /* quota */
    }
  }
  for (const l of listeners) l();
}

export function subscribeUi(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getUiSettings(): UiSettings {
  return settings;
}

export function patchUiSettings(patch: Partial<UiSettings>): void {
  settings = { ...settings, ...patch };
  emit();
}

export function isDockOpen(): boolean {
  return dockOpen;
}

export function getActivePanel(): HudPanel {
  return activePanel;
}

export function setDockOpen(open: boolean): void {
  dockOpen = open;
  emit();
}

export function toggleDock(): void {
  dockOpen = !dockOpen;
  emit();
}

export function setActivePanel(panel: HudPanel): void {
  activePanel = panel;
  dockOpen = true;
  emit();
}

export function getOverlay(): UiOverlay {
  return overlay;
}

export function openOverlay(which: Exclude<UiOverlay, null>): void {
  overlay = which;
  emit();
}

export function closeOverlay(next: UiOverlay = null): void {
  overlay = next;
  emit();
}

export function toggleOverlay(which: Exclude<UiOverlay, null>): void {
  overlay = overlay === which ? null : which;
  emit();
}