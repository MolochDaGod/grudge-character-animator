/**
 * Foundry / Warlords combat HUD — Danger Room frames + skill bars.
 *
 * Hotkeys (fly remapped to class skills):
 *   F · R · ⇧1–⇧4  → class skills
 *   1–5            → weapon skills (combat) / harvest tools (harvest)
 *   Q              → cycle combat ↔ harvest
 *
 * Frames: HYDRA / Danger Room gold chrome (arpg-game hud.css).
 */
import { useMemo, useState, useCallback, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { User, Skull, Swords, Axe } from "lucide-react";
import { stanceToPlayHud, type PlayHudMode } from "@workspace/game-content";
import { useCharacterStore } from "../../hooks/useCharacterStore";
import { useGrudgeStore } from "../../hooks/useGrudgeStore";
import {
  useEquippedWeaponSkills,
  weaponSkillIconUrl,
} from "../../hooks/useWeaponSkillHotkeys";
import { fireWeaponSkill } from "../../hooks/useWeaponSkillActions";
import { fireBoundSkill } from "../../hooks/useSkillHotkeys";
import { useSkillBindings } from "../../hooks/useSkillBindings";
import {
  resolveViewerClassSlots,
  CLASS_SKILL_KEY_MAP,
  parseClassSkillKey,
} from "../../lib/playHudStudioSlots";
import {
  grudgeAssetUrl,
  fetchWeaponSkillsDoc,
  fetchClassesDoc,
  feedIconBySkillId,
  classAbilityIcon,
} from "../../lib/objectStore";
import {
  HARVEST_LOADOUT,
  BARE_HAND_TOOL,
  gatherClipForTool,
} from "../../types/harvestTools";
import "../../styles/foundryCombatHud.css";

function isTypingTarget(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  const tag = el.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    el.isContentEditable
  );
}

export interface FoundryCombatHudProps {
  /** Selected hero, from the account. Without one the player frame says so. */
  heroName?: string | null;
  level?: number | null;
  classId?: string | null;
  /** Optional target (e.g. locked lord) */
  targetName?: string | null;
  className?: string;
}

export function FoundryCombatHud({
  heroName,
  level,
  classId: heroClass,
  targetName,
  className = "",
}: FoundryCombatHudProps) {
  const stanceMode = useCharacterStore((s) => s.stanceMode);
  const setStanceMode = useCharacterStore((s) => s.setStanceMode);
  const setHarvestTool = useCharacterStore((s) => s.setHarvestTool);
  const setCurrentAnim = useCharacterStore((s) => s.setCurrentAnim);
  const studioClass = useGrudgeStore((s) => s.classId);
  // null means no hero is picked. Only a caller that says nothing gets the studio's class.
  const classId = (heroClass === undefined ? studioClass : heroClass === "worg" ? "worge" : heroClass) as typeof studioClass;
  const byClass = useSkillBindings((s) => s.byClass);

  // Stance only — do not flip grudge harvestMode (that clears classId)
  const playMode: PlayHudMode = stanceToPlayHud(stanceMode);
  const weaponSkills = useEquippedWeaponSkills();
  const classSlots = useMemo(
    () => resolveViewerClassSlots(classId, byClass),
    [classId, byClass],
  );

  const weaponFeedQ = useQuery({
    queryKey: ["foundry-weapon-skills"],
    queryFn: () => fetchWeaponSkillsDoc(),
    staleTime: 86_400_000,
  });
  const classesFeedQ = useQuery({
    queryKey: ["foundry-classes"],
    queryFn: () => fetchClassesDoc(),
    staleTime: 86_400_000,
  });
  const feedIcons = useMemo(
    () => feedIconBySkillId(weaponFeedQ.data),
    [weaponFeedQ.data],
  );

  const [flash, setFlash] = useState<string | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [harvestIdx, setHarvestIdx] = useState(0);

  const flashKey = useCallback((k: string, msg: string) => {
    setFlash(k);
    setHint(msg);
    window.setTimeout(() => setFlash((c) => (c === k ? null : c)), 180);
  }, []);

  const fireClass = useCallback(
    (index: number) => {
      const slot = classSlots[index];
      if (!slot) {
        setHint(`Class skill ${index + 1} empty — pick a class in Foundry`);
        return;
      }
      fireBoundSkill(slot.name, classId);
      const label = CLASS_SKILL_KEY_MAP[index]?.label ?? String(index);
      flashKey(`class-${index}`, `${slot.name} (${label})`);
    },
    [classId, classSlots, flashKey],
  );

  const fireWeapon = useCallback(
    (index: number) => {
      const skill = weaponSkills[index];
      if (!skill) return;
      fireWeaponSkill(skill);
      flashKey(`wep-${index}`, `${skill.label} (${index + 1})`);
    },
    [weaponSkills, flashKey],
  );

  const fireHarvest = useCallback(
    (index: number) => {
      const tool = HARVEST_LOADOUT[index] ?? BARE_HAND_TOOL;
      setHarvestTool(tool.id);
      setHarvestIdx(index);
      // setHarvestTool already selects gather clip when stance is harvest
      const clip = gatherClipForTool(tool.id);
      if (clip) setCurrentAnim(clip);
      flashKey(`harv-${index}`, `${tool.label} (${index + 1})`);
    },
    [setHarvestTool, setCurrentAnim, flashKey],
  );

  const cycleMode = useCallback(() => {
    if (playMode === "combat") {
      setStanceMode("harvest");
      setHint("Harvest mode · 1–8 tools · F/R/⇧1–4 still class skills");
    } else {
      setStanceMode("combat");
      setHint("Combat · 1–5 weapon · F/R/⇧1–4 class (no fly)");
    }
  }, [playMode, setStanceMode]);

  // Global hotkeys for this HUD (Foundry + viewer-safe)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (isTypingTarget(e.target)) return;
      if (useCharacterStore.getState().currentFormId) return;

      // Q — cycle combat / harvest (not weapon skill here)
      if (!e.shiftKey && e.code === "KeyQ") {
        e.preventDefault();
        cycleMode();
        return;
      }

      // Class skills: F, R, ⇧1–4 (fly removed)
      const classIdx = parseClassSkillKey(e.code, e.shiftKey);
      if (classIdx != null && classIdx < CLASS_SKILL_KEY_MAP.length) {
        // Only when shift matches map (parseClassSkillKey handles)
        if (e.shiftKey || e.code === "KeyF" || e.code === "KeyR" || e.code === "KeyZ" || e.code === "KeyX" || e.code === "KeyC") {
          e.preventDefault();
          fireClass(classIdx);
          return;
        }
      }

      if (e.shiftKey) return;

      // Digit 1–8
      const m = e.code.match(/^Digit([1-8])$/);
      if (!m) return;
      const idx = Number(m[1]) - 1;
      e.preventDefault();
      if (playMode === "harvest") fireHarvest(idx);
      else if (idx < 5) fireWeapon(idx);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [playMode, fireClass, fireWeapon, fireHarvest, cycleMode]);

  const displayName = heroName || "No hero picked";
  const target = targetName || "Deck focus";

  return (
    <div className={`fch-root ${className}`} data-testid="foundry-combat-hud">
      <div className="fch-viewport-frame" aria-hidden>
        <span className="fch-frame-corners" />
      </div>

      <div className="fch-player-frame">
        <div className="fch-face">
          <User size={20} />
        </div>
        <div className="fch-info">
          <div className="fch-name">
            {displayName}
            {level != null && <span className="fch-meta"> · L{level}</span>}
          </div>
          <div className="fch-bar" title="HP">
            <div className="fch-bar-fill" />
          </div>
          <div className="fch-bar" title="Stamina / mana">
            <div className="fch-bar-fill fch-bar-fill--mp" />
          </div>
        </div>
      </div>

      <div className="fch-target-frame">
        <div className="fch-face fch-face--hostile">
          <Skull size={18} />
        </div>
        <div className="fch-info">
          <div className="fch-name">{target}</div>
          <div className="fch-meta">SOFT LOCK</div>
          <div className="fch-bar">
            <div className="fch-bar-fill" style={{ width: "100%", background: "linear-gradient(90deg,#9f1239,#fb7185)" }} />
          </div>
        </div>
      </div>

      <div className="fch-skill-dock">
        <div className="fch-mode-btns">
          <button
            type="button"
            className={"fch-mode-btn " + (playMode === "combat" ? "fch-mode-btn--on" : "")}
            onClick={() => setStanceMode("combat")}
          >
            <Swords size={12} className="inline mr-1" /> Combat
          </button>
          <button
            type="button"
            className={"fch-mode-btn " + (playMode === "harvest" ? "fch-mode-btn--on" : "")}
            onClick={() => setStanceMode("harvest")}
          >
            <Axe size={12} className="inline mr-1" /> Harvest
          </button>
          <span className="fch-mode-tag">Q cycle · F/R/⇧1–4 class · no fly</span>
        </div>

        {/* Class skills — F R ⇧1–4 */}
        <div className="fch-row">
          <span className="fch-row-label">Class</span>
          {CLASS_SKILL_KEY_MAP.map((km, i) => {
            const slot = classSlots[i];
            if (!slot) {
              return (
                <div key={km.label} className="fch-slot fch-slot--empty">
                  <span className="fch-slot-key">{km.label}</span>
                </div>
              );
            }
            const feedIcon = classId
              ? classAbilityIcon(classesFeedQ.data, classId, slot.skill.id)
              : undefined;
            const iconUrl = feedIcon
              ? grudgeAssetUrl(feedIcon)
              : slot.skill.icon || null;
            return (
              <button
                key={km.label}
                type="button"
                className={
                  "fch-slot " + (flash === `class-${i}` ? "fch-slot--flash" : "")
                }
                title={`${slot.name} — ${km.label}`}
                onClick={() => fireClass(i)}
              >
                {iconUrl ? (
                  <img src={iconUrl} alt="" className="fch-slot-img" />
                ) : (
                  <span className="fch-slot-glyph">{slot.skill.i || "✦"}</span>
                )}
                <span className="fch-slot-key">{km.label}</span>
              </button>
            );
          })}
        </div>

        {/* Weapon or harvest */}
        {playMode === "harvest" ? (
          <div className="fch-row">
            <span className="fch-row-label">Tools</span>
            {HARVEST_LOADOUT.slice(0, 8).map((tool, i) => (
              <button
                key={tool.id}
                type="button"
                className={
                  "fch-slot " +
                  (harvestIdx === i || flash === `harv-${i}` ? "fch-slot--on" : "")
                }
                title={`${tool.label} — ${i + 1}`}
                onClick={() => fireHarvest(i)}
              >
                <span className="fch-slot-glyph text-[11px]">{tool.label.slice(0, 3)}</span>
                <span className="fch-slot-key">{i + 1}</span>
              </button>
            ))}
          </div>
        ) : (
          <div className="fch-row">
            <span className="fch-row-label">Weapon</span>
            {Array.from({ length: 5 }).map((_, i) => {
              const skill = weaponSkills[i];
              if (!skill) {
                return (
                  <div key={i} className="fch-slot fch-slot--empty">
                    <span className="fch-slot-key">{i + 1}</span>
                  </div>
                );
              }
              const iconUrl = weaponSkillIconUrl(skill, feedIcons.get(skill.id));
              return (
                <button
                  key={skill.id}
                  type="button"
                  className={
                    "fch-slot " + (flash === `wep-${i}` ? "fch-slot--flash" : "")
                  }
                  title={`${skill.label} — ${i + 1}`}
                  onClick={() => fireWeapon(i)}
                >
                  {iconUrl ? (
                    <img src={iconUrl} alt="" className="fch-slot-img" />
                  ) : (
                    <span className="fch-slot-glyph">⚔</span>
                  )}
                  <span className="fch-slot-key">{i + 1}</span>
                </button>
              );
            })}
          </div>
        )}

        {hint && <div className="fch-hint">{hint}</div>}
      </div>
    </div>
  );
}
