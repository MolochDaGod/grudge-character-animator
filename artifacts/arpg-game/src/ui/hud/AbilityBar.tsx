import { useSyncExternalStore } from "react";
import { Zap } from "lucide-react";
import {
  activeAbilities,
  getAbilityVersion,
  getCooldownLeft,
  subscribeAbilities,
  triggerAbility,
  type AbilityId,
} from "../abilityStore";

export function AbilityBar({ ready }: { ready: boolean }) {
  useSyncExternalStore(subscribeAbilities, getAbilityVersion, getAbilityVersion);

  if (!ready) return null;
  const list = activeAbilities();

  return (
    <div className="arpg-panel arpg-ability-bar arpg-hud-interactive">
      {list.map((a) => {
        const cd = getCooldownLeft(a.id);
        const pct = cd > 0 ? Math.min(1, cd / a.cooldown) : 0;
        return (
          <button
            key={a.id}
            type="button"
            className={`arpg-ability-slot ${cd > 0 ? "arpg-ability-slot-cd" : ""}`}
            style={{ "--ability-color": a.color } as React.CSSProperties}
            title={`${a.label} (${a.key})`}
            disabled={cd > 0}
            onClick={() => triggerAbility(a.id)}
          >
            <span className="arpg-ability-key">{a.key}</span>
            <Zap size={14} color={a.color} />
            <span className="arpg-ability-label">{a.label}</span>
            {pct > 0 && (
              <span
                className="arpg-ability-cd-overlay"
                style={{ transform: `scaleY(${pct})` }}
              />
            )}
            {cd > 0 && (
              <span className="arpg-ability-cd-text">{cd.toFixed(1)}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/** Keyboard hook — call from HudShell once. */
export function bindAbilityKeys(
  enabled: boolean,
  onKey: (id: AbilityId) => void,
): () => void {
  const handler = (e: KeyboardEvent) => {
    if (!enabled) return;
    if (document.activeElement?.tagName === "INPUT") return;
    const idx = ["1", "2", "3", "4", "5"].indexOf(e.key);
    if (idx < 0) return;
    e.preventDefault();
    const id = activeAbilities()[idx]?.id;
    if (id && triggerAbility(id)) onKey(id);
  };
  window.addEventListener("keydown", handler);
  return () => window.removeEventListener("keydown", handler);
}