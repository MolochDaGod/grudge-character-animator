import { Dog, PawPrint, Rabbit, type LucideIcon, X } from "lucide-react";
import { usePanelStore } from "@/state/panelStore";
import { usePetStore } from "./petStore";
import { PET_CATALOG, PET_IDS, type PetId } from "./pets";

// Explicit lucide map for the icon names used by PET_CATALOG (avoids a dynamic
// any-typed lookup over the whole icon set).
const ICONS: Record<string, LucideIcon> = {
  Dog,
  PawPrint,
  Rabbit,
};

function PetIcon({ name, className }: { name: string; className?: string }) {
  const Cmp = ICONS[name] ?? PawPrint;
  return <Cmp className={className} />;
}

/**
 * Ranger beast-companion HUD: summon Dire Wolf / Great Ape / War Kangaroo to
 * follow the hero, or dismiss the active pet. The ranger's class signature —
 * the analogue of the worge grimoire (FormHud). Click-driven so it never
 * collides with /world's reserved Digit1-5 skill slots or Shift-sprint.
 *
 * Gated to the ranger loadout (selectedLoadout): the companion is the "Nimble
 * Fingers" payoff, so it only appears when playing a ranger.
 */
export function CompanionHud() {
  const selectedLoadout = usePanelStore((s) => s.selectedLoadout);
  const open = usePetStore((s) => s.companionOpen);
  const toggleCompanion = usePetStore((s) => s.toggleCompanion);
  const selectedPetId = usePetStore((s) => s.selectedPetId);
  const unlockedPets = usePetStore((s) => s.unlockedPets);
  const setPet = usePetStore((s) => s.setPet);

  const isRanger =
    selectedLoadout.kind === "class" && selectedLoadout.classId === "ranger";
  if (!isRanger) return null;

  const slots = PET_IDS.filter((id) => unlockedPets.includes(id));

  return (
    <div className="pointer-events-none absolute bottom-44 left-1/2 z-40 flex -translate-x-1/2 flex-col items-center gap-2">
      <div className="pointer-events-auto flex items-center gap-1.5 rounded-lg border border-white/10 bg-black/55 p-1.5 backdrop-blur">
        <button
          type="button"
          onClick={toggleCompanion}
          title="Beast Companion — Nimble Fingers"
          className={
            "flex h-9 items-center gap-1.5 rounded-md border px-2.5 text-xs font-semibold transition-colors " +
            (open
              ? "border-emerald-400/50 bg-emerald-500/25 text-emerald-100"
              : "border-white/15 bg-black/50 text-white/80 hover:bg-white/15")
          }
        >
          <PawPrint className="h-4 w-4" />
          Companion
        </button>

        {open && (
          <>
            <div className="mx-0.5 h-7 w-px bg-white/10" />
            {slots.map((id: PetId) => {
              const cfg = PET_CATALOG[id];
              const active = selectedPetId === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPet(active ? null : id)}
                  title={`${cfg.label} — ${cfg.blurb}`}
                  className="flex h-9 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors"
                  style={
                    active
                      ? {
                          background: cfg.accent,
                          color: "#0c130c",
                          borderColor: cfg.accent,
                          boxShadow: `0 0 10px ${cfg.accent}88`,
                        }
                      : {
                          background: "rgba(255,255,255,0.08)",
                          color: "rgba(255,255,255,0.82)",
                          borderColor: "rgba(255,255,255,0.15)",
                        }
                  }
                >
                  <PetIcon name={cfg.icon} className="h-3.5 w-3.5" />
                  {cfg.label}
                </button>
              );
            })}
            {selectedPetId && (
              <button
                type="button"
                onClick={() => setPet(null)}
                title="Dismiss companion"
                className="flex h-9 items-center gap-1 rounded-md border border-white/15 bg-black/50 px-2.5 text-xs font-medium text-white/80 transition-colors hover:bg-white/15"
              >
                <X className="h-3.5 w-3.5" />
                Dismiss
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
