/**
 * Studio mixer → weapon-skill clip attach. Same localStorage family as VFX
 * overrides. Does not replace game-content trees; fireWeaponSkill reads this
 * baked rel when present.
 */
const STORAGE_KEY = "grudge:studio:weaponSkillClips";

const overrides: Record<string, string> = {};

function persist(): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(overrides));
  } catch {
    /* quota */
  }
}

export function loadWeaponSkillClipOverrides(): void {
  if (typeof localStorage === "undefined") return;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    for (const [id, rel] of Object.entries(parsed)) {
      if (typeof rel === "string" && rel.trim()) overrides[id] = rel.trim();
    }
  } catch {
    /* ignore */
  }
}

export function bakedRelForWeaponSkill(skillId: string, fallback: string): string {
  return overrides[skillId] || fallback;
}

export function weaponSkillClipOverride(skillId: string): string | undefined {
  return overrides[skillId];
}

export function setWeaponSkillClip(skillId: string, bakedRel: string | null): void {
  if (!bakedRel) delete overrides[skillId];
  else overrides[skillId] = bakedRel;
  persist();
}

/** Pull `anims/baked/<rel>` from a viewer clip file URL. */
export function bakedRelFromAnimFile(file: string): string | null {
  const normalized = file.replace(/\\/g, "/").split("?")[0] ?? file;
  const m = normalized.match(/\/anims\/baked\/(.+?)(?:\.json)?$/i);
  return m?.[1] ?? null;
}

loadWeaponSkillClipOverrides();
