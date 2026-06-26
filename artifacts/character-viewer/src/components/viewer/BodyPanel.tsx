import { useCharacterStore } from "../../hooks/useCharacterStore";
import type { BodyTuning } from "../../hooks/useCharacterStore";
import { DEFAULT_BODY_TUNING } from "../../hooks/useCharacterStore";

const SLIDER_CLASS =
  "w-full h-1.5 bg-slate-700 rounded-full appearance-none cursor-pointer " +
  "[&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3 " +
  "[&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-amber-400";

export function BodyPanel() {
  const { bodyTuning, setBodyTuning, resetBodyTuning } = useCharacterStore();

  const isNeutral = (Object.keys(DEFAULT_BODY_TUNING) as (keyof BodyTuning)[]).every(
    (k) => bodyTuning[k] === DEFAULT_BODY_TUNING[k],
  );

  // Lean dials are signed fractions of torso height; show as a friendly ±%.
  const Lean = ({ label, k }: { label: string; k: keyof BodyTuning }) => (
    <div className="flex flex-col gap-1">
      <label className="text-xs text-slate-400 flex justify-between">
        <span>{label}</span>
        <span className="text-amber-400 font-mono">
          {bodyTuning[k] === 0 ? "—" : `${bodyTuning[k] > 0 ? "+" : ""}${Math.round(bodyTuning[k] * 100)}%`}
        </span>
      </label>
      <input
        type="range"
        min={-0.4}
        max={0.4}
        step={0.01}
        value={bodyTuning[k]}
        onChange={(e) => setBodyTuning({ [k]: parseFloat(e.target.value) })}
        className={SLIDER_CLASS}
      />
    </div>
  );

  // Size dials are thickness multipliers (1 = neutral); show as ×.
  // min/max default to the limb range; Hands override to a lower floor so the
  // oversized "gorilla" hands on these RTS units can be shrunk meaningfully.
  const Size = ({
    label,
    k,
    min = 0.6,
    max = 1.6,
  }: {
    label: string;
    k: keyof BodyTuning;
    min?: number;
    max?: number;
  }) => (
    <div className="flex flex-col gap-1">
      <label className="text-xs text-slate-400 flex justify-between">
        <span>{label}</span>
        <span className="text-amber-400 font-mono">{bodyTuning[k].toFixed(2)}×</span>
      </label>
      <input
        type="range"
        min={min}
        max={max}
        step={0.01}
        value={bodyTuning[k]}
        onChange={(e) => setBodyTuning({ [k]: parseFloat(e.target.value) })}
        className={SLIDER_CLASS}
      />
    </div>
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Body & Posture</span>
        {!isNeutral && (
          <button
            onClick={resetBodyTuning}
            className="text-[10px] text-slate-500 hover:text-slate-300 transition-colors"
          >
            Reset all
          </button>
        )}
      </div>

      {/* ── Posture ─────────────────────────────────────────────── */}
      <div className="flex flex-col gap-2">
        <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Posture (lean)</span>
        <Lean label="Hips" k="leanHips" />
        <Lean label="Spine" k="leanSpine" />
        <Lean label="Shoulders" k="leanShoulder" />
        <Lean label="Neck" k="leanNeck" />
        <span className="text-[10px] text-slate-600 leading-tight">
          Slides each joint forward (+) / back (−) along the body. Stack a little
          spine + neck for a more upright, human stance.
        </span>
      </div>

      {/* ── Hand roll ───────────────────────────────────────────── */}
      <div className="flex flex-col gap-1 border-t border-slate-700/60 pt-2">
        <label className="text-xs text-slate-400 flex justify-between">
          <span>Hand roll</span>
          <span className="text-amber-400 font-mono">
            {bodyTuning.handRollDeg === 0 ? "—" : `${bodyTuning.handRollDeg > 0 ? "+" : ""}${bodyTuning.handRollDeg}°`}
          </span>
        </label>
        <input
          type="range"
          min={-60}
          max={60}
          step={1}
          value={bodyTuning.handRollDeg}
          onChange={(e) => setBodyTuning({ handRollDeg: parseInt(e.target.value, 10) })}
          className={SLIDER_CLASS}
        />
        <span className="text-[10px] text-slate-600 leading-tight">
          Rolls both wrists outward so hands aren't curled inward on weapon grips.
        </span>
      </div>

      {/* ── Proportions ─────────────────────────────────────────── */}
      <div className="flex flex-col gap-2 border-t border-slate-700/60 pt-2">
        <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Proportions</span>
        <Size label="Hands" k="handSize" min={0.3} />
        <Size label="Biceps" k="bicepSize" />
        <Size label="Thighs" k="thighSize" />
        <Size label="Chest" k="chestSize" />
        <span className="text-[10px] text-slate-600 leading-tight">
          Thickens limbs without lengthening them. All dials start neutral, so the
          character is unchanged until you move one.
        </span>
      </div>
    </div>
  );
}
