import { useSkillEffects } from "../../hooks/useSkillEffects";

// Placeholder VFX surface. Shows a brief centered flash for the last fired
// skill. A real ability system would replace this with in-scene particles /
// projectiles by subscribing to the same useSkillEffects store.
export function SkillEffectOverlay() {
  const active = useSkillEffects((s) => s.active);
  if (!active) return null;

  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-10">
      <div
        key={active.id}
        className="flex flex-col items-center gap-2 grudge-skill-pop"
        style={{ color: active.color }}
      >
        <div
          className="w-24 h-24 rounded-full flex items-center justify-center text-5xl"
          style={{
            background: `radial-gradient(circle, ${active.color}55, transparent 70%)`,
            textShadow: `0 0 24px ${active.color}`,
          }}
        >
          {active.glyph}
        </div>
        <div
          className="font-display font-bold text-xl tracking-wide"
          style={{ textShadow: `0 0 16px ${active.color}` }}
        >
          {active.skillName}
        </div>
        <div className="text-[10px] uppercase tracking-[0.3em] text-amber-100/70">
          placeholder effect
        </div>
      </div>
    </div>
  );
}
