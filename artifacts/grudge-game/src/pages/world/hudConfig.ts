// ── /world HUD layout + settings ──────────────────────────────────────────────
//
// One persisted config for the in-world EDIT experience: whether the tool dock is
// open, where it sits, how big / scaled it is, which tool panels are visible, how
// many action-bar slots to show, and whether the on-screen movement / camera /
// combat pads and the loadout card are shown. This is the single source of truth
// for the editable HUD — WorldPage reads it, the EditWindow dock is driven by it,
// and the action bar + pads gate on it. Persisted to localStorage so a dialed-in
// layout survives reloads.

export type ToolPanelId =
  | "ai"
  | "camera"
  | "animator"
  | "skillVfx"
  | "effectLibrary"
  | "parkour"
  | "physics"
  | "footIk"
  | "animTest"
  | "hat"
  | "tome";

// Display order + labels for the tool panels hosted inside the editor dock. The
// settings panel renders a show/hide toggle per entry from this list, so adding a
// new tool panel is a one-line change here (kept scriptable, no duplication).
export const TOOL_PANELS: { id: ToolPanelId; label: string }[] = [
  { id: "ai", label: "AI Assistant" },
  { id: "camera", label: "Camera" },
  { id: "animator", label: "Animator" },
  { id: "skillVfx", label: "Skill VFX Lab" },
  { id: "effectLibrary", label: "Effect Library" },
  { id: "parkour", label: "Parkour Training" },
  { id: "physics", label: "Physics" },
  { id: "footIk", label: "Foot Planting" },
  { id: "animTest", label: "Anim Test" },
  { id: "hat", label: "Gear Trial · Hat" },
  { id: "tome", label: "Tome · Grimoire" },
];

export const SLOT_MIN = 1;
export const SLOT_MAX = 8;
export const SCALE_MIN = 0.7;
export const SCALE_MAX = 1.3;

export interface HudConfig {
  /** Tool dock open (editor visible) or collapsed to the EDIT button. */
  editorOpen: boolean;
  /** Dock top-left position in CSS px. */
  pos: { x: number; y: number };
  /** Dock width + max-height in CSS px. */
  size: { w: number; h: number };
  /** Content zoom factor for the dock (makes the editor scalable). */
  scale: number;
  /** Number of action-bar slots to render (1–8). */
  slotCount: number;
  /** On-screen movement D-pad (bottom-left). */
  showMovePad: boolean;
  /** On-screen camera pad (bottom-right cluster). */
  showCamPad: boolean;
  /** On-screen combat buttons (attack / jump / push / pull). */
  showCombatPad: boolean;
  /** Character Loadout card (top-left). */
  showLoadout: boolean;
  /** Weapons-mastery readout + quick-allocate popover (top-centre). */
  showMastery: boolean;
  /** Class-skill bar (⇧1–⇧5) on the Shift row of the combat hotbar. */
  showClassBar: boolean;
  /** Combat mode — fantasy gold hotbar chrome (Layout 3); off = hydra dark (Layout 1). */
  combatMode: boolean;
  /** Harvest stance — Layout (4) 8-slot bar + tool strip instead of combat hotbar. */
  harvestMode: boolean;
  /** Dev: treat all harvest tools as acquired (one-time unlock semantics). */
  devUnlockAllTools: boolean;
  /** Skills Lab side panel (weapon feed + class picker). */
  showSkillsPanel: boolean;
  /** Skip level gates when listing class skills (dev/testing). */
  devUnlockAll: boolean;
  /** Per-tool-panel visibility inside the dock. */
  panels: Record<ToolPanelId, boolean>;
}

function defaultPanels(): Record<ToolPanelId, boolean> {
  const p = {} as Record<ToolPanelId, boolean>;
  for (const { id } of TOOL_PANELS) p[id] = true;
  return p;
}

// Default dock anchors to the top-right of the current viewport (falls back to a
// sane fixed spot when window isn't available, e.g. SSR / first import).
function defaultPos(): { x: number; y: number } {
  const w = typeof window !== "undefined" ? window.innerWidth : 1280;
  return { x: Math.max(16, w - 304), y: 16 };
}

/** Session flag set by applyWorldLaunchParams when ?panel=open or ?edit=open. */
export const EDITOR_LAUNCH_KEY = "grudge:world-editor-launch";

/**
 * Codex / deep-link launch — Main Panel + Skills Lab + VFX editor dock open.
 * Matches the vfx-sandbox tool surface (Skill VFX Lab, Effect Library, Animator).
 */
export function codexEditorLaunchHudConfig(): HudConfig {
  const d = defaultHudConfig();
  return {
    ...d,
    editorOpen: true,
    showSkillsPanel: true,
    devUnlockAll: true,
    panels: {
      ...d.panels,
      skillVfx: true,
      effectLibrary: true,
      animator: true,
      camera: true,
      parkour: true,
      hat: true,
      tome: true,
      ai: true,
    },
  };
}

/** Production tutorial / warlords playtest — full combat HUD, dev dock collapsed. */
export function productionTutorialHudConfig(): HudConfig {
  const d = defaultHudConfig();
  return {
    ...d,
    editorOpen: false,
    slotCount: 6,
    showMovePad: true,
    showCamPad: true,
    showCombatPad: true,
    showLoadout: true,
    showMastery: true,
    showClassBar: true,
    showSkillsPanel: true,
    combatMode: false,
    harvestMode: false,
    devUnlockAllTools: true,
    devUnlockAll: true,
    panels: {
      ...d.panels,
      ai: false,
      physics: false,
      footIk: false,
      animTest: false,
      parkour: true,
      skillVfx: true,
      effectLibrary: true,
      animator: true,
      camera: true,
      hat: true,
      tome: true,
    },
  };
}

export function defaultHudConfig(): HudConfig {
  return {
    editorOpen: true,
    pos: defaultPos(),
    size: { w: 288, h: 660 },
    scale: 1,
    slotCount: 6,
    showMovePad: true,
    showCamPad: true,
    showCombatPad: true,
    showLoadout: true,
    showMastery: true,
    showClassBar: true,
    showSkillsPanel: true,
    combatMode: false,
    harvestMode: false,
    devUnlockAllTools: false,
    devUnlockAll: true,
    panels: defaultPanels(),
  };
}

const STORAGE_KEY = "grudge:world:hudConfig";

const clamp = (v: number, min: number, max: number) =>
  Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : min;

/** True when the URL asks for the codex / vfx-sandbox editor surface. */
export function urlWantsEditorLaunch(): boolean {
  if (typeof window === "undefined") return false;
  const p = new URLSearchParams(window.location.search);
  const panel = p.get("panel");
  const edit = p.get("edit");
  return (
    panel === "open" ||
    panel === "1" ||
    panel === "true" ||
    edit === "open" ||
    edit === "1" ||
    edit === "true" ||
    p.get("vfx") === "1"
  );
}

export function loadHudConfig(): HudConfig {
  if (urlWantsEditorLaunch() || (typeof sessionStorage !== "undefined" && sessionStorage.getItem(EDITOR_LAUNCH_KEY) === "1")) {
    if (typeof sessionStorage !== "undefined") sessionStorage.removeItem(EDITOR_LAUNCH_KEY);
    return codexEditorLaunchHudConfig();
  }
  if (typeof sessionStorage !== "undefined" && sessionStorage.getItem("grudge:tutorial-mode") === "1") {
    sessionStorage.removeItem("grudge:tutorial-mode");
    return productionTutorialHudConfig();
  }
  const d = defaultHudConfig();
  if (typeof localStorage === "undefined") return d;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return d;
    const p = JSON.parse(raw) as Partial<HudConfig>;
    const panels = { ...d.panels };
    if (p.panels) {
      for (const { id } of TOOL_PANELS) {
        if (typeof p.panels[id] === "boolean") panels[id] = p.panels[id] as boolean;
      }
    }
    return {
      editorOpen: typeof p.editorOpen === "boolean" ? p.editorOpen : d.editorOpen,
      pos: {
        x: clamp(p.pos?.x ?? d.pos.x, 0, 20000),
        y: clamp(p.pos?.y ?? d.pos.y, 0, 20000),
      },
      size: {
        w: clamp(p.size?.w ?? d.size.w, 240, 640),
        h: clamp(p.size?.h ?? d.size.h, 220, 4000),
      },
      scale: clamp(p.scale ?? d.scale, SCALE_MIN, SCALE_MAX),
      slotCount: Math.round(clamp(p.slotCount ?? d.slotCount, SLOT_MIN, SLOT_MAX)),
      showMovePad: typeof p.showMovePad === "boolean" ? p.showMovePad : d.showMovePad,
      showCamPad: typeof p.showCamPad === "boolean" ? p.showCamPad : d.showCamPad,
      showCombatPad: typeof p.showCombatPad === "boolean" ? p.showCombatPad : d.showCombatPad,
      showLoadout: typeof p.showLoadout === "boolean" ? p.showLoadout : d.showLoadout,
      showMastery: typeof p.showMastery === "boolean" ? p.showMastery : d.showMastery,
      showClassBar: typeof p.showClassBar === "boolean" ? p.showClassBar : d.showClassBar,
      combatMode: typeof p.combatMode === "boolean" ? p.combatMode : d.combatMode,
      harvestMode: typeof p.harvestMode === "boolean" ? p.harvestMode : d.harvestMode,
      devUnlockAllTools: typeof p.devUnlockAllTools === "boolean" ? p.devUnlockAllTools : d.devUnlockAllTools,
      showSkillsPanel: typeof p.showSkillsPanel === "boolean" ? p.showSkillsPanel : d.showSkillsPanel,
      devUnlockAll: typeof p.devUnlockAll === "boolean" ? p.devUnlockAll : d.devUnlockAll,
      panels,
    };
  } catch {
    return d;
  }
}

export function saveHudConfig(c: HudConfig): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(c));
  } catch {
    // ignore quota / serialization errors
  }
}
