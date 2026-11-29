import { Link2, Play, RotateCcw } from "lucide-react";
import { useEquippedWeaponSkills, weaponSkillIconUrl } from "../../hooks/useWeaponSkillHotkeys";
import { fireWeaponSkill } from "../../hooks/useWeaponSkillActions";
import { uiAssetUrl } from "../../config/assets";
import { useCharacterStore } from "../../hooks/useCharacterStore";
import { bakedClipUrl } from "@workspace/character-kit";
import type { AnimationClip } from "../../types/animations";
import {
  bakedRelFromAnimFile,
  setWeaponSkillClip,
  weaponSkillClipOverride,
} from "../../lib/weaponSkillClipOverrides";
import { useState } from "react";

const KEYS = ["1", "2", "3", "4", "5", "6"] as const;

/**
 * Canonical weapon-skill → hotbar map for the inspector.
 * Live bar is PlayHudStudio; this panel authors which clip fires on 1–6.
 * Does not invent a second skill tree.
 */
export function WeaponSkillBinder() {
  const skills = useEquippedWeaponSkills();
  const setCurrentAnim = useCharacterStore((s) => s.setCurrentAnim);
  const currentAnim = useCharacterStore((s) => s.currentAnim);
  const activeWeapon = useCharacterStore((s) => s.activeWeapon);
  const [, bump] = useState(0);

  if (skills.length === 0) {
    return (
      <p className="text-[10px] text-slate-500 leading-relaxed">
        Equip a Warlords weapon pack (Gear tab) and stay in combat stance. Skills come from
        ObjectStore / game-content <code className="text-amber-200/70">skillsForEquipped</code>
        — not a second class tree.
      </p>
    );
  }

  const preview = (baked: string, label: string) => {
    const clip: AnimationClip = {
      name: label,
      file: bakedClipUrl(baked),
      pack: "combat",
      category: "combat",
      loop: false,
    };
    setCurrentAnim(clip);
  };

  return (
    <div className="flex flex-col gap-2">
      <p className="text-[10px] text-slate-500 leading-relaxed">
        Pack <span className="font-mono text-amber-200/80">{activeWeapon}</span> · keys 1–6 fire
        the same clips as Casting /world. Attach the mixer’s current baked clip to a slot.
      </p>
      {skills.slice(0, 6).map((skill, i) => {
        const icon = weaponSkillIconUrl(skill);
        const attached = weaponSkillClipOverride(skill.id);
        return (
          <div
            key={skill.id}
            className="rounded border border-cyan-500/20 bg-slate-900/50 p-1.5 flex items-center gap-2"
          >
            <span className="font-mono text-[10px] w-4 text-cyan-300">{KEYS[i]}</span>
            <span className="w-7 h-7 rounded bg-slate-950/80 overflow-hidden ring-1 ring-cyan-500/30 flex items-center justify-center">
              {icon ? (
                <img src={uiAssetUrl(icon)} alt="" className="w-full h-full object-contain" />
              ) : (
                <span className="text-[9px] text-cyan-200">WS</span>
              )}
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-semibold text-amber-100 truncate">{skill.label}</div>
              <div className="text-[9px] font-mono text-slate-500 truncate">
                {skill.animKey}
                {` · ${attached ?? skill.baked ?? "no bake"}`}
              </div>
            </div>
            <button
              type="button"
              title="Attach current mixer clip"
              onClick={() => {
                const rel = bakedRelFromAnimFile(currentAnim.file);
                if (!rel) return;
                setWeaponSkillClip(skill.id, rel);
                bump((n) => n + 1);
              }}
              className="p-1 rounded text-slate-400 hover:text-amber-200"
            >
              <Link2 className="w-3 h-3" />
            </button>
            {attached && (
              <button
                type="button"
                title="Clear attached clip"
                onClick={() => {
                  setWeaponSkillClip(skill.id, null);
                  bump((n) => n + 1);
                }}
                className="p-1 rounded text-slate-500 hover:text-rose-300"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            )}
            <button
              type="button"
              title="Preview clip on mixer"
              onClick={() => preview(attached ?? skill.baked, skill.label)}
              className="p-1 rounded text-slate-400 hover:text-amber-200"
            >
              <Play className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => fireWeaponSkill(skill)}
              className="px-1.5 py-0.5 rounded text-[9px] font-semibold bg-cyan-800/70 text-cyan-50"
            >
              Fire
            </button>
          </div>
        );
      })}
    </div>
  );
}
