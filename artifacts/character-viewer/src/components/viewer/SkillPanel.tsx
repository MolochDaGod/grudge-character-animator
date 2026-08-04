import { useLocation } from "wouter";
import { Swords, Play } from "lucide-react";
import { useGrudgeStore } from "../../hooks/useGrudgeStore";
import { useSkillEffects } from "../../hooks/useSkillEffects";
import { getClass } from "../../types/grudgeClasses";

// Trigger bench for the picked skills of the current grudge build. Each button
// fires a labeled placeholder effect via the useSkillEffects hook layer.
export function SkillPanel() {
  const [, navigate] = useLocation();
  const { classId, grudgeId, picksFor } = useGrudgeStore();
  const fire = useSkillEffects((s) => s.fire);
  const cls = classId ? getClass(classId) ?? null : null;

  if (!cls) {
    return (
      <div className="flex flex-col gap-3 text-center py-6">
        <div className="flex justify-center text-amber-200"><Swords size={30} /></div>
        <div className="text-[12px] text-slate-400 leading-relaxed">
          No GRUDGE build loaded. Pick a race, class & skills in the Foundry to arm your skill bench.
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

  const classPicks = picksFor(cls.id);

  return (
    <div className="flex flex-col gap-3">
      <div>
        <div className="font-display text-sm font-bold" style={{ color: cls.color }}>{cls.name}</div>
        {grudgeId && <div className="font-mono text-[9px] text-amber-200/60">{grudgeId}</div>}
        <div className="text-[10px] text-slate-500">Tap a skill to fire a placeholder effect.</div>
      </div>

      <div className="flex flex-col gap-3">
        {cls.tiers.map((tier) => {
          const chosen = tier.auto ? tier.skills.map((s) => s.n) : (classPicks[tier.lvl] ?? []);
          if (chosen.length === 0) return null;
          const skills = tier.skills.filter((s) => chosen.includes(s.n));
          return (
            <div key={tier.lvl} className="flex flex-col gap-1.5">
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-[9px] px-1 py-0.5 rounded bg-amber-500/15 text-amber-200">L{tier.lvl}</span>
                <span className="text-[10px] uppercase tracking-wider text-slate-500">{tier.auto ? "passive" : tier.label}</span>
              </div>
              {skills.map((skill) => (
                <button
                  key={skill.n}
                  onClick={() => fire(skill, { classId: cls.id, tier: tier.lvl, color: cls.color })}
                  className="group flex items-center gap-2 rounded-md border border-amber-500/15 bg-slate-900/50 p-1.5 text-left
                             hover:border-amber-400/50 hover:bg-slate-900/80 active:scale-[0.98] transition-all"
                >
                  <span
                    className="w-7 h-7 flex-shrink-0 rounded flex items-center justify-center text-sm ring-1"
                    style={{ color: cls.color, borderColor: cls.color, boxShadow: `inset 0 0 6px ${cls.color}44` }}
                  >
                    {skill.i}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-[11px] font-bold text-amber-100 truncate">{skill.n}</span>
                    <span className="block text-[9px] text-slate-500 truncate">{skill.d}</span>
                  </span>
                  <span className="text-amber-300/0 group-hover:text-amber-300/80 transition"><Play size={12} /></span>
                </button>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}
