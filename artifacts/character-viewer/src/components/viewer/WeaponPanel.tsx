import { useState } from "react";
import { useCharacterStore } from "../../hooks/useCharacterStore";
import { useGameContent } from "../../hooks/useGameContent";
import { WEAPON_REGISTRY, WEAPON_TYPE_LABELS, WEAPON_TYPE_COLORS, animPackForWeapon } from "../../types/weapons";
import type { WeaponType, WeaponDef } from "../../types/weapons";
import { WEAPON_PACKS, type AnimationClip } from "../../types/animations";

const ALL_TYPES = Object.keys(WEAPON_TYPE_LABELS) as WeaponType[];

/** Combat pack a weapon loads when equipped (label + anim count), if any. */
function packInfoFor(w: WeaponDef): { label: string; count: number } | null {
  const id = animPackForWeapon(w);
  if (id === "unarmed") return null;
  const pack = WEAPON_PACKS.find((p) => p.weapon === id);
  return pack ? { label: pack.label, count: pack.anims.length } : null;
}

const HAND_BADGE: Record<string, string> = {
  right: "1H",
  left:  "1H",
  both:  "2H",
  off:   "Off",
};

const HAND_BADGE_COLOR: Record<string, string> = {
  right: "bg-amber-600",
  left:  "bg-amber-600",
  both:  "bg-indigo-600",
  off:   "bg-sky-600",
};

function getAttachmentLabel(weaponId: string | null): string | null {
  if (!weaponId) return null;
  const def = WEAPON_REGISTRY.find((w) => w.id === weaponId);
  if (!def) return null;
  if (def.hands === 2) return "Attached to: Bip001 R Hand + Bip001 L Hand";
  if (def.hand === "off") return "Attached to: Bip001 L Hand";
  return "Attached to: Bip001 R Hand";
}

export function WeaponPanel() {
  const {
    selectedRace, activeStandaloneWeapon, setStandaloneWeapon,
    activeWeapon, currentAnim, setCurrentAnim,
    meshNames, setVisibleMeshes,
  } = useCharacterStore();
  const { content } = useGameContent();
  const [filter, setFilter] = useState<WeaponType | "all">("all");

  // ── Authored loadout → 3D scene ───────────────────────────────────────────
  // Applies the equipment editor's saved loadout to the live character: gear
  // items with a meshId toggle the matching body-part/shield meshes visible, and
  // the main-hand weapon item equips its registry weapon (mesh + socket + anims).
  const loadout = content?.loadout ?? null;
  const loadoutItems = loadout
    ? Object.values(loadout.slots)
        .map((id) => content!.items.find((i) => i.id === id))
        .filter((i): i is NonNullable<typeof i> => Boolean(i))
    : [];
  const loadoutMeshes = loadoutItems
    .map((i) => i.meshId)
    .filter((m): m is string => Boolean(m) && meshNames.includes(m!));
  const loadoutRaceMatches = !loadout || loadout.race === selectedRace.id;

  const applyLoadout = () => {
    if (!content || !loadout) return;
    if (loadoutMeshes.length > 0) setVisibleMeshes(loadoutMeshes);
    const mainHandId = loadout.slots.mainHand;
    const mainHandItem = mainHandId
      ? content.items.find((i) => i.id === mainHandId)
      : undefined;
    const weapon = mainHandItem?.weaponId
      ? content.weapons.find((w) => w.id === mainHandItem.weaponId)
      : undefined;
    setStandaloneWeapon(weapon?.registryId ?? null);
  };

  // Authored content for the equipped weapon (matched via registryId).
  const contentWeapon = content && activeStandaloneWeapon
    ? content.weapons.find((w) => w.registryId === activeStandaloneWeapon) ?? null
    : null;
  const authoredSkills = contentWeapon && content
    ? content.skills.filter((s) => contentWeapon.skills.includes(s.id))
    : [];
  const effectById = new Map((content?.effects ?? []).map((e) => [e.id, e]));

  const playSkill = (animClip: string | undefined, label: string, pack: string) => {
    if (!animClip) return;
    const clip: AnimationClip = {
      name: label,
      file: animClip,
      pack,
      category: "combat",
      loop: false,
    };
    setCurrentAnim(clip);
  };

  // Attached animations = the combat pack the equipped weapon's TYPE loads.
  const equippedDef = activeStandaloneWeapon
    ? WEAPON_REGISTRY.find((w) => w.id === activeStandaloneWeapon) ?? null
    : null;
  const attachedPack = WEAPON_PACKS.find((p) => p.weapon === activeWeapon) ?? null;

  const raceWeapons = WEAPON_REGISTRY.filter(
    (w) => !w.races || w.races.includes(selectedRace.id),
  );

  const byType = ALL_TYPES.filter((t) =>
    raceWeapons.some((w) => w.type === t),
  );

  const displayed = filter === "all"
    ? raceWeapons
    : raceWeapons.filter((w) => w.type === filter);

  const grouped = byType.reduce<Record<WeaponType, typeof raceWeapons>>((acc, t) => {
    acc[t] = displayed.filter((w) => w.type === t);
    return acc;
  }, {} as Record<WeaponType, typeof raceWeapons>);

  const attachmentLabel = getAttachmentLabel(activeStandaloneWeapon);

  return (
    <div className="flex flex-col gap-2 h-full overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between flex-shrink-0">
        <div className="text-xs text-slate-400 font-medium uppercase tracking-wide">
          Drop-in Weapons
        </div>
        {activeStandaloneWeapon && (
          <button
            onClick={() => setStandaloneWeapon(null)}
            className="text-xs px-2 py-0.5 rounded bg-slate-700 text-slate-300 hover:bg-red-900 hover:text-red-200 transition-colors"
          >
            Clear
          </button>
        )}
      </div>

      {/* Authored loadout — apply the equipment editor's saved gear to the model */}
      {loadout && loadoutItems.length > 0 && (
        <div className="flex-shrink-0 rounded bg-violet-950/30 border border-violet-800/40 p-2 flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-violet-300/80">
              Authored Loadout
            </span>
            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded text-white bg-violet-600 capitalize">
              {loadout.race}
            </span>
          </div>
          <div className="text-[9px] text-slate-400 leading-snug">
            {loadoutItems.length} items · {loadoutMeshes.length} gear meshes
            {loadout.slots.mainHand ? " · main-hand weapon" : ""}
          </div>
          <button
            onClick={applyLoadout}
            disabled={!loadoutRaceMatches}
            className={`px-2 py-1 rounded text-xs font-semibold transition-colors ${
              loadoutRaceMatches
                ? "bg-violet-600 text-white hover:bg-violet-500"
                : "bg-slate-700 text-slate-500 cursor-not-allowed"
            }`}
          >
            Apply to character
          </button>
          {!loadoutRaceMatches && (
            <div className="text-[9px] text-amber-400/80 leading-snug">
              Loadout is authored for {loadout.race}; switch race to apply its gear meshes.
            </div>
          )}
        </div>
      )}

      {/* Type filter bar */}
      <div className="flex flex-wrap gap-1 flex-shrink-0">
        <button
          onClick={() => setFilter("all")}
          className={`px-2 py-0.5 rounded text-[10px] font-semibold transition-colors ${
            filter === "all"
              ? "bg-slate-500 text-white"
              : "bg-slate-700 text-slate-400 hover:text-white"
          }`}
        >
          All
        </button>
        {byType.map((t) => (
          <button
            key={t}
            onClick={() => setFilter(t)}
            className="px-2 py-0.5 rounded text-[10px] font-semibold transition-colors"
            style={
              filter === t
                ? { backgroundColor: WEAPON_TYPE_COLORS[t], color: "#fff" }
                : { backgroundColor: "#334155", color: "#94a3b8" }
            }
          >
            {WEAPON_TYPE_LABELS[t]}
          </button>
        ))}
      </div>

      {/* Weapon list */}
      <div className="flex-1 overflow-y-auto min-h-0 flex flex-col gap-3 pr-1">
        {byType.map((type) => {
          const weapons = grouped[type];
          if (!weapons || weapons.length === 0) return null;
          return (
            <div key={type}>
              <div
                className="text-[10px] font-semibold uppercase tracking-wider mb-1"
                style={{ color: WEAPON_TYPE_COLORS[type] }}
              >
                {WEAPON_TYPE_LABELS[type]}
              </div>
              <div className="flex flex-col gap-1">
                {weapons.map((w) => {
                  const isActive = activeStandaloneWeapon === w.id;
                  const packInfo = packInfoFor(w);
                  return (
                    <button
                      key={w.id}
                      onClick={() => setStandaloneWeapon(isActive ? null : w.id)}
                      className={`flex items-center gap-2 px-2 py-1.5 rounded text-left transition-all ${
                        isActive
                          ? "bg-amber-500/20 border border-amber-500/60 shadow-inner"
                          : "bg-slate-700/60 hover:bg-slate-600/60 border border-transparent"
                      }`}
                    >
                      {/* Type dot */}
                      <div
                        className="w-2 h-2 rounded-full flex-shrink-0"
                        style={{ backgroundColor: WEAPON_TYPE_COLORS[w.type] }}
                      />
                      {/* Label + combat pack it loads */}
                      <div className="flex-1 min-w-0">
                        <span
                          className={`block text-xs font-medium truncate ${
                            isActive ? "text-amber-300" : "text-slate-300"
                          }`}
                        >
                          {w.label}
                        </span>
                        {packInfo && (
                          <span className="block text-[9px] text-emerald-400/70 truncate">
                            → {packInfo.label} · {packInfo.count} anims
                          </span>
                        )}
                      </div>
                      {/* Hands badge */}
                      <span
                        className={`text-[9px] font-bold px-1 py-0.5 rounded ${
                          HAND_BADGE_COLOR[w.hand] ?? "bg-slate-600"
                        } text-white flex-shrink-0`}
                      >
                        {HAND_BADGE[w.hand] ?? String(w.hands)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}

        {raceWeapons.length === 0 && (
          <div className="text-slate-500 text-xs italic text-center pt-4">
            No standalone weapons found for {selectedRace.name}.<br />
            Drop FBX files into the equipment/ folder and register them in weapons.ts.
          </div>
        )}
      </div>

      {/* Active weapon info */}
      {activeStandaloneWeapon && (() => {
        const w = WEAPON_REGISTRY.find((x) => x.id === activeStandaloneWeapon);
        if (!w) return null;
        return (
          <div className="flex-shrink-0 p-2 rounded bg-amber-900/20 border border-amber-700/30 text-[10px] text-amber-200">
            <div className="font-semibold">{w.label}</div>
            <div className="text-amber-400/70 mt-0.5">
              Socket: {w.hand} hand · {w.hands === "off" ? "Off-hand" : `${w.hands}-handed`}
            </div>
            {(() => {
              const pi = packInfoFor(w);
              return pi ? (
                <div className="text-emerald-300/80 mt-0.5 font-medium">
                  Combat pack ready: {pi.label} · {pi.count} anims (Combat tab)
                </div>
              ) : null;
            })()}
            {attachmentLabel && (
              <div className="text-amber-300/80 mt-1 font-medium">
                {attachmentLabel}
              </div>
            )}
            {w.file && (
              <div className="text-amber-400/50 truncate mt-0.5">{w.file.split("/").pop()}</div>
            )}
          </div>
        );
      })()}

      {/* Authored skills — granted by the equipped weapon (game content) */}
      {contentWeapon && authoredSkills.length > 0 && (
        <div className="flex-shrink-0 border-t border-slate-700/50 pt-2 flex flex-col gap-1 max-h-52 overflow-hidden">
          <div className="flex items-center justify-between px-0.5">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-violet-400/80">
              Authored Skills
            </span>
            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded text-white bg-violet-600">
              {contentWeapon.label}
            </span>
          </div>
          <div className="flex flex-col gap-1 overflow-y-auto min-h-0 pr-1">
            {authoredSkills.map((s) => {
              const isActive = currentAnim.file === s.animClip;
              return (
                <button
                  key={s.id}
                  onClick={() => playSkill(s.animClip, s.label, contentWeapon.animPack)}
                  disabled={!s.animClip}
                  className={`px-2 py-1.5 rounded text-left transition-all ${
                    isActive
                      ? "bg-violet-500 text-white shadow-lg shadow-violet-500/20"
                      : "bg-slate-700/60 text-slate-300 hover:bg-slate-600 hover:text-white"
                  } ${!s.animClip ? "opacity-50 cursor-not-allowed" : ""}`}
                >
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] leading-none flex-shrink-0">✦</span>
                    <span className="flex-1 truncate text-xs font-medium">{s.label}</span>
                    {typeof s.cooldown === "number" && (
                      <span className="text-[9px] text-slate-400 flex-shrink-0">{s.cooldown}s</span>
                    )}
                  </div>
                  {s.effects.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1 pl-4">
                      {s.effects.map((fxId) => {
                        const fx = effectById.get(fxId);
                        if (!fx) return null;
                        return (
                          <span
                            key={fxId}
                            className="inline-flex items-center gap-1 text-[9px] px-1 py-0.5 rounded bg-slate-800/80"
                          >
                            <span className="inline-block size-2 rounded-full" style={{ background: fx.color }} />
                            {fx.label}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
          <div className="text-[9px] text-slate-500 px-0.5">
            VFX are placeholder bindings — color chips preview the bound effect.
          </div>
        </div>
      )}

      {/* Attached animations — the combat pack the equipped weapon type loads */}
      {equippedDef && attachedPack && attachedPack.anims.length > 0 && (
        <div className="flex-shrink-0 border-t border-slate-700/50 pt-2 flex flex-col gap-1 max-h-44 overflow-hidden">
          <div className="flex items-center justify-between px-0.5">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400/80">
              Attached Animations
            </span>
            <span
              className="text-[9px] font-bold px-1.5 py-0.5 rounded text-white"
              style={{ backgroundColor: WEAPON_TYPE_COLORS[equippedDef.type] }}
            >
              {WEAPON_TYPE_LABELS[equippedDef.type]}
            </span>
          </div>
          <div className="flex flex-col gap-1 overflow-y-auto min-h-0 pr-1">
            {attachedPack.anims.map((a) => {
              const isActive = currentAnim.file === a.file;
              const loops = a.loop !== false;
              return (
                <button
                  key={a.file}
                  onClick={() => setCurrentAnim(a)}
                  className={`px-2 py-1.5 rounded text-xs font-medium transition-all text-left flex items-center gap-1.5 ${
                    isActive
                      ? "bg-amber-500 text-black shadow-lg shadow-amber-500/20"
                      : "bg-slate-700/60 text-slate-300 hover:bg-slate-600 hover:text-white"
                  }`}
                >
                  <span className="text-[11px] leading-none flex-shrink-0">{loops ? "🔁" : "▶"}</span>
                  <span className="flex-1 truncate">{a.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Drop-in guide */}
      <div className="flex-shrink-0 border-t border-slate-700/50 pt-2 mt-1">
        <div className="text-[10px] text-slate-500 leading-relaxed">
          To add weapons: drop FBX into{" "}
          <code className="text-slate-400 bg-slate-800 px-0.5 rounded">
            public/assets/&lt;race&gt;/models/equipment/
          </code>{" "}
          then add an entry to{" "}
          <code className="text-slate-400 bg-slate-800 px-0.5 rounded">
            src/types/weapons.ts
          </code>
          .
        </div>
      </div>
    </div>
  );
}
