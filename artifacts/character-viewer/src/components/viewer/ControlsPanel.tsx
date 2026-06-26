import { useState } from "react";
import { Check } from "lucide-react";
import { useCharacterStore } from "../../hooks/useCharacterStore";
import { SkeletonTree } from "./SkeletonTree";

type ViewSection = "viewport" | "bones";

export function ControlsPanel() {
  const {
    speed, setSpeed,
    showSkeleton, toggleSkeleton,
    showWireframe, toggleWireframe,
    selectedRace,
    selectedSkinTint, setSkinTint,
    crossfadeDuration, setCrossfadeDuration,
    lookYaw, setLookYaw,
    lookPitch, setLookPitch,
    resetLook,
    isRagdoll, triggerDeath, resetRagdoll,
    hover, setHover, resetHover,
    faceExpression, setFaceExpression,
    faceOverlayEnabled, setFaceOverlayEnabled,
    faceOffsetY, setFaceOffsetY,
    faceOffsetZ, setFaceOffsetZ,
    faceScale, setFaceScale,
    faceYaw, setFaceYaw,
    facePitch, setFacePitch,
  } = useCharacterStore();

  const [section, setSection] = useState<ViewSection>("viewport");
  const palette = selectedRace.skinPalette ?? [];

  return (
    <div className="flex flex-col gap-3">
      {/* Sub-tab switcher */}
      <div className="flex gap-1 border-b border-slate-700/50 pb-2">
        {(["viewport", "bones"] as ViewSection[]).map((s) => (
          <button
            key={s}
            onClick={() => setSection(s)}
            className={`px-2.5 py-1 rounded text-[10px] font-semibold uppercase tracking-wide transition-colors ${
              section === s
                ? "bg-slate-700 text-amber-400"
                : "text-slate-500 hover:text-slate-300"
            }`}
          >
            {s === "viewport" ? "Viewport" : "Bones"}
          </button>
        ))}
      </div>

      {section === "viewport" && (
        <>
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

          {/* ── Crossfade blend ─────────────────────────────────────── */}
          <div className="flex flex-col gap-1">
            <label className="text-xs text-slate-400 flex justify-between">
              <span>Crossfade</span>
              <span className="text-amber-400 font-mono">
                {crossfadeDuration === 0 ? "off" : `${crossfadeDuration.toFixed(2)}s`}
              </span>
            </label>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={crossfadeDuration}
              onChange={(e) => setCrossfadeDuration(parseFloat(e.target.value))}
              className="w-full h-1.5 bg-slate-700 rounded-full appearance-none cursor-pointer
                [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3
                [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-amber-400"
            />
            <span className="text-[10px] text-slate-600 leading-tight">
              Blend duration when switching animation clips.
            </span>
          </div>

          {/* ── Head look ───────────────────────────────────────────── */}
          <div className="flex flex-col gap-1.5 border-t border-slate-700/60 pt-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                Head Look
              </span>
              {(lookYaw !== 0 || lookPitch !== 0) && (
                <button
                  onClick={resetLook}
                  className="text-[10px] text-slate-500 hover:text-slate-300 transition-colors"
                >
                  Reset
                </button>
              )}
            </div>

            <label className="text-xs text-slate-400 flex justify-between">
              <span>Yaw (L/R)</span>
              <span className="text-amber-400 font-mono">{Math.round((lookYaw / 100) * 70)}°</span>
            </label>
            <input
              type="range"
              min={-100}
              max={100}
              step={1}
              value={lookYaw}
              onChange={(e) => setLookYaw(parseInt(e.target.value, 10))}
              className="w-full h-1.5 bg-slate-700 rounded-full appearance-none cursor-pointer
                [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3
                [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-amber-400"
            />

            <label className="text-xs text-slate-400 flex justify-between">
              <span>Pitch (U/D)</span>
              <span className="text-amber-400 font-mono">{Math.round((lookPitch / 100) * 45)}°</span>
            </label>
            <input
              type="range"
              min={-100}
              max={100}
              step={1}
              value={lookPitch}
              onChange={(e) => setLookPitch(parseInt(e.target.value, 10))}
              className="w-full h-1.5 bg-slate-700 rounded-full appearance-none cursor-pointer
                [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3
                [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-amber-400"
            />
            <span className="text-[10px] text-slate-600 leading-tight">
              Turns the head/neck over the current animation.
            </span>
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

          {/* ── Ragdoll death ───────────────────────────────────────── */}
          <div className="flex flex-col gap-1.5 border-t border-slate-700/60 pt-2">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Physics
            </span>
            <div className="flex gap-2">
              <button
                onClick={triggerDeath}
                disabled={isRagdoll}
                className={`flex-1 py-1.5 rounded text-xs font-medium transition-colors ${
                  isRagdoll
                    ? "bg-slate-700 text-slate-500 cursor-not-allowed"
                    : "bg-red-600 text-white hover:bg-red-500"
                }`}
              >
                Die / Ragdoll
              </button>
              <button
                onClick={resetRagdoll}
                disabled={!isRagdoll}
                className={`flex-1 py-1.5 rounded text-xs font-medium transition-colors ${
                  isRagdoll
                    ? "bg-emerald-600 text-white hover:bg-emerald-500"
                    : "bg-slate-700 text-slate-500 cursor-not-allowed"
                }`}
              >
                Reset
              </button>
            </div>
          </div>

          {/* ── Hover / Levitation ──────────────────────────────────────── */}
          <div className="flex flex-col gap-1.5 border-t border-slate-700/60 pt-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                Hover
              </span>
              <div className="flex items-center gap-2">
                {(hover.enabled ||
                  hover.spin ||
                  hover.height !== 1.4 ||
                  hover.bob !== 0.08) && (
                  <button
                    onClick={resetHover}
                    className="text-[10px] text-slate-500 hover:text-slate-300 transition-colors"
                  >
                    Reset
                  </button>
                )}
                <button
                  onClick={() => setHover({ enabled: !hover.enabled })}
                  className={`px-2 py-0.5 rounded text-[10px] font-semibold transition-colors ${
                    hover.enabled
                      ? "bg-amber-600 text-white hover:bg-amber-500"
                      : "bg-slate-700 text-slate-400 hover:text-white"
                  }`}
                >
                  {hover.enabled ? "On" : "Off"}
                </button>
              </div>
            </div>

            <label className="text-xs text-slate-400 flex justify-between">
              <span>Height</span>
              <span className="text-amber-400 font-mono">{hover.height.toFixed(2)}u</span>
            </label>
            <input
              type="range"
              min={0}
              max={4}
              step={0.05}
              value={hover.height}
              onChange={(e) => setHover({ height: parseFloat(e.target.value) })}
              className="w-full h-1.5 bg-slate-700 rounded-full appearance-none cursor-pointer
                [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3
                [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-amber-400"
            />

            <label className="text-xs text-slate-400 flex justify-between">
              <span>Float bob</span>
              <span className="text-amber-400 font-mono">
                {hover.bob === 0 ? "off" : hover.bob.toFixed(2)}
              </span>
            </label>
            <input
              type="range"
              min={0}
              max={0.5}
              step={0.01}
              value={hover.bob}
              onChange={(e) => setHover({ bob: parseFloat(e.target.value) })}
              className="w-full h-1.5 bg-slate-700 rounded-full appearance-none cursor-pointer
                [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3
                [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-amber-400"
            />

            <button
              onClick={() => setHover({ spin: !hover.spin })}
              className={`mt-0.5 py-1.5 rounded text-xs font-medium transition-colors ${
                hover.spin
                  ? "bg-amber-600 text-white hover:bg-amber-500"
                  : "bg-slate-700 text-slate-400 hover:text-white"
              }`}
            >
              Slow Spin {hover.spin ? "On" : "Off"}
            </button>
            <span className="text-[10px] text-slate-600 leading-tight">
              Visual-only levitation. Lifts the character off the ground with an
              optional float bob &amp; slow spin. Dropped while ragdolling.
            </span>
          </div>

          {/* ── Face expressions ────────────────────────────────────── */}
          <div className="flex flex-col gap-1.5 border-t border-slate-700/60 pt-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                Face
              </span>
              <button
                onClick={() => setFaceOverlayEnabled(!faceOverlayEnabled)}
                className={`px-2 py-0.5 rounded text-[10px] font-semibold transition-colors ${
                  faceOverlayEnabled
                    ? "bg-amber-600 text-white hover:bg-amber-500"
                    : "bg-slate-700 text-slate-400 hover:text-white"
                }`}
              >
                {faceOverlayEnabled ? "On" : "Off"}
              </button>
            </div>

            {faceOverlayEnabled && (
              <>
                <div className="grid grid-cols-4 gap-1.5">
                  {(["neutral", "talk", "hurt", "excited"] as const).map((e) => (
                    <button
                      key={e}
                      onClick={() => setFaceExpression(e)}
                      className={`py-1.5 rounded text-[11px] font-medium capitalize transition-colors ${
                        faceExpression === e
                          ? "bg-amber-600 text-white"
                          : "bg-slate-700 text-slate-400 hover:text-white"
                      }`}
                    >
                      {e}
                    </button>
                  ))}
                </div>

                <label className="flex items-center justify-between gap-2 text-[10px] text-slate-400">
                  <span className="w-14">Height</span>
                  <input
                    type="range" min={-1} max={1} step={0.01}
                    value={faceOffsetY}
                    onChange={(ev) => setFaceOffsetY(parseFloat(ev.target.value))}
                    className="flex-1 accent-amber-500"
                  />
                </label>
                <label className="flex items-center justify-between gap-2 text-[10px] text-slate-400">
                  <span className="w-14">Forward</span>
                  <input
                    type="range" min={0} max={1.5} step={0.01}
                    value={faceOffsetZ}
                    onChange={(ev) => setFaceOffsetZ(parseFloat(ev.target.value))}
                    className="flex-1 accent-amber-500"
                  />
                </label>
                <label className="flex items-center justify-between gap-2 text-[10px] text-slate-400">
                  <span className="w-14">Size</span>
                  <input
                    type="range" min={0.2} max={1.5} step={0.01}
                    value={faceScale}
                    onChange={(ev) => setFaceScale(parseFloat(ev.target.value))}
                    className="flex-1 accent-amber-500"
                  />
                </label>
                <label className="flex items-center justify-between gap-2 text-[10px] text-slate-400">
                  <span className="w-14">Yaw</span>
                  <input
                    type="range" min={-0.8} max={0.8} step={0.01}
                    value={faceYaw}
                    onChange={(ev) => setFaceYaw(parseFloat(ev.target.value))}
                    className="flex-1 accent-amber-500"
                  />
                </label>
                <label className="flex items-center justify-between gap-2 text-[10px] text-slate-400">
                  <span className="w-14">Pitch</span>
                  <input
                    type="range" min={-0.8} max={0.8} step={0.01}
                    value={facePitch}
                    onChange={(ev) => setFacePitch(parseFloat(ev.target.value))}
                    className="flex-1 accent-amber-500"
                  />
                </label>
                <div className="text-[10px] text-slate-600 leading-tight">
                  Painted onto the head — it turns with the face. Use
                  Height/Forward/Size + Yaw/Pitch to align it over the painted
                  features. Talk flaps the mouth; neutral blinks.
                </div>
              </>
            )}
          </div>

          {/* ── Skin colour picker ──────────────────────────────────── */}
          {palette.length > 0 && (
            <div className="flex flex-col gap-1.5 border-t border-slate-700/60 pt-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                  Skin
                </span>
                {selectedSkinTint && (
                  <button
                    onClick={() => setSkinTint(null)}
                    className="text-[10px] text-slate-500 hover:text-slate-300 transition-colors"
                  >
                    Reset
                  </button>
                )}
              </div>

              <div className="grid grid-cols-5 gap-1.5">
                {palette.map((entry) => {
                  const isActive = selectedSkinTint === entry.hex;
                  return (
                    <button
                      key={entry.hex}
                      title={entry.label}
                      onClick={() => setSkinTint(isActive ? null : entry.hex)}
                      className={`relative rounded aspect-square transition-all ${
                        isActive
                          ? "ring-2 ring-amber-400 ring-offset-1 ring-offset-slate-900 scale-110"
                          : "hover:scale-105 hover:ring-1 hover:ring-slate-500 hover:ring-offset-1 hover:ring-offset-slate-900"
                      }`}
                      style={{ backgroundColor: entry.hex }}
                    >
                      {isActive && (
                        <span className="absolute inset-0 flex items-center justify-center drop-shadow">
                          <Check size={12} strokeWidth={3} className="text-white" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {selectedSkinTint && (
                <div className="flex items-center gap-1.5">
                  <div
                    className="w-3 h-3 rounded-full border border-slate-600 flex-shrink-0"
                    style={{ backgroundColor: selectedSkinTint }}
                  />
                  <span className="text-[10px] text-slate-400">
                    {palette.find((e) => e.hex === selectedSkinTint)?.label ?? selectedSkinTint}
                  </span>
                </div>
              )}

              <div className="text-[10px] text-slate-600 leading-tight">
                Remaps skin-tone pixels on head &amp; arms only.
              </div>
            </div>
          )}

          <div className="text-xs text-slate-600 border-t border-slate-700 pt-2">
            <div className="font-semibold text-slate-500 mb-1">Camera Controls</div>
            <div className="space-y-0.5">
              <div>Left drag — orbit</div>
              <div>Right drag — pan</div>
              <div>Scroll — zoom</div>
            </div>
          </div>
        </>
      )}

      {section === "bones" && (
        <>
          <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">
            Bone Hierarchy
          </div>
          <SkeletonTree />
        </>
      )}
    </div>
  );
}
