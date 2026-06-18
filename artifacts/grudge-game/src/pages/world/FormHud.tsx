import {
  Anchor,
  ArrowUp,
  Axe,
  Bone,
  Crosshair,
  Droplet,
  Droplets,
  Feather,
  Flame,
  Footprints,
  Gauge,
  Hammer,
  HeartPulse,
  type LucideIcon,
  Megaphone,
  Mountain,
  PawPrint,
  Shield,
  ShieldHalf,
  Sparkles,
  Swords,
  Wind,
  X,
  Zap,
} from "lucide-react";
import { useFormStore } from "./formStore";
import {
  FORM_CATALOG,
  FORM_IDS,
  ROLE_LABEL,
  type FormId,
} from "./forms";

// Explicit lucide map for the icon names used by FORM_CATALOG abilities/passives
// (avoids a dynamic any-typed lookup over the whole icon set).
const ICONS: Record<string, LucideIcon> = {
  Anchor,
  ArrowUp,
  Axe,
  Bone,
  Crosshair,
  Droplet,
  Droplets,
  Feather,
  Flame,
  Footprints,
  Gauge,
  Hammer,
  HeartPulse,
  Megaphone,
  Mountain,
  Shield,
  ShieldHalf,
  Swords,
  Wind,
  Zap,
};

function AbilityIcon({ name, className }: { name: string; className?: string }) {
  const Cmp = ICONS[name] ?? Sparkles;
  return <Cmp className={className} />;
}

/**
 * Worge shapeshifting HUD ("grimoire"): transform into Bear / Boar / Goat,
 * revert to the humanoid, and fire the active form's abilities. Click-driven so
 * it never collides with /world's reserved Digit1-5 skill slots or Shift-sprint.
 * Reflects the persisted form-slot loadout from the form store.
 */
export function FormHud() {
  const open = useFormStore((s) => s.grimoireOpen);
  const toggleGrimoire = useFormStore((s) => s.toggleGrimoire);
  const currentFormId = useFormStore((s) => s.currentFormId);
  const unlockedForms = useFormStore((s) => s.unlockedForms);
  const setForm = useFormStore((s) => s.setForm);
  const fireFormAbility = useFormStore((s) => s.fireFormAbility);
  const armorStacks = useFormStore((s) => s.armorStacks);

  const activeForm = currentFormId ? FORM_CATALOG[currentFormId] : null;
  const slots = FORM_IDS.filter((id) => unlockedForms.includes(id));

  return (
    <div className="pointer-events-none absolute bottom-44 left-1/2 z-40 flex -translate-x-1/2 flex-col items-center gap-2">
      {/* Active form ability bar (only while transformed). */}
      {open && activeForm && (
        <div className="pointer-events-auto flex gap-1.5 rounded-lg border border-white/10 bg-black/55 p-1.5 backdrop-blur">
          {activeForm.abilities.map((a) => (
            <button
              key={a.key}
              type="button"
              onClick={() => fireFormAbility(a.key)}
              title={`${a.name} — ${a.desc}`}
              className="group relative flex h-12 w-12 flex-col items-center justify-center rounded-md border border-white/15 bg-black/50 text-white/85 transition-colors hover:bg-white/15 active:bg-amber-500/40"
            >
              <AbilityIcon name={a.icon} className="h-5 w-5" />
              <span className="mt-0.5 text-[8px] font-semibold uppercase tracking-wide text-white/55">
                {a.name}
              </span>
              {a.key === 3 && activeForm.id === "bear" && armorStacks > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-amber-500 text-[9px] font-bold text-black">
                  {armorStacks}
                </span>
              )}
            </button>
          ))}
        </div>
      )}

      {/* Grimoire toggle + transform row. */}
      <div className="pointer-events-auto flex items-center gap-1.5 rounded-lg border border-white/10 bg-black/55 p-1.5 backdrop-blur">
        <button
          type="button"
          onClick={toggleGrimoire}
          title="Worge Grimoire — shapeshifting"
          className={
            "flex h-9 items-center gap-1.5 rounded-md border px-2.5 text-xs font-semibold transition-colors " +
            (open
              ? "border-amber-400/50 bg-amber-500/25 text-amber-100"
              : "border-white/15 bg-black/50 text-white/80 hover:bg-white/15")
          }
        >
          <PawPrint className="h-4 w-4" />
          Forms
        </button>

        {open && (
          <>
            <div className="mx-0.5 h-7 w-px bg-white/10" />
            {slots.map((id: FormId) => {
              const cfg = FORM_CATALOG[id];
              const active = currentFormId === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setForm(active ? null : id)}
                  title={`${cfg.label} · ${ROLE_LABEL[cfg.role]} — ${cfg.blurb}`}
                  className="flex h-9 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors"
                  style={
                    active
                      ? {
                          background: cfg.accent,
                          color: "#1a1208",
                          borderColor: cfg.accent,
                          boxShadow: `0 0 10px ${cfg.accent}88`,
                        }
                      : {
                          background: "rgba(255,255,255,0.08)",
                          color: "rgba(255,255,255,0.82)",
                          borderColor: cfg.legendary
                            ? "rgba(212,175,55,0.6)"
                            : "rgba(255,255,255,0.15)",
                        }
                  }
                >
                  {cfg.legendary && (
                    <Sparkles
                      className="h-3.5 w-3.5"
                      style={{ color: active ? "#1a1208" : "#d4af37" }}
                    />
                  )}
                  {cfg.label}
                </button>
              );
            })}
            {currentFormId && (
              <button
                type="button"
                onClick={() => setForm(null)}
                title="Revert to humanoid"
                className="flex h-9 items-center gap-1 rounded-md border border-white/15 bg-black/50 px-2.5 text-xs font-medium text-white/80 transition-colors hover:bg-white/15"
              >
                <X className="h-3.5 w-3.5" />
                Revert
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
