import { useSkillEffects } from "../../hooks/useSkillEffects";

// Placeholder VFX surface. Shows a brief centered flash for the last fired
// skill. A real ability system would replace this with in-scene particles /
// projectiles by subscribing to the same useSkillEffects store.
export function SkillEffectOverlay() {
  const active = useSkillEffects((s) => s.active);
  if (!active) return null;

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
      </div>
    </div>
  );
}
