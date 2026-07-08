import { Crosshair } from "lucide-react";
import { WeaponPanel } from "../viewer/WeaponPanel";

/**
 * Production weapon grip + aim tuner — viewer WeaponPanel implements the same
 * attach offsets, stow placement, and combat markers as arpg WeaponTuner,
 * persisted per-weapon in localStorage and CharacterProject export.
 */
export function WeaponTunerPanel() {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2 rounded border border-orange-500/20 bg-orange-950/15 px-2 py-1.5">
        <Crosshair size={14} className="text-orange-400" />
        <div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-orange-200/80">
            Weapon Tuner
          </div>
          <div className="text-[9px] text-slate-500">
            Grip offsets · stow · damage tip/edge · aim target
          </div>
        </div>
      </div>
      <WeaponPanel />
    </div>
  );
}