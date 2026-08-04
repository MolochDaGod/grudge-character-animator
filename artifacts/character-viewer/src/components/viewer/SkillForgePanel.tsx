import { useEffect, useMemo, useState } from "react";
import { useLocation } from "wouter";
import { Keyboard, Gamepad2, Play, X, Sparkle, Zap } from "lucide-react";
import { useGrudgeStore } from "../../hooks/useGrudgeStore";
import { useCharacterStore } from "../../hooks/useCharacterStore";
import { useSkillBindings } from "../../hooks/useSkillBindings";
import { fireBoundSkill } from "../../hooks/useSkillHotkeys";
import { getClass } from "../../types/grudgeClasses";
import { buildAnimGroups, formatKeyCode, formatPadButton } from "../../types/animLibrary";
import type { SkillDef } from "../../types/grudgeClasses";

type Capture = { type: "key" | "pad"; skill: string } | null;

// The "creation setup": author an animation + keyboard hotkey + game-controller
// button for every GRUDGE class skill, then test-fire it in the scene.
export function SkillForgePanel() {
  const [, navigate] = useLocation();
  const classId = useGrudgeStore((s) => s.classId);
  const picksFor = useGrudgeStore((s) => s.picksFor);
  const activeWeapon = useCharacterStore((s) => s.activeWeapon);

  const byClass = useSkillBindings((s) => s.byClass);
  const { bindingFor, setAnim, setKey, setPad, setHoverCast } = useSkillBindings();

  const [capture, setCapture] = useState<Capture>(null);
  const [padConnected, setPadConnected] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const cls = classId ? getClass(classId) ?? null : null;
  const animGroups = useMemo(() => buildAnimGroups(activeWeapon), [activeWeapon]);

  // gamepad connection indicator
  useEffect(() => {
    if (typeof navigator === "undefined" || !navigator.getGamepads) return;
    const id = window.setInterval(() => {
      const pads = navigator.getGamepads();
      setPadConnected(Array.from(pads).some((p) => p));
    }, 600);
    return () => window.clearInterval(id);
  }, []);

  // keyboard capture: next key (Escape cancels) becomes the skill's hotkey
  useEffect(() => {
    if (!capture || capture.type !== "key" || !classId) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === "Escape") {
        setCapture(null);
        return;
      }
      // Digit/Numpad 1-9 are reserved by the emote hotkeys — refuse them so the
      // two global listeners never fight over the same key.
      if (/^(?:Numpad|Digit)[1-9]$/.test(e.code)) {
        setNotice(`${formatKeyCode(e.code)} is reserved for emotes — choose another key.`);
        setCapture(null);
        return;
      }
      setNotice(null);
      setKey(classId, capture.skill, e.code);
      setCapture(null);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [capture, classId, setKey]);

  // gamepad capture: next pressed button (Escape cancels) becomes the binding
  useEffect(() => {
    if (!capture || capture.type !== "pad" || !classId) return;
    if (typeof navigator === "undefined" || !navigator.getGamepads) return;
    let raf = 0;
    let ready = false; // require a release-then-press edge, ignoring held buttons
    const onEsc = (e: KeyboardEvent) => {
      if (e.code === "Escape") setCapture(null);
    };
    const poll = () => {
      const gp = Array.from(navigator.getGamepads()).find((p) => p) ?? null;
      if (gp) {
        const idx = gp.buttons.findIndex((b) => b.pressed || b.value > 0.5);
        if (!ready) {
          if (idx < 0) ready = true;
        } else if (idx >= 0) {
          setPad(classId, capture.skill, idx);
          setCapture(null);
          return;
        }
      }
      raf = requestAnimationFrame(poll);
    };
    raf = requestAnimationFrame(poll);
    window.addEventListener("keydown", onEsc, true);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onEsc, true);
    };
  }, [capture, classId, setPad]);

  if (!cls || !classId) {
    return (
      <div className="flex flex-col gap-3 text-center py-6">
        <div className="flex justify-center text-amber-200"><Keyboard size={30} /></div>
        <div className="text-[12px] text-slate-400 leading-relaxed">
          No GRUDGE build loaded. Pick a race &amp; class in the Foundry to forge
          skill animations and hotkeys.
        </div>
        <button
          onClick={() => navigate("/foundry")}
          className="mx-auto px-3 py-1.5 rounded-md rpg-chip text-amber-100 text-[11px] font-display hover:brightness-125 transition"
        >
          Open Foundry →
        </button>
      </div>
    );
  }

  const chosenByTier = picksFor(cls.id);
  // touch byClass so the panel re-renders on any binding change
  void byClass;

  const autoFill = () => {
    const pool = animGroups.flatMap((g) => g.clips).filter((c) => c.loop === false);
    if (!pool.length) return;
    let i = 0;
    for (const tier of cls.tiers) {
      for (const sk of tier.skills) {
        if (!bindingFor(classId, sk.n).animFile) {
          setAnim(classId, sk.n, pool[i % pool.length].file);
          i++;
        }
      }
    }
  };

  const renderSkillRow = (skill: SkillDef, tierLvl: number, picked: boolean) => {
    const b = bindingFor(classId, skill.n);
    const capturingKey = capture?.type === "key" && capture.skill === skill.n;
    const capturingPad = capture?.type === "pad" && capture.skill === skill.n;
    return (
      <div
        key={skill.n}
        className="rounded-md border border-amber-500/15 bg-slate-900/50 p-2 flex flex-col gap-1.5"
      >
        <div className="flex items-center gap-2">
          <span
            className="w-6 h-6 flex-shrink-0 rounded flex items-center justify-center text-xs ring-1 overflow-hidden"
            style={{ color: cls.color, borderColor: cls.color, boxShadow: `inset 0 0 6px ${cls.color}44` }}
          >
            {skill.icon ? (
              <img src={skill.icon} alt="" className="w-full h-full object-contain" />
            ) : (
              skill.i
            )}
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-1">
              <span className="font-display text-[11px] font-bold text-amber-100 truncate">{skill.n}</span>
              {picked && (
                <span className="text-[8px] font-mono px-1 rounded bg-emerald-500/20 text-emerald-300">SET</span>
              )}
            </span>
            <span className="block text-[9px] text-slate-500">L{tierLvl}</span>
          </span>
          <button
            onClick={() => fireBoundSkill(skill.n)}
            title="Test fire"
            className="px-1.5 py-1 rounded bg-amber-500/15 text-amber-200 hover:bg-amber-500/30 transition"
          >
            <Play size={12} />
          </button>
        </div>

        {/* Animation picker */}
        <select
          value={b.animFile ?? ""}
          onChange={(e) => setAnim(classId, skill.n, e.target.value || null)}
          className="w-full text-[10px] bg-slate-800/80 border border-slate-700 text-slate-200 rounded px-1.5 py-1
                     focus:outline-none focus:border-amber-400 cursor-pointer"
        >
          <option value="">— no animation —</option>
          {animGroups.map((g) => (
            <optgroup key={g.id} label={g.label}>
              {g.clips.map((c) => (
                <option key={c.file} value={c.file}>
                  {c.name}
                </option>
              ))}
            </optgroup>
          ))}
        </select>

        {/* Hotkey + gamepad capture */}
        <div className="flex items-center gap-1">
          <button
            onClick={() => setCapture(capturingKey ? null : { type: "key", skill: skill.n })}
            className={`flex-1 text-[10px] px-1.5 py-1 rounded border transition font-mono ${
              capturingKey
                ? "border-amber-400 bg-amber-500/20 text-amber-100 animate-pulse"
                : "border-slate-700 bg-slate-800/60 text-slate-300 hover:border-amber-400/50"
            }`}
            title="Keyboard hotkey"
          >
            {capturingKey ? (
              "press key…"
            ) : (
              <span className="flex items-center justify-center gap-1"><Keyboard size={12} /> {formatKeyCode(b.key)}</span>
            )}
          </button>
          {b.key && !capturingKey && (
            <button
              onClick={() => setKey(classId, skill.n, null)}
              className="px-1 py-1 rounded text-slate-500 hover:text-red-400"
              title="Clear key"
            >
              <X size={12} />
            </button>
          )}
          <button
            onClick={() => setCapture(capturingPad ? null : { type: "pad", skill: skill.n })}
            className={`flex-1 text-[10px] px-1.5 py-1 rounded border transition font-mono ${
              capturingPad
                ? "border-emerald-400 bg-emerald-500/20 text-emerald-100 animate-pulse"
                : "border-slate-700 bg-slate-800/60 text-slate-300 hover:border-emerald-400/50"
            }`}
            title="Game controller button"
          >
            {capturingPad ? (
              "press btn…"
            ) : (
              <span className="flex items-center justify-center gap-1"><Gamepad2 size={12} /> {formatPadButton(b.pad)}</span>
            )}
          </button>
          {b.pad != null && !capturingPad && (
            <button
              onClick={() => setPad(classId, skill.n, null)}
              className="px-1 py-1 rounded text-slate-500 hover:text-red-400"
              title="Clear button"
            >
              <X size={12} />
            </button>
          )}
        </div>

        {/* Extended hover-cast (visual-only) */}
        <div className="flex flex-col gap-1 border-t border-slate-700/50 pt-1.5">
          <button
            onClick={() => setHoverCast(classId, skill.n, { hoverCast: !b.hoverCast })}
            className={`flex items-center justify-between text-[10px] px-1.5 py-1 rounded border transition ${
              b.hoverCast
                ? "border-violet-400/60 bg-violet-500/15 text-violet-100"
                : "border-slate-700 bg-slate-800/60 text-slate-400 hover:border-violet-400/40"
            }`}
            title="Lift + stretch the cast clip, then settle to the ground"
          >
            <span className="flex items-center gap-1"><Sparkle size={12} /> Hover cast</span>
            <span className="font-mono">{b.hoverCast ? "on" : "off"}</span>
          </button>

          {b.hoverCast && (
            <div className="flex flex-col gap-1 pl-0.5">
              <label className="flex items-center justify-between text-[9px] text-slate-400">
                <span>Lift</span>
                <span className="text-violet-300 font-mono">{b.hoverHeight.toFixed(1)}u</span>
              </label>
              <input
                type="range"
                min={0}
                max={4}
                step={0.1}
                value={b.hoverHeight}
                onChange={(e) =>
                  setHoverCast(classId, skill.n, { hoverHeight: parseFloat(e.target.value) })
                }
                className="w-full h-1 bg-slate-700 rounded-full appearance-none cursor-pointer
                  [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-2.5 [&::-webkit-slider-thumb]:h-2.5
                  [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-violet-400"
              />

              <label className="flex items-center justify-between text-[9px] text-slate-400">
                <span>Cast time</span>
                <span className="text-violet-300 font-mono">{b.castSeconds.toFixed(1)}s</span>
              </label>
              <input
                type="range"
                min={0.5}
                max={6}
                step={0.5}
                value={b.castSeconds}
                onChange={(e) =>
                  setHoverCast(classId, skill.n, { castSeconds: parseFloat(e.target.value) })
                }
                className="w-full h-1 bg-slate-700 rounded-full appearance-none cursor-pointer
                  [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-2.5 [&::-webkit-slider-thumb]:h-2.5
                  [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-violet-400"
              />

              <label className="flex items-center justify-between text-[9px] text-slate-400">
                <span>Clip slow</span>
                <span className="text-violet-300 font-mono">{b.castExtend.toFixed(1)}×</span>
              </label>
              <input
                type="range"
                min={1}
                max={5}
                step={0.5}
                value={b.castExtend}
                onChange={(e) =>
                  setHoverCast(classId, skill.n, { castExtend: parseFloat(e.target.value) })
                }
                className="w-full h-1 bg-slate-700 rounded-full appearance-none cursor-pointer
                  [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-2.5 [&::-webkit-slider-thumb]:h-2.5
                  [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-violet-400"
              />

              <label className="text-[9px] text-slate-500 mt-0.5">Follow-up attack (optional)</label>
              <select
                value={b.attackFile ?? ""}
                onChange={(e) =>
                  setHoverCast(classId, skill.n, { attackFile: e.target.value || null })
                }
                className="w-full text-[10px] bg-slate-800/80 border border-slate-700 text-slate-200 rounded px-1.5 py-1
                           focus:outline-none focus:border-violet-400 cursor-pointer"
              >
                <option value="">— none —</option>
                {animGroups.map((g) => (
                  <optgroup key={g.id} label={g.label}>
                    {g.clips.map((c) => (
                      <option key={c.file} value={c.file}>
                        {c.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-2.5">
      <div>
        <div className="flex items-center gap-2">
          <div className="font-display text-sm font-bold" style={{ color: cls.color }}>
            {cls.name}
          </div>
          <span
            className={`ml-auto inline-flex items-center gap-1 text-[9px] font-mono px-1.5 py-0.5 rounded ${
              padConnected ? "bg-emerald-500/20 text-emerald-300" : "bg-slate-700/60 text-slate-500"
            }`}
            title={padConnected ? "Gamepad connected" : "No gamepad detected"}
          >
            <Gamepad2 size={11} /> {padConnected ? "ready" : "none"}
          </span>
        </div>
        <p className="text-[10px] text-slate-500 leading-relaxed mt-0.5">
          Assign an animation, a keyboard key, and a controller button to each
          weapon skill. Pressing the key/button plays the animation and triggers
          the skill.
        </p>
      </div>

      <button
        onClick={autoFill}
        className="w-full py-1.5 rounded-md rpg-chip text-amber-100 text-[11px] font-display hover:brightness-125 transition"
      >
        <span className="flex items-center justify-center gap-1"><Zap size={14} /> Auto-fill animations from equipped weapon</span>
      </button>

      {notice && (
        <div className="text-[10px] text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded px-2 py-1">
          {notice}
        </div>
      )}

      <div className="flex flex-col gap-2.5">
        {cls.tiers.map((tier) => {
          const chosen = tier.auto ? tier.skills.map((s) => s.n) : chosenByTier[tier.lvl] ?? [];
          return (
            <div key={tier.lvl} className="flex flex-col gap-1.5">
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-[9px] px-1 py-0.5 rounded bg-amber-500/15 text-amber-200">
                  L{tier.lvl}
                </span>
                <span className="text-[10px] uppercase tracking-wider text-slate-500">
                  {tier.auto ? "passive" : tier.label}
                </span>
              </div>
              {tier.skills.map((skill) =>
                renderSkillRow(skill, tier.lvl, chosen.includes(skill.n)),
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
