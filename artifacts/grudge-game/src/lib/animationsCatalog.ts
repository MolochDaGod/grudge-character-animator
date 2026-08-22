import {
  ANIM_LIBRARY,
  ANIM_BY_KEY,
  CLASSES,
  CLASS_DEFAULT_WEAPON,
  WEAPON_ATTACK_ANIM,
  type ClassId,
} from "@workspace/game-content";
import {
  ANIM_PACK_CLIPS,
  SPRINT_CLIP,
  getPreset,
  type AnimPack,
  type PresetId,
  type RaceId,
} from "@workspace/character-kit";
import type { AnimationClip, AnimationInput } from "@workspace/api-client-react";

export const ANIM_CATEGORIES = [
  "locomotion",
  "traversal",
  "swimming",
  "survival",
  "combat",
  "combat_sword",
  "combat_shield",
  "combat_unarmed",
  "combat_throw",
  "idle_variant",
  "interaction",
  "social",
  "enemy",
] as const;

const LOCAL_OVERRIDES_KEY = "grudge-anim-catalog-overrides-v1";

export interface BakedManifestEntry {
  rel: string;
  category: string;
  name: string;
  duration: number;
  tracks: number;
}

export interface AnimManifest {
  generatedAt: string;
  count: number;
  clips: BakedManifestEntry[];
}

/** Viewer list entry — may tie to a class skill label. */
export interface ViewerAnimEntry {
  key: string;
  label: string;
  group: "Locomotion" | "Combat" | "Class skill";
  skillId?: string;
  loop: boolean;
  baked?: string;
  category: string;
  playable: boolean;
}

const CLASS_PRESET: Record<ClassId, PresetId> = {
  mage: "mage",
  priest: "mage",
  warrior: "warrior",
  raider: "warrior",
  ranger: "ranger",
  thief: "ranger",
  worge: "warrior",
  verduror: "mage",
};

const CLASS_PACK: Record<ClassId, AnimPack> = {
  mage: "magic",
  priest: "magic",
  warrior: "sword_shield",
  raider: "sword_shield",
  ranger: "longbow",
  thief: "pistol",
  worge: "unarmed",
  verduror: "magic",
};

export function baselineCatalog(): AnimationClip[] {
  return ANIM_LIBRARY.map((a) => ({
    key: a.key,
    clip: a.clip,
    category: a.category,
    loop: a.loop,
    duration: a.duration ?? null,
    label: a.label ?? null,
    baked: a.baked ?? null,
    source: "baseline" as const,
  }));
}

export function clipDefToApi(def: (typeof ANIM_LIBRARY)[number], source: AnimationClip["source"]): AnimationClip {
  return {
    key: def.key,
    clip: def.clip,
    category: def.category,
    loop: def.loop,
    duration: def.duration ?? null,
    label: def.label ?? null,
    baked: def.baked ?? null,
    source,
  };
}

export function mergeCatalog(
  baseline: AnimationClip[],
  apiClips: AnimationClip[] | undefined,
  localOverrides: Record<string, AnimationInput & { source?: "override" | "addition" }>,
): AnimationClip[] {
  const map = new Map<string, AnimationClip>(baseline.map((c) => [c.key, c]));

  if (apiClips) {
    for (const c of apiClips) {
      if (c.source === "baseline") continue;
      map.set(c.key, c);
    }
  } else {
    for (const [key, input] of Object.entries(localOverrides)) {
      const base = map.get(key) ?? baselineCatalog().find((c) => c.key === key);
      const source = input.source ?? (base ? "override" : "addition");
      map.set(key, {
        key,
        clip: input.clip,
        category: input.category,
        loop: input.loop,
        duration: input.duration ?? null,
        label: input.label ?? null,
        baked: input.baked ?? null,
        source,
      });
    }
  }

  return [...map.values()].sort((a, b) => a.key.localeCompare(b.key));
}

export function loadLocalOverrides(): Record<string, AnimationInput & { source?: "override" | "addition" }> {
  try {
    const raw = localStorage.getItem(LOCAL_OVERRIDES_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, AnimationInput & { source?: "override" | "addition" }>;
  } catch {
    return {};
  }
}

export function saveLocalOverride(key: string, input: AnimationInput, isAddition: boolean) {
  const all = loadLocalOverrides();
  all[key] = { ...input, source: isAddition ? "addition" : "override" };
  localStorage.setItem(LOCAL_OVERRIDES_KEY, JSON.stringify(all));
}

export function removeLocalOverride(key: string) {
  const all = loadLocalOverrides();
  delete all[key];
  localStorage.setItem(LOCAL_OVERRIDES_KEY, JSON.stringify(all));
}

/** Clips the /world runtime loads for locomotion packs + sprint. */
export function gameWiredBakedPaths(): Set<string> {
  return new Set([
    ...Object.values(ANIM_PACK_CLIPS).flatMap((p) => [p.idle, p.walk, p.run, p.attack]),
    SPRINT_CLIP,
  ]);
}

export function catalogBakedPaths(): Set<string> {
  return new Set(ANIM_LIBRARY.filter((a) => a.baked).map((a) => a.baked as string));
}

function defForBaked(baked: string, fallbackKey: string, label: string, group: ViewerAnimEntry["group"]): ViewerAnimEntry | null {
  const def = ANIM_LIBRARY.find((a) => a.baked === baked) ?? ANIM_BY_KEY[fallbackKey];
  if (!def) {
    return {
      key: fallbackKey,
      label,
      group,
      loop: group === "Locomotion",
      baked,
      category: "locomotion",
      playable: !!baked,
    };
  }
  return {
    key: def.key,
    label: def.label ?? label,
    group,
    loop: def.loop,
    baked: def.baked,
    category: def.category,
    playable: !!def.baked,
  };
}

/** Animations relevant to a class: pack locomotion + default weapon attack + skill bindings. */
export function viewerEntriesForClass(classId: ClassId): ViewerAnimEntry[] {
  const cls = CLASSES.find((c) => c.id === classId);
  if (!cls) return [];

  const pack = CLASS_PACK[classId];
  const clips = ANIM_PACK_CLIPS[pack];
  const seen = new Set<string>();
  const out: ViewerAnimEntry[] = [];

  const push = (e: ViewerAnimEntry | null) => {
    if (!e || seen.has(e.key)) return;
    seen.add(e.key);
    out.push(e);
  };

  push(defForBaked(clips.idle, "idle", "Idle", "Locomotion"));
  push(defForBaked(clips.walk, "walk", "Walk", "Locomotion"));
  push(defForBaked(clips.run, "run", "Run", "Locomotion"));
  push(defForBaked(clips.attack, "attack", "Attack", "Combat"));
  push(defForBaked(SPRINT_CLIP, "run", "Sprint", "Locomotion"));

  const weapon = CLASS_DEFAULT_WEAPON[classId];
  const attackKey = WEAPON_ATTACK_ANIM[weapon];
  if (attackKey) {
    const def = ANIM_BY_KEY[attackKey];
    if (def) {
      push({
        key: def.key,
        label: def.label ?? `${weapon} light attack`,
        group: "Combat",
        loop: def.loop,
        baked: def.baked,
        category: def.category,
        playable: !!def.baked,
      });
    }
  }

  for (const tier of cls.tiers) {
    for (const skill of tier.skills) {
      if (!skill.animKey || seen.has(skill.animKey)) continue;
      const def = ANIM_BY_KEY[skill.animKey];
      push({
        key: skill.animKey,
        label: skill.label,
        group: "Class skill",
        skillId: skill.id,
        loop: def?.loop ?? false,
        baked: def?.baked,
        category: def?.category ?? "combat",
        playable: !!def?.baked,
      });
      seen.add(skill.animKey);
    }
  }

  return out;
}

export function presetForClass(classId: ClassId, raceId: RaceId = "barbarians"): PresetId {
  void getPreset(raceId, CLASS_PRESET[classId]);
  return CLASS_PRESET[classId];
}

export function matchesCatalogSearch(clip: AnimationClip, q: string): boolean {
  if (!q) return true;
  const s = q.toLowerCase();
  return (
    clip.key.toLowerCase().includes(s) ||
    clip.clip.toLowerCase().includes(s) ||
    (clip.label?.toLowerCase().includes(s) ?? false) ||
    (clip.baked?.toLowerCase().includes(s) ?? false) ||
    clip.category.toLowerCase().includes(s)
  );
}

export function groupCatalogByCategory(
  catalog: AnimationClip[],
  search: string,
): Array<[string, AnimationClip[]]> {
  const map = new Map<string, AnimationClip[]>();
  for (const c of catalog) {
    if (!matchesCatalogSearch(c, search)) continue;
    const arr = map.get(c.category) ?? [];
    arr.push(c);
    map.set(c.category, arr);
  }
  const ordered: Array<[string, AnimationClip[]]> = [];
  for (const cat of ANIM_CATEGORIES) {
    const arr = map.get(cat);
    if (arr?.length) ordered.push([cat, arr]);
    map.delete(cat);
  }
  for (const [cat, arr] of [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    ordered.push([cat, arr]);
  }
  return ordered;
}

export function inputFromClip(c: AnimationClip): AnimationInput {
  return {
    clip: c.clip,
    category: c.category,
    loop: c.loop,
    duration: c.duration ?? null,
    label: c.label ?? null,
    baked: c.baked ?? null,
    isAddition: c.source === "addition",
  };
}