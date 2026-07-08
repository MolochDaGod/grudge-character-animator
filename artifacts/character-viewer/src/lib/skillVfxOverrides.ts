/**
 * Per-skill VFX overrides for Character Studio — same localStorage key as /world
 * (`grudge:world:skillVfx`) so authored profiles sync across lab and live game.
 */
import {
  allVfxSkillNodes,
  bakedClipForVfxNode,
  defaultVfxProfileForNode,
  elementForSkill,
  elementProfile,
  isMagicalSkill,
  vfxNodeBySkillId,
  vfxProfileForSkill,
  type SkillVfxProfile,
  type VfxSkillNode,
} from "@workspace/game-content";

export type SkillVfxConfig = SkillVfxProfile;

export {
  allVfxSkillNodes,
  bakedClipForVfxNode,
  elementForSkill,
  elementProfile,
  isMagicalSkill,
  type VfxSkillNode,
};

const STORAGE_KEY = "grudge:world:skillVfx";

const overrides: Record<string, SkillVfxConfig> = {};

export const skillVfxRev = { token: 0 };

export function loadSkillVfx(): void {
  if (typeof localStorage === "undefined") return;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    for (const [id, cfg] of Object.entries(parsed)) {
      if (cfg && typeof cfg === "object") overrides[id] = cfg as SkillVfxConfig;
    }
  } catch {
    /* ignore */
  }
  skillVfxRev.token++;
}

function persist(): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(overrides));
  } catch {
    /* ignore */
  }
}

export function vfxConfigFor(node: VfxSkillNode): SkillVfxConfig {
  if (node.id in overrides) return overrides[node.id];
  return vfxProfileForSkill(node.id, node) ?? defaultVfxProfileForNode(node);
}

export function hasVfxOverride(id: string): boolean {
  return id in overrides;
}

export function setVfxConfig(id: string, cfg: SkillVfxConfig): void {
  overrides[id] = cfg;
  skillVfxRev.token++;
  persist();
}

export function resetVfxConfig(id: string): void {
  delete overrides[id];
  skillVfxRev.token++;
  persist();
}

export function snapshotVfxOverrides(): Record<string, SkillVfxConfig> {
  return { ...overrides };
}

export function applyVfxSnapshot(map: Record<string, SkillVfxConfig>): void {
  for (const [id, cfg] of Object.entries(map)) {
    if (cfg && typeof cfg === "object") overrides[id] = cfg;
  }
  skillVfxRev.token++;
  persist();
}

export function skillNodeById(id: string): VfxSkillNode | null {
  return vfxNodeBySkillId(id);
}

export function vfxConfigForSkillId(id: string): SkillVfxConfig | null {
  const node = skillNodeById(id);
  if (!node) return null;
  return vfxConfigFor(node);
}

loadSkillVfx();