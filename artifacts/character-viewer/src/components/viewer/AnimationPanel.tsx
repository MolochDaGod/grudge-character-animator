import { useCharacterStore } from "../../hooks/useCharacterStore";
import { LOCOMOTION_ANIMS, ACTION_ANIMS, WEAPON_PACKS } from "../../types/animations";
import { RACE_GEAR_PRESETS, BRB_GEAR_PRESETS } from "../../types/meshCatalog";
import type { AnimationClip } from "../../types/animations";
import { useState } from "react";

type Tab = "gear" | "loco" | "action" | "combat";

const PRESET_ICONS: Record<string, string> = {
  mage:    "🔮",
  knight:  "⚔️",
  ranger:  "🏹",
  warrior: "🪓",
  unarmed: "🥊",
};

export function AnimationPanel() {
  const {
    currentAnim, setCurrentAnim,
    activeWeapon, setActiveWeapon,
    gearPresetId, applyGearPreset,
    meshNames, selectedRace,
  } = useCharacterStore();

  const [tab, setTab] = useState<Tab>("gear");

  const presets = RACE_GEAR_PRESETS[selectedRace.id] ?? BRB_GEAR_PRESETS;
  const combatPack = WEAPON_PACKS.find((p) => p.weapon === activeWeapon);

  const renderAnimBtn = (anim: AnimationClip) => (
    <button
      key={anim.file}
      onClick={() => setCurrentAnim(anim)}
      className={`px-2 py-1.5 rounded text-xs font-medium transition-all text-left ${
        currentAnim.file === anim.file
          ? "bg-amber-500 text-black shadow-lg shadow-amber-500/20"
          : "bg-slate-700/60 text-slate-300 hover:bg-slate-600 hover:text-white"
      }`}
    >
      {anim.name}
    </button>
  );

  return (
    <div className="flex flex-col gap-2 h-full overflow-hidden">
      {/* Tab bar */}
      <div className="flex gap-1 flex-shrink-0">
        {(["gear", "loco", "action", "combat"] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`flex-1 py-1 rounded text-[11px] font-semibold transition-colors ${
              tab === t
                ? "bg-indigo-600 text-white"
                : "bg-slate-700 text-slate-400 hover:text-white"
            }`}
          >
            {t === "gear" ? "Gear" : t === "loco" ? "Loco" : t === "action" ? "Action" : "Combat"}
          </button>
        ))}
      </div>

      {/* GEAR TAB — 4 starting presets */}
      {tab === "gear" && (
        <div className="flex flex-col gap-2 overflow-y-auto flex-1 min-h-0">
          <p className="text-[11px] text-slate-500 px-1">Starting gear presets — sets equipment and animations.</p>
          {presets.map((preset) => {
            const active = gearPresetId === preset.id;
            return (
              <button
                key={preset.id}
                onClick={() => applyGearPreset(preset, meshNames)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg border transition-all text-left ${
                  active
                    ? "border-transparent shadow-lg"
                    : "border-slate-700 bg-slate-800/50 hover:border-slate-500"
                }`}
                style={active ? { background: preset.color, borderColor: preset.color } : {}}
              >
                <span className="text-2xl leading-none">{PRESET_ICONS[preset.id] ?? "⚙️"}</span>
                <div>
                  <div className={`text-sm font-bold ${active ? "text-white" : "text-slate-200"}`}>
                    {preset.label}
                  </div>
                  <div className={`text-[11px] ${active ? "text-white/80" : "text-slate-500"}`}>
                    {preset.description}
                  </div>
                </div>
                {active && (
                  <div className="ml-auto text-white/80">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 16 16">
                      <path d="M2.5 8l4 4 7-8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </div>
                )}
              </button>
            );
          })}

          <div className="border-t border-slate-700 pt-2 mt-1">
            <p className="text-[11px] text-slate-500 px-1 mb-1">Combat pack</p>
            <div className="flex flex-wrap gap-1">
              {WEAPON_PACKS.map((p) => (
                <button
                  key={p.id}
                  onClick={() => setActiveWeapon(p.weapon)}
                  className={`px-2 py-0.5 rounded text-xs font-medium transition-colors ${
                    activeWeapon === p.weapon
                      ? "bg-amber-500 text-black"
                      : "bg-slate-700 text-slate-400 hover:text-white"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* LOCO TAB */}
      {tab === "loco" && (
        <div className="flex-1 overflow-y-auto min-h-0 flex flex-col gap-1 pr-1">
          {LOCOMOTION_ANIMS.map(renderAnimBtn)}
        </div>
      )}

      {/* ACTION TAB */}
      {tab === "action" && (
        <div className="flex-1 overflow-y-auto min-h-0 flex flex-col gap-1 pr-1">
          {ACTION_ANIMS.map(renderAnimBtn)}
        </div>
      )}

      {/* COMBAT TAB */}
      {tab === "combat" && (
        <div className="flex-1 overflow-y-auto min-h-0 flex flex-col gap-1 pr-1">
          {combatPack ? (
            combatPack.anims.map(renderAnimBtn)
          ) : (
            <p className="text-xs text-slate-500 italic px-1">
              Select a combat pack in the Gear tab first.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
