import { useCharacterStore } from "../../hooks/useCharacterStore";

export function ControlsPanel() {
  const { speed, setSpeed, showSkeleton, toggleSkeleton, showWireframe, toggleWireframe } =
    useCharacterStore();

  return (
    <div className="flex flex-col gap-3">
      <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Viewport</div>

      <div className="flex flex-col gap-1">
        <label className="text-xs text-slate-400 flex justify-between">
          <span>Speed</span>
          <span className="text-amber-400 font-mono">{speed.toFixed(2)}x</span>
        </label>
        <input
          type="range"
          min={0.1}
          max={3}
          step={0.05}
          value={speed}
          onChange={(e) => setSpeed(parseFloat(e.target.value))}
          className="w-full h-1.5 bg-slate-700 rounded-full appearance-none cursor-pointer
            [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3
            [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-amber-400"
        />
      </div>

      <div className="flex gap-2">
        <button
          onClick={toggleSkeleton}
          className={`flex-1 py-1.5 rounded text-xs font-medium transition-colors ${
            showSkeleton
              ? "bg-purple-600 text-white"
              : "bg-slate-700 text-slate-400 hover:text-white"
          }`}
        >
          Skeleton
        </button>
        <button
          onClick={toggleWireframe}
          className={`flex-1 py-1.5 rounded text-xs font-medium transition-colors ${
            showWireframe
              ? "bg-cyan-600 text-white"
              : "bg-slate-700 text-slate-400 hover:text-white"
          }`}
        >
          Wireframe
        </button>
      </div>

      <div className="text-xs text-slate-600 border-t border-slate-700 pt-2">
        <div className="font-semibold text-slate-500 mb-1">Camera Controls</div>
        <div className="space-y-0.5">
          <div>Left drag — orbit</div>
          <div>Right drag — pan</div>
          <div>Scroll — zoom</div>
        </div>
      </div>
    </div>
  );
}
