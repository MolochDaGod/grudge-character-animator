// ── World skill VFX — persistence + baked-clip bridge over canonical profiles ─
//
// Derivation (element classification, default profiles, node lookup) lives in
// @workspace/game-content/skillVfxProfile. This module owns localStorage overrides,
// the baked-clip index, and the AI assistant patch seam.

import {
  allVfxSkillNodes,
  bakedClipForVfxNode,
  defaultVfxProfileForNode,
  elementForSkill,
  elementProfile,
  isMagicalSkill,
  vfxNodeBySkillId,
  vfxProfileForSkill,
  type EndAnchor,
  type SkillVfxConfig,
  type StartAnchor,
  type TravelMode,
  type VfxElement,
  type VfxSkillNode,
} from "@workspace/game-content";

export type {
  TravelMode,
  StartAnchor,
  EndAnchor,
  SkillVfxConfig,
  VfxElement,
  VfxSkillNode,
};

export {
  elementForSkill,
  isMagicalSkill,
  elementProfile,
  defaultVfxProfileForNode as defaultVfxForSkill,
};

const STORAGE_KEY = "grudge:world:skillVfx";

/** Sparse per-skill overrides. Absent id = use the derived default. */
const overrides: Record<string, SkillVfxConfig> = {};

/** Bumps on every change so editor UI can re-read without prop drilling. */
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
    // ignore malformed storage
  }
  skillVfxRev.token++;
}

function persist(): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(overrides));
  } catch {
    // ignore quota / serialization errors
  }
}

/** Effective config for a skill: override → catalog profile → derived default. */
export function vfxConfigFor(node: VfxSkillNode): SkillVfxConfig {
  if (node.id in overrides) return overrides[node.id];
  return vfxProfileForSkill(node.id, node) ?? defaultVfxProfileForNode(node);
}

/** True when the skill has a user-saved override (vs the derived default). */
export function hasVfxOverride(id: string): boolean {
  return id in overrides;
}

/** Save (override) a skill's config and persist. */
export function setVfxConfig(id: string, cfg: SkillVfxConfig): void {
  overrides[id] = cfg;
  skillVfxRev.token++;
  persist();
}

/** Drop a skill's override back to the derived default and persist. */
export function resetVfxConfig(id: string): void {
  delete overrides[id];
  skillVfxRev.token++;
  persist();
}

/** Snapshot all user VFX overrides (for durable backend persistence). */
export function snapshotVfxOverrides(): Record<string, SkillVfxConfig> {
  return { ...overrides };
}

/** Merge VFX overrides from a snapshot (e.g. hydrated from the durable backend). */
export function applyVfxSnapshot(
  map: Record<string, SkillVfxConfig>,
  persistLocal = true,
): void {
  for (const [id, cfg] of Object.entries(map)) {
    if (cfg && typeof cfg === "object") overrides[id] = cfg;
  }
  skillVfxRev.token++;
  if (persistLocal) persist();
}

/** Authoritatively replace the entire override set (per-GRUDGE-ID hydration). */
export function replaceAllVfxOverrides(
  next: Record<string, SkillVfxConfig>,
): void {
  for (const id of Object.keys(overrides)) delete overrides[id];
  for (const [id, cfg] of Object.entries(next)) overrides[id] = cfg;
  skillVfxRev.token++;
  persist();
}

function num(v: unknown): number | undefined {
  return typeof v === "number" && Number.isFinite(v) ? v : undefined;
}

/** Apply the AI assistant's flat VFX patch onto a skill's effective config. */
export function applyVfxPatch(
  skillId: string,
  patch: Record<string, unknown>,
): SkillVfxConfig | null {
  const base = vfxConfigForSkillId(skillId);
  if (!base) return null;
  const cfg: SkillVfxConfig = JSON.parse(JSON.stringify(base));

  const color = typeof patch.color === "string" ? patch.color : undefined;
  if (color) {
    if (cfg.charge.enabled) cfg.charge.color = color;
    if (cfg.cast.enabled) cfg.cast.color = color;
    if (cfg.slashTrail.enabled) cfg.slashTrail.color = color;
    if (cfg.travel.mode !== "none") cfg.travel.color = color;
    if (cfg.impact.enabled) cfg.impact.color = color;
    if (cfg.ground.enabled) cfg.ground.color = color;
  }

  const intensity = num(patch.intensity) ?? num(patch.scale) ?? num(patch.size);
  if (intensity !== undefined) {
    const k = Math.min(4, Math.max(0.25, intensity));
    cfg.charge.size *= k;
    cfg.cast.size *= k;
    cfg.impact.size *= k;
  }

  const reach = num(patch.reach);
  if (reach !== undefined) cfg.slashTrail.reach = reach;
  const arcDeg = num(patch.arcDeg);
  if (arcDeg !== undefined) cfg.slashTrail.arcDeg = arcDeg;
  const knockback = num(patch.knockback);
  if (knockback !== undefined) cfg.slashTrail.knockback = knockback;
  if (typeof patch.wave === "boolean") cfg.slashTrail.wave = patch.wave;

  const afterEnabled = patch.afterimage;
  if (afterEnabled && typeof afterEnabled === "object") {
    const ai = afterEnabled as Record<string, unknown>;
    if (typeof ai.enabled === "boolean") cfg.afterimage.enabled = ai.enabled;
    if (typeof ai.color === "string") cfg.afterimage.color = ai.color;
    const count = num(ai.count);
    if (count !== undefined) cfg.afterimage.count = Math.max(1, Math.floor(count));
    const spacingMs = num(ai.spacingMs);
    if (spacingMs !== undefined) cfg.afterimage.spacingMs = spacingMs;
    const fadeMs = num(ai.fadeMs);
    if (fadeMs !== undefined) cfg.afterimage.fadeMs = fadeMs;
    const scale = num(ai.scale);
    if (scale !== undefined) cfg.afterimage.scale = scale;
  }

  const castTimeMs = num(patch.castTimeMs);
  if (castTimeMs !== undefined) cfg.castTimeMs = Math.max(0, castTimeMs);
  const radius = num(patch.radius);
  if (radius !== undefined) cfg.aoe.radius = Math.max(0, radius);
  const impulse = num(patch.impulse);
  if (impulse !== undefined) cfg.physics.impulse = impulse;
  const up = num(patch.up);
  if (up !== undefined) cfg.physics.up = up;

  setVfxConfig(skillId, cfg);
  return cfg;
}

// ── Baked-clip ⇄ skill lookup ─────────────────────────────────────────────────

export function bakedClipForNode(node: VfxSkillNode): string | null {
  return bakedClipForVfxNode(node);
}

let bakedToNode: Map<string, VfxSkillNode> | null = null;

function bakedIndex(): Map<string, VfxSkillNode> {
  if (bakedToNode) return bakedToNode;
  const map = new Map<string, VfxSkillNode>();
  for (const node of allVfxSkillNodes()) {
    const clip = bakedClipForVfxNode(node);
    if (clip && !map.has(clip)) map.set(clip, node);
  }
  bakedToNode = map;
  return map;
}

export function skillNodeForBaked(rel: string): VfxSkillNode | null {
  return bakedIndex().get(rel) ?? null;
}

export function vfxConfigForBaked(rel: string): SkillVfxConfig | null {
  const node = skillNodeForBaked(rel);
  return node ? vfxConfigFor(node) : null;
}

export function skillNodeById(id: string): VfxSkillNode | null {
  return vfxNodeBySkillId(id);
}

export function vfxConfigForSkillId(id: string): SkillVfxConfig | null {
  const node = skillNodeById(id);
  if (!node) return null;
  if (id in overrides) return overrides[id];
  return vfxProfileForSkill(id, node) ?? defaultVfxProfileForNode(node);
}

loadSkillVfx();