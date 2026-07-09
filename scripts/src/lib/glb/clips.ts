import {
  ANIM_PACK_CLIPS,
  SPRINT_CLIP,
  type AnimPack,
  type GearPreset,
} from "@workspace/character-kit";
import { ANIM_LIBRARY, type AnimClipDef } from "@workspace/game-content";

const PACK_PREFIX: Record<AnimPack, string[]> = {
  unarmed: ["unarmed/", "locomotion/", "uploads/", "uploads_2026_06/", "sword/"],
  magic: ["magic/", "locomotion/", "uploads/", "uploads_2026_06/"],
  sword_shield: ["sword_shield/", "sword/", "locomotion/", "uploads/", "uploads_2026_06/"],
  longbow: ["longbow/", "locomotion/", "uploads/", "uploads_2026_06/"],
  rifle: ["rifle/", "locomotion/", "uploads/", "uploads_2026_06/"],
  pistol: ["pistol/", "locomotion/", "uploads/", "uploads_2026_06/"],
};

/** Core locomotion/combat clips wired to a gear preset's anim pack. */
export function coreClipRels(preset: GearPreset): { name: string; rel: string }[] {
  const pack = ANIM_PACK_CLIPS[preset.animPack];
  return [
    { name: "idle", rel: pack.idle },
    { name: "walk", rel: pack.walk },
    { name: "run", rel: pack.run },
    { name: "attack", rel: pack.attack },
    { name: "sprint", rel: SPRINT_CLIP },
  ];
}

/** Full wired clip set for a preset: pack core + catalog entries whose baked path matches the pack prefixes. */
export function wiredClipRels(preset: GearPreset): { name: string; rel: string }[] {
  const seen = new Set<string>();
  const out: { name: string; rel: string }[] = [];
  const add = (name: string, rel: string) => {
    if (seen.has(rel)) return;
    seen.add(rel);
    out.push({ name, rel });
  };

  for (const c of coreClipRels(preset)) add(c.name, c.rel);

  const prefixes = PACK_PREFIX[preset.animPack];
  for (const entry of ANIM_LIBRARY) {
    if (!entry.baked) continue;
    if (!prefixes.some((p) => entry.baked!.startsWith(p))) continue;
    add(entry.key, entry.baked);
  }
  return out;
}

export function controllerManifest(preset: GearPreset): {
  animPack: AnimPack;
  locomotion: { idle: string; walk: string; run: string; sprint: string };
  attack: string;
  clips: Pick<AnimClipDef, "key" | "baked" | "category" | "loop" | "label">[];
} {
  const core = ANIM_PACK_CLIPS[preset.animPack];
  const wired = wiredClipRels(preset);
  return {
    animPack: preset.animPack,
    locomotion: {
      idle: core.idle,
      walk: core.walk,
      run: core.run,
      sprint: SPRINT_CLIP,
    },
    attack: core.attack,
    clips: wired
      .map((c) => ANIM_LIBRARY.find((a) => a.key === c.name || a.baked === c.rel))
      .filter((a): a is AnimClipDef => !!a && !!a.baked)
      .map(({ key, baked, category, loop, label }) => ({ key, baked, category, loop, label })),
  };
}

/** Every unique baked path referenced by the game catalogs (for anim-bank export). */
export function allBankClipRels(): string[] {
  const rels = new Set<string>();
  for (const pack of Object.values(ANIM_PACK_CLIPS)) {
    rels.add(pack.idle);
    rels.add(pack.walk);
    rels.add(pack.run);
    rels.add(pack.attack);
  }
  rels.add(SPRINT_CLIP);
  for (const entry of ANIM_LIBRARY) {
    if (entry.baked) rels.add(entry.baked);
  }
  return [...rels];
}