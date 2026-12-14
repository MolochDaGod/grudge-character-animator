import {
  DEFAULT_BLEND_CONTROLS,
  LOCO_BLEND_1D,
  sampleBlend1D,
  sampleBlend2D,
} from "@workspace/game-content";
import { useCharacterStore } from "../../hooks/useCharacterStore";

const FORCE_STATES = [
  "",
  "idle",
  "loco",
  "sprint",
  "attack",
  "block",
  "cast",
  "dodge",
  "hit",
  "air",
  "emote",
] as const;

/**
 * Studio blend-layer dials — 1D/2D loco preview, crossfade, additive weights,
 * upper-body mask, and forced state preview. Drives the shared BlendLayer.
 */
export function BlendControlsPanel() {
  const blend = useCharacterStore((s) => s.blendStudio);
  const setBlend = useCharacterStore((s) => s.setBlendStudio);
  const reset = useCharacterStore((s) => s.resetBlendStudio);

  const role1d = sampleBlend1D(blend.gaitPreview, LOCO_BLEND_1D);
  const role2d = sampleBlend2D(blend.directionPreview, Math.max(0.1, blend.gaitPreview));

  return (
    <div className="flex flex-col gap-2">
      <p className="text-[10px] text-slate-500 leading-relaxed">
        Shared blend graph (all eras): 1D gait, 2D direction, crossfade rules, additive
        layers, upper/lower masks. Live state{" "}
        <span className="text-amber-300/90 font-mono">{blend.liveState}</span>
        {" · "}
        <span className="text-cyan-300/90 font-mono">{blend.liveRole}</span>
      </p>

      <label className="flex items-center justify-between text-[10px] text-slate-400">
        <span>Gait preview (1D)</span>
        <span className="font-mono text-amber-300">
          {blend.gaitPreview.toFixed(2)} · {role1d}
        </span>
      </label>
      <input
        type="range"
        min={0}
        max={1}
        step={0.01}
        value={blend.gaitPreview}
        onChange={(e) => setBlend({ gaitPreview: parseFloat(e.target.value) })}
        className="w-full h-1 bg-slate-700 rounded-full accent-amber-500"
      />

      <label className="flex items-center justify-between text-[10px] text-slate-400">
        <span>Direction (2D rad)</span>
        <span className="font-mono text-amber-300">
          {blend.directionPreview.toFixed(2)} · {role2d}
        </span>
      </label>
      <input
        type="range"
        min={-3.14}
        max={3.14}
        step={0.01}
        value={blend.directionPreview}
        onChange={(e) => setBlend({ directionPreview: parseFloat(e.target.value) })}
        className="w-full h-1 bg-slate-700 rounded-full accent-cyan-500"
      />

      <label className="flex items-center justify-between text-[10px] text-slate-400">
        <span>Crossfade override (s)</span>
        <span className="font-mono text-amber-300">
          {blend.crossfadeOverride == null ? "rule" : blend.crossfadeOverride.toFixed(2)}
        </span>
      </label>
      <input
        type="range"
        min={0}
        max={0.5}
        step={0.01}
        value={blend.crossfadeOverride ?? DEFAULT_BLEND_CONTROLS.crossfadeOverride ?? 0.12}
        onChange={(e) => setBlend({ crossfadeOverride: parseFloat(e.target.value) })}
        className="w-full h-1 bg-slate-700 rounded-full accent-violet-500"
      />
      <button
        type="button"
        className="text-[9px] text-slate-500 hover:text-slate-300 self-end"
        onClick={() => setBlend({ crossfadeOverride: null })}
      >
        Use rule table
      </button>

      <label className="flex items-center justify-between text-[10px] text-slate-400">
        <span>Upper-body blend</span>
        <span className="font-mono text-amber-300">{blend.upperBodyBlend.toFixed(2)}</span>
      </label>
      <input
        type="range"
        min={0}
        max={1}
        step={0.01}
        value={blend.upperBodyBlend}
        onChange={(e) => setBlend({ upperBodyBlend: parseFloat(e.target.value) })}
        className="w-full h-1 bg-slate-700 rounded-full accent-rose-500"
      />

      <div className="grid grid-cols-3 gap-1">
        {(
          [
            ["breathe", blend.breatheWeight, "breatheWeight"],
            ["flinch", blend.flinchWeight, "flinchWeight"],
            ["aim", blend.aimWeight, "aimWeight"],
          ] as const
        ).map(([label, val, key]) => (
          <div key={label} className="rounded bg-slate-900/60 p-1.5">
            <div className="text-[8px] uppercase text-slate-500">{label}</div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={val}
              onChange={(e) => setBlend({ [key]: parseFloat(e.target.value) })}
              className="w-full h-1 accent-emerald-500"
            />
          </div>
        ))}
      </div>

      <label className="flex items-center justify-between text-[10px] text-slate-400">
        <span>Force state</span>
        <select
          className="bg-slate-900 border border-slate-700 rounded text-[10px] text-slate-200 px-1 py-0.5"
          value={blend.forceState ?? ""}
          onChange={(e) => setBlend({ forceState: e.target.value || null })}
        >
          {FORCE_STATES.map((s) => (
            <option key={s || "auto"} value={s}>
              {s || "auto (conditions)"}
            </option>
          ))}
        </select>
      </label>

      <button
        type="button"
        onClick={reset}
        className="mt-1 py-1 rounded text-[10px] bg-slate-700 text-slate-300"
      >
        Reset blend dials
      </button>
    </div>
  );
}
