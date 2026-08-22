import { useSkillEffects } from "../../hooks/useSkillEffects";

/**
 * HUD tell for the last fired skill. In-scene burst + ground ring live on
 * SkillVfxBurst (same store). Timing matches the skill CD/duration window.
 */
export function SkillEffectOverlay() {
  const active = useSkillEffects((s) => s.active);
  if (!active) return null;

  const aoe = active.stats?.AoE;
  return (
    <div className="pointer-events-none absolute top-20 left-1/2 -translate-x-1/2 z-10">
      <div
        key={active.id}
        className="flex items-center gap-2 px-3 py-1.5 rounded-full border backdrop-blur-sm grudge-skill-pop"
        style={{
          color: active.color,
          borderColor: `${active.color}44`,
          background: `${active.color}18`,
          boxShadow: `0 0 20px ${active.color}33`,
        }}
      >
        <span className="text-lg leading-none">{active.glyph}</span>
        <span className="font-display text-sm font-bold tracking-wide">{active.skillName}</span>
        <span className="text-[10px] uppercase tracking-wider opacity-70">
          {aoe ? "ground" : "cast"}
        </span>
      </div>
    </div>
  );
}
