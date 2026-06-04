import { useGrudgeStore } from "../../hooks/useGrudgeStore";
import { useSkillBindings } from "../../hooks/useSkillBindings";
import { fireBoundSkill } from "../../hooks/useSkillHotkeys";
import { getClass, findSkillInClass } from "../../types/grudgeClasses";
import { formatKeyCode, formatPadButton } from "../../types/animLibrary";

// Bottom-left overlay mirroring the bound skill hotkeys. Shows every skill of
// the active class that has a keyboard key or controller button assigned; click
// to fire (same path as the hotkey/gamepad listener).
export function SkillHotbar() {
  const classId = useGrudgeStore((s) => s.classId);
  const byClass = useSkillBindings((s) => s.byClass);
  const cls = classId ? getClass(classId) ?? null : null;
  if (!cls || !classId) return null;

  const binds = byClass[classId] ?? {};
  const bound = Object.entries(binds).filter(([, b]) => b.key || b.pad != null);
  if (bound.length === 0) return null;

  return (
    <div className="absolute bottom-3 left-3 flex items-end gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900/80 backdrop-blur border border-amber-500/25 shadow-lg z-10">
      {bound.map(([name, b]) => {
        const found = findSkillInClass(cls, name);
        if (!found) return null;
        const { skill } = found;
        return (
          <button
            key={name}
            onClick={() => fireBoundSkill(name)}
            title={`${name}${b.key ? ` — ${formatKeyCode(b.key)}` : ""}${b.pad != null ? ` / 🎮 ${formatPadButton(b.pad)}` : ""}`}
            className="flex flex-col items-center justify-between w-12 h-14 rounded-lg border bg-slate-800/70 border-amber-500/20
                       hover:border-amber-400/70 active:scale-95 transition-all p-1"
          >
            <span
              className="w-6 h-6 rounded flex items-center justify-center text-sm overflow-hidden ring-1"
              style={{ color: cls.color, borderColor: cls.color }}
            >
              {skill.icon ? (
                <img src={skill.icon} alt="" className="w-full h-full object-contain" />
              ) : (
                skill.i
              )}
            </span>
            <span className="flex items-center gap-0.5 leading-none">
              {b.key && (
                <span className="text-[9px] font-mono font-bold text-amber-200">{formatKeyCode(b.key)}</span>
              )}
              {b.pad != null && (
                <span className="text-[8px] font-mono text-emerald-300">{formatPadButton(b.pad)}</span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}
