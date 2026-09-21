import { useEffect } from "react";
import { useMemo } from "react";
import {
  asAnimPackId,
  bundledArtSlugForSkillId,
  CLASS_DEFAULT_WEAPON,
  PREFAB_BY_ID,
  skillsForEquipped,
  type WorldSkill,
} from "@workspace/game-content";
import { useCharacterStore } from "./useCharacterStore";
import { useGrudgeStore } from "./useGrudgeStore";
import { fireWeaponSkill } from "./useWeaponSkillActions";
import { uiAssetUrl } from "../config/assets";

const SLOT_KEYS = ["Digit1", "Digit2", "Digit3", "Digit4", "Digit5", "Digit6"] as const;

function isTypingTarget(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  const tag = el.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
}

export function useEquippedWeaponSkills(): WorldSkill[] {
  const activePrefabId = useGrudgeStore((s) => s.activePrefabId);
  const classId = useGrudgeStore((s) => s.classId);
  const harvestMode = useGrudgeStore((s) => s.harvestMode);
  const activeWeapon = useCharacterStore((s) => s.activeWeapon);
  const stanceMode = useCharacterStore((s) => s.stanceMode);

  return useMemo(() => {
    if (harvestMode || stanceMode !== "combat") return [];
    const prefab = activePrefabId ? PREFAB_BY_ID[activePrefabId] : null;
    const apiWeapon =
      prefab?.apiWeapon ?? (classId ? CLASS_DEFAULT_WEAPON[classId] : null);
    const pack = asAnimPackId(activeWeapon);
    return skillsForEquipped(apiWeapon, pack);
  }, [activePrefabId, classId, harvestMode, activeWeapon, stanceMode]);
}

export function useWeaponSkillHotkeys(): void {
  const skills = useEquippedWeaponSkills();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      if (isTypingTarget(document.activeElement)) return;
      if (useCharacterStore.getState().currentFormId) return;
      const idx = SLOT_KEYS.indexOf(e.code as (typeof SLOT_KEYS)[number]);
      if (idx < 0) return;
      const skill = skills[idx];
      if (!skill) return;
      e.preventDefault();
      fireWeaponSkill(skill);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [skills]);
}

const OBJECT_STORE = "https://molochdagod.github.io/ObjectStore";

export function weaponSkillIconUrl(skill: WorldSkill, objectStoreIcon?: string | null): string | null {
  if (objectStoreIcon) {
    return `${OBJECT_STORE}/${String(objectStoreIcon).replace(/^\//, "")}`;
  }
  const slug = bundledArtSlugForSkillId(skill.id, skill.animKey);
  if (!slug) return null;
  return uiAssetUrl(`/assets/skills/${slug}.png`);
}

export { SLOT_KEYS as WEAPON_SKILL_SLOT_KEYS };