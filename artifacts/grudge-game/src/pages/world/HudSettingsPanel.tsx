import { useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Minus,
  Plus,
  RotateCcw,
  Settings,
} from "lucide-react";
import {
  SCALE_MAX,
  SCALE_MIN,
  SLOT_MAX,
  SLOT_MIN,
  TOOL_PANELS,
  type HudConfig,
  type ToolPanelId,
} from "./hudConfig";

// ── HUD Settings ──────────────────────────────────────────────────────────────
//
// Settings section hosted at the top of the editor dock. Drives everything the
// player can tune about the editable HUD: action-bar slot count, editor scale,
// which on-screen pads are shown, and which tool panels are visible. It owns no
// layout state — it reports patches up via onChange so WorldPage persists them.

const PAD_TOGGLES: { key: keyof HudConfig & string; label: string }[] = [
  { key: "showLoadout", label: "Loadout card" },
  { key: "showMastery", label: "Mastery readout" },
  { key: "showClassBar", label: "Class skill bar (⇧1–⇧5)" },
  { key: "combatMode", label: "Combat mode (fantasy hotbar)" },
  { key: "harvestMode", label: "Harvest mode (Layout 4)" },
  { key: "showSkillsPanel", label: "Skills Lab panel" },
  { key: "showMovePad", label: "Movement buttons" },
  { key: "showCombatPad", label: "Combat buttons" },
  { key: "showCamPad", label: "Camera buttons" },
];

const DEV_TOGGLES: { key: keyof HudConfig & string; label: string }[] = [
  { key: "devUnlockAll", label: "Unlock all class skills" },
  { key: "devUnlockAllTools", label: "Unlock all harvest tools" },
];

function ToggleRow({
  label,
  on,
  onToggle,
}: {
  label: string;
  on: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className="flex w-full items-center justify-between gap-2 rounded-md border border-white/10 bg-white/5 px-2 py-1.5 text-left text-[11px] font-medium text-white/80 hover:bg-white/15"
    >
      <span className="truncate">{label}</span>
      {on ? (
        <Eye className="h-3.5 w-3.5 shrink-0 text-amber-300" />
      ) : (
        <EyeOff className="h-3.5 w-3.5 shrink-0 text-white/35" />
      )}
    </button>
  );
}

export function HudSettingsPanel({
  hud,
  onChange,
  onReset,
}: {
  hud: HudConfig;
  onChange: (patch: Partial<HudConfig>) => void;
  onReset: () => void;
}) {
  const [open, setOpen] = useState(true);
  const setPanel = (id: ToolPanelId, v: boolean) =>
    onChange({ panels: { ...hud.panels, [id]: v } });

  return (
    <div className="rounded-lg border border-amber-400/25 bg-amber-950/20 backdrop-blur">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-xs font-semibold uppercase tracking-widest text-amber-200/70 hover:text-amber-100"
      >
        <span className="flex items-center gap-1.5">
          <Settings className="h-3.5 w-3.5" />
          HUD Settings
        </span>
        {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
      </button>

      {open && (
        <div className="space-y-3 px-3 pb-3">
          {/* Action-bar slot count */}
          <div>
            <div className="mb-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-widest text-white/45">
              <span>Action-bar slots</span>
              <span className="tabular-nums text-amber-200/70">{hud.slotCount}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Fewer slots"
                onClick={() => onChange({ slotCount: Math.max(SLOT_MIN, hud.slotCount - 1) })}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-white/15 bg-black/40 text-white/80 hover:bg-white/15"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <div className="flex flex-1 gap-0.5">
                {Array.from({ length: SLOT_MAX }, (_, i) => (
                  <span
                    key={i}
                    className={
                      "h-1.5 flex-1 rounded-full " + (i < hud.slotCount ? "bg-amber-400" : "bg-white/15")
                    }
                  />
                ))}
              </div>
              <button
                type="button"
                aria-label="More slots"
                onClick={() => onChange({ slotCount: Math.min(SLOT_MAX, hud.slotCount + 1) })}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-white/15 bg-black/40 text-white/80 hover:bg-white/15"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Editor scale */}
          <div>
            <div className="mb-0.5 flex items-center justify-between text-[10px] font-semibold uppercase tracking-widest text-white/45">
              <span>Editor scale</span>
              <span className="tabular-nums text-amber-200/70">{Math.round(hud.scale * 100)}%</span>
            </div>
            <input
              type="range"
              min={SCALE_MIN}
              max={SCALE_MAX}
              step={0.05}
              value={hud.scale}
              onChange={(e) => onChange({ scale: Number(e.target.value) })}
              className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/15 accent-amber-500"
            />
          </div>

          {/* On-screen controls */}
          <div className="space-y-1">
            <div className="text-[10px] font-semibold uppercase tracking-widest text-amber-200/55">
              On-screen controls
            </div>
            {PAD_TOGGLES.map((t) => (
              <ToggleRow
                key={t.key}
                label={t.label}
                on={hud[t.key] as boolean}
                onToggle={() => onChange({ [t.key]: !(hud[t.key] as boolean) } as Partial<HudConfig>)}
              />
            ))}
          </div>

          {/* Dev / testing */}
          <div className="space-y-1">
            <div className="text-[10px] font-semibold uppercase tracking-widest text-amber-200/55">
              Dev / testing
            </div>
            {DEV_TOGGLES.map((t) => (
              <ToggleRow
                key={t.key}
                label={t.label}
                on={hud[t.key] as boolean}
                onToggle={() => onChange({ [t.key]: !(hud[t.key] as boolean) } as Partial<HudConfig>)}
              />
            ))}
          </div>

          {/* Tool panels */}
          <div className="space-y-1">
            <div className="text-[10px] font-semibold uppercase tracking-widest text-amber-200/55">
              Tool panels
            </div>
            {TOOL_PANELS.map((p) => (
              <ToggleRow
                key={p.id}
                label={p.label}
                on={hud.panels[p.id]}
                onToggle={() => setPanel(p.id, !hud.panels[p.id])}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={onReset}
            className="flex w-full items-center justify-center gap-1.5 rounded-md border border-white/10 bg-white/5 px-2 py-1.5 text-[11px] font-medium text-white/75 hover:bg-white/15"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset HUD layout
          </button>
        </div>
      )}
    </div>
  );
}
