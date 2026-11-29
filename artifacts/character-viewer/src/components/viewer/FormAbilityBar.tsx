import {
  Axe,
  Megaphone,
  Shield,
  ShieldHalf,
  HeartPulse,
  Anchor,
  Crosshair,
  Swords,
  Zap,
  Wind,
  Droplets,
  Droplet,
  Bone,
  Flame,
  ArrowUp,
  Mountain,
  Hammer,
  Footprints,
  Gauge,
  Feather,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { useCharacterStore } from "../../hooks/useCharacterStore";
import { FORM_CATALOG, ROLE_LABEL } from "../../types/forms";

// lucide name (the `icon` data field on each ability/passive) → component. The
// data carries a string so art PNGs can swap in later without code changes.
const ICONS: Record<string, LucideIcon> = {
  Axe,
  Megaphone,
  Shield,
  ShieldHalf,
  HeartPulse,
  Anchor,
  Crosshair,
  Swords,
  Zap,
  Wind,
  Droplets,
  Droplet,
  Bone,
  Flame,
  ArrowUp,
  Mountain,
  Hammer,
  Footprints,
  Gauge,
  Feather,
  Sparkles,
};

function Icon({ name, size = 18 }: { name: string; size?: number }) {
  const Cmp = ICONS[name] ?? Sparkles;
  return <Cmp size={size} />;
}

/**
 * Bottom-centre HUD shown only while a worge animal form is active (and not
 * mid-transform). Renders the form's 5 abilities as keyed buttons (icon + hotkey
 * + name, fires the clip + VFX via fireFormAbility), the bear's live Iron Hide
 * armour pips, and the form's passive perks.
 */
export function FormAbilityBar() {
  const currentFormId = useCharacterStore((s) => s.currentFormId);
  const transformPhase = useCharacterStore((s) => s.transformPhase);
  const armorStacks = useCharacterStore((s) => s.armorStacks);
  const fireFormAbility = useCharacterStore((s) => s.fireFormAbility);

  if (!currentFormId || transformPhase !== "idle") return null;
  const cfg = FORM_CATALOG[currentFormId];
  const isBear = currentFormId === "bear";

  return (
    <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-2">
      {/* Passives row. */}
      <div className="pointer-events-auto flex items-center gap-1.5">
        {cfg.passives.map((p) => (
          <div
            key={p.name}
            title={`${p.name} — ${p.desc}`}
            className="flex items-center gap-1 rounded border border-amber-500/25 bg-slate-950/75 px-2 py-1 backdrop-blur-sm"
            style={{ color: cfg.accent }}
          >
            <Icon name={p.icon} size={12} />
            <span className="text-[9px] font-semibold uppercase tracking-wider text-slate-300">
              {p.name}
            </span>
          </div>
        ))}
      </div>

      {/* Ability bar. */}
      <div className="pointer-events-auto flex items-end gap-1.5 rounded-lg border border-amber-500/25 bg-slate-950/80 px-2.5 py-2 backdrop-blur-sm">
        <div className="mr-1 flex flex-col items-start leading-none">
          <span
            className="text-xs font-display font-bold"
            style={{ color: cfg.accent }}
          >
            {cfg.label}
          </span>
          <span className="text-[8px] uppercase tracking-wider text-slate-500">
            {ROLE_LABEL[cfg.role]}
          </span>
          {isBear && (
            <div className="mt-1 flex items-center gap-0.5" title={`Iron Hide ×${armorStacks}`}>
              {[0, 1, 2, 3, 4].map((i) => (
                <span
                  key={i}
                  className="h-1.5 w-1.5 rounded-full"
                  style={{
                    backgroundColor:
                      i < armorStacks ? cfg.accent : "rgba(148,163,184,0.25)",
                  }}
                />
              ))}
            </div>
          )}
        </div>

        {cfg.abilities.map((a) => (
          <button
            key={a.key}
            type="button"
            onClick={() => fireFormAbility(a.key)}
            title={`${a.name} — ${a.desc}`}
            className="group relative flex h-12 w-12 flex-col items-center justify-center rounded-md border border-amber-500/30 bg-slate-900/80 text-slate-200 transition-colors hover:border-amber-400/70 hover:bg-slate-800/90"
          >
            <span
              className="absolute top-0.5 left-1 text-[9px] font-bold leading-none text-amber-300/80"
            >
              {a.key}
            </span>
            <span style={{ color: cfg.accent }}>
              <Icon name={a.icon} size={20} />
            </span>
            <span className="mt-0.5 max-w-[44px] truncate text-[7px] uppercase tracking-wide text-slate-400">
              {a.name}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
