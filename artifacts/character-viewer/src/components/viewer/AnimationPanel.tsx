import { useState } from "react";
import { useCharacterStore } from "../../hooks/useCharacterStore";
import { LOCOMOTION_ANIMS, ACTION_ANIMS, WEAPON_PACKS } from "../../types/animations";
import type { WeaponType, AnimationClip } from "../../types/animations";

const WEAPON_LABELS: Record<WeaponType, string> = {
  unarmed: "Unarmed",
  sword_shield: "Sword & Shield",
  magic: "Magic",
  rifle: "Rifle",
  pistol: "Pistol",
  longbow: "Longbow",
};

const WEAPON_ICONS: Record<WeaponType, string> = {
  unarmed: "✊",
  sword_shield: "⚔️",
  magic: "🔮",
  rifle: "🔫",
  pistol: "🔧",
  longbow: "🏹",
};

export function AnimationPanel() {
  const { currentAnim, setCurrentAnim, activeWeapon, setActiveWeapon } = useCharacterStore();
  const [tab, setTab] = useState<"loco" | "action" | "weapon">("loco");

  const weaponPack = WEAPON_PACKS.find((p) => p.weapon === activeWeapon);

  const renderAnimBtn = (anim: AnimationClip) => (
    <button
      key={anim.file}
      onClick={() => setCurrentAnim(anim)}
      className={`px-2 py-1.5 rounded text-xs font-medium transition-all ${
        currentAnim.file === anim.file
          ? "bg-amber-500 text-black shadow-lg shadow-amber-500/20"
          : "bg-slate-700/60 text-slate-300 hover:bg-slate-600 hover:text-white"
      }`}
    >
      {anim.name}
    </button>
  );

  return (
    <div className="flex flex-col gap-2 h-full overflow-hidden">
      <div className="text-xs font-bold text-slate-400 uppercase tracking-wider px-1">Animations</div>

      <div className="flex gap-1">
        {(["loco", "action", "weapon"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`flex-1 py-1 rounded text-xs font-semibold transition-colors ${
              tab === t
                ? "bg-indigo-600 text-white"
                : "bg-slate-700 text-slate-400 hover:text-white"
            }`}
          >
            {t === "loco" ? "Loco" : t === "action" ? "Action" : "Weapon"}
          </button>
        ))}
      </div>

      {tab === "weapon" && (
        <div className="flex flex-wrap gap-1">
          {(Object.keys(WEAPON_LABELS) as WeaponType[]).map((w) => (
            <button
              key={w}
              onClick={() => setActiveWeapon(w)}
              title={WEAPON_LABELS[w]}
              className={`px-2 py-1 rounded text-xs font-medium transition-all ${
                activeWeapon === w
                  ? "bg-indigo-600 text-white"
                  : "bg-slate-700 text-slate-400 hover:text-white"
              }`}
            >
              {WEAPON_ICONS[w]} {WEAPON_LABELS[w]}
            </button>
          ))}
        </div>
      )}

      <div className="flex-1 overflow-y-auto min-h-0 flex flex-col gap-1 pr-1">
        {tab === "loco" && LOCOMOTION_ANIMS.map(renderAnimBtn)}
        {tab === "action" && ACTION_ANIMS.map(renderAnimBtn)}
        {tab === "weapon" && weaponPack && weaponPack.anims.map(renderAnimBtn)}
        {tab === "weapon" && activeWeapon === "unarmed" && (
          <p className="text-xs text-slate-500 italic px-1">Select a weapon type above to see combat animations.</p>
        )}
        {tab === "weapon" && !weaponPack && activeWeapon !== "unarmed" && (
          <p className="text-xs text-slate-500 italic px-1">No combat pack found for this weapon.</p>
        )}
      </div>
    </div>
  );
}
