import { useMemo, useState } from "react";
import { Backpack, ChevronDown, ChevronUp, Swords, Wand2 } from "lucide-react";
import { CLASS_BY_ID, type ClassId } from "@workspace/game-content";
import { usePanelStore } from "@/state/panelStore";
import { grudgeAssetUrl } from "@/lib/grudge-api";

import type { WorldSkill } from "./worldSkills";
import {
  CLASS_SLOT_COUNT,
  CLASS_SLOT_LABELS,
  classSkillToWorldSkill,
  listUnlockedClassSkills,
  type ClassBarSlots,
} from "./worldClassSkills";
import type { HudConfig } from "./hudConfig";
import { WeaponSkillTreeTab } from "./WeaponSkillTreeTab";
import type { WeaponBarSlots } from "./worldWeaponSkills";

type Tab = "weapon" | "class";

export interface WorldSkillsHudProps {
  hud: HudConfig;
  weaponSkills: (WorldSkill | null)[];
  weaponBar: WeaponBarSlots;
  onWeaponBarChange: (next: WeaponBarSlots) => void;
  classId: ClassId;
  classBar: ClassBarSlots;
  onClassBarChange: (next: ClassBarSlots) => void;
  onCastWeapon: (slot: number) => void;
  onCastClass: (slot: number) => void;
  blocking: boolean;
}

export function WorldSkillsHud({
  hud,
  weaponSkills,
  weaponBar,
  onWeaponBarChange,
  classId,
  classBar,
  onClassBarChange,
  onCastWeapon,
  onCastClass,
  blocking,
}: WorldSkillsHudProps) {
  const [tab, setTab] = useState<Tab>("weapon");
  const [open, setOpen] = useState(true);
  const [assignSlot, setAssignSlot] = useState<number | null>(null);

  const level = usePanelStore((s) => s.level);
  const skillStore = usePanelStore((s) => s.skillStore);

  const activeClass = CLASS_BY_ID[classId];
  const unlockedClass = useMemo(
    () => listUnlockedClassSkills(classId, level, skillStore, hud.devUnlockAll),
    [classId, level, skillStore, hud.devUnlockAll],
  );

  if (!hud.showSkillsPanel) return null;

  const panelWidth = tab === "weapon" ? "w-[22rem]" : "w-72";

  return (
    <div
      className={`pointer-events-auto absolute right-3 top-16 z-40 ${panelWidth} rounded-lg border border-white/10 bg-black/70 shadow-xl backdrop-blur`}
    >
      <div className="flex items-center gap-2 border-b border-white/10 px-3 py-2">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="flex flex-1 items-center gap-2 text-left text-xs font-semibold uppercase tracking-widest text-amber-200/90"
        >
          {open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
          Skills Lab
        </button>
        <button
          type="button"
          onClick={() => usePanelStore.getState().setMainPanelOpen(true)}
          className="inline-flex items-center gap-1 rounded border border-amber-400/30 bg-amber-950/40 px-2 py-0.5 text-[10px] font-semibold text-amber-100 hover:bg-amber-900/50"
        >
          <Backpack className="h-3 w-3" />
          Panel
        </button>
      </div>

      {open && (
        <div className="p-2.5">
          <div className="mb-2 flex gap-1">
            <button
              type="button"
              onClick={() => setTab("weapon")}
              className={
                "flex flex-1 items-center justify-center gap-1 rounded px-2 py-1 text-[10px] font-bold uppercase tracking-wide " +
                (tab === "weapon" ? "bg-amber-500 text-black" : "bg-white/10 text-white/70")
              }
            >
              <Swords className="h-3 w-3" />
              Weapon
            </button>
            <button
              type="button"
              onClick={() => setTab("class")}
              className={
                "flex flex-1 items-center justify-center gap-1 rounded px-2 py-1 text-[10px] font-bold uppercase tracking-wide " +
                (tab === "class" ? "bg-violet-500 text-white" : "bg-white/10 text-white/70")
              }
            >
              <Wand2 className="h-3 w-3" />
              Class
            </button>
          </div>

          {tab === "weapon" && (
            <WeaponSkillTreeTab
              hud={hud}
              weaponSkills={weaponSkills}
              weaponBar={weaponBar}
              onWeaponBarChange={onWeaponBarChange}
              onCastWeapon={onCastWeapon}
              blocking={blocking}
            />
          )}

          {tab === "class" && (
            <div className="space-y-2">
              <div className="text-[10px] text-white/50">
                <span style={{ color: activeClass.color }}>{activeClass.name}</span>
                {" · "}⇧1–⇧5 class bar
                {hud.devUnlockAll && " · dev unlock all"}
              </div>

              <div className={`grid gap-1.5`} style={{ gridTemplateColumns: `repeat(${CLASS_SLOT_COUNT}, minmax(0, 1fr))` }}>
                {classBar.map((skillId, i) => {
                  const def = skillId ? unlockedClass.find((s) => s.id === skillId) : null;
                  const ws = def ? classSkillToWorldSkill(def, classId) : null;
                  return (
                    <button
                      key={`cb-${i}`}
                      type="button"
                      onClick={() => {
                        setAssignSlot(assignSlot === i ? null : i);
                        if (ws) onCastClass(i);
                      }}
                      className={
                        "flex aspect-square flex-col items-center justify-center rounded border p-1 text-[9px] " +
                        (assignSlot === i
                          ? "border-violet-400 bg-violet-900/50"
                          : "border-violet-500/30 bg-violet-950/30 hover:bg-violet-900/40")
                      }
                    >
                      <span className="font-mono text-[8px] text-white/40">{CLASS_SLOT_LABELS[i]}</span>
                      {ws && def ? (
                        <>
                          {def.iconPath ? (
                            <img
                              src={grudgeAssetUrl(def.iconPath)}
                              alt=""
                              className="mb-0.5 h-6 w-6 object-contain"
                            />
                          ) : null}
                          <span className="line-clamp-2 text-center font-semibold leading-tight text-white/90">
                            {ws.label}
                          </span>
                        </>
                      ) : (
                        <span className="text-white/35">assign</span>
                      )}
                    </button>
                  );
                })}
              </div>

              {assignSlot !== null && (
                <div className="text-[10px] text-violet-200/80">
                  Pick a skill for slot {CLASS_SLOT_LABELS[assignSlot] ?? `⇧${assignSlot + 1}`}
                </div>
              )}

              <div className="max-h-48 space-y-1 overflow-y-auto">
                {unlockedClass.map((sk) => {
                  const ws = classSkillToWorldSkill(sk, classId);
                  const playable = ws !== null;
                  return (
                    <button
                      key={sk.id}
                      type="button"
                      disabled={!playable}
                      onClick={() => {
                        if (assignSlot !== null) {
                          const next = [...classBar] as ClassBarSlots;
                          next[assignSlot] = sk.id;
                          onClassBarChange(next);
                          setAssignSlot(null);
                        } else {
                          const empty = classBar.findIndex((id) => !id);
                          const slot = empty >= 0 ? empty : 0;
                          const next = [...classBar] as ClassBarSlots;
                          next[slot] = sk.id;
                          onClassBarChange(next);
                        }
                      }}
                      className="flex w-full items-start gap-2 rounded border border-white/10 bg-white/5 px-2 py-1.5 text-left hover:bg-white/10 disabled:opacity-40"
                    >
                      <span className="mt-0.5 shrink-0 text-violet-300/90">
                        {sk.iconPath ? (
                          <img
                            src={grudgeAssetUrl(sk.iconPath)}
                            alt=""
                            className="h-4 w-4 object-contain"
                          />
                        ) : (
                          <span className="text-[10px] font-bold">{sk.icon ?? "◆"}</span>
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[11px] font-semibold text-white/90">{sk.label}</span>
                        <span className="line-clamp-2 text-[9px] text-white/50">{sk.description}</span>
                        {!playable && (
                          <span className="text-[8px] text-amber-400/90">No baked anim yet</span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}