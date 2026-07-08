import {
  useEquippedWeaponSkills,
  useWeaponSkillHotkeys,
  weaponSkillIconUrl,
  WEAPON_SKILL_SLOT_KEYS,
} from "../../hooks/useWeaponSkillHotkeys";
import { fireWeaponSkill } from "../../hooks/useWeaponSkillActions";
import { uiAssetUrl } from "../../config/assets";

const KEY_LABELS = ["1", "2", "3", "4", "5", "6"];

/**
 * Bottom-center weapon skill bar — mirrors /world Digit1..6 hotbar using the
 * canonical API weapon matrix from game-content.
 */
export function WeaponSkillHotbar() {
  useWeaponSkillHotkeys();
  const skills = useEquippedWeaponSkills();
  if (skills.length === 0) return null;

  return (
    <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-end gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900/85 backdrop-blur border border-cyan-500/25 shadow-lg z-10">
      <span className="text-[8px] uppercase tracking-widest text-cyan-300/60 pr-1 hidden sm:block">
        Weapon
      </span>
      {skills.map((skill, i) => {
        const icon = weaponSkillIconUrl(skill);
        const cost = skill.cost?.stamina ?? skill.cost?.mana;
        const costLabel = skill.cost?.stamina != null ? "STA" : skill.cost?.mana != null ? "MP" : null;
        return (
          <button
            key={skill.id}
            onClick={() => fireWeaponSkill(skill)}
            title={`${skill.label} — ${skill.damage} ${skill.damageType}${skill.description ? `\n${skill.description}` : ""}`}
            className="relative flex flex-col items-center justify-between w-12 h-14 rounded-lg border bg-slate-800/70 border-cyan-500/20
                       hover:border-cyan-400/70 active:scale-95 transition-all p-1"
          >
            <span className="w-6 h-6 rounded flex items-center justify-center text-sm overflow-hidden ring-1 ring-cyan-500/30 bg-slate-900/80">
              {icon ? (
                <img src={uiAssetUrl(icon)} alt="" className="w-full h-full object-contain" />
              ) : (
                <span className="text-[10px] font-bold text-cyan-200">⚔</span>
              )}
            </span>
            <span className="text-[8px] font-mono font-bold text-cyan-100 leading-none">
              {KEY_LABELS[i]}
            </span>
            {cost != null && costLabel && (
              <span className="absolute -top-1 -right-1 text-[7px] font-mono px-0.5 rounded bg-slate-950/90 text-amber-200 border border-amber-500/30">
                {cost}
              </span>
            )}
          </button>
        );
      })}
      <span className="sr-only">Hotkeys {WEAPON_SKILL_SLOT_KEYS.join(", ")}</span>
    </div>
  );
}