import * as THREE from "three";

// Animation packs match the gear-preset `animPack` field. Each pack maps to a
// set of pre-baked Bip001 clips (idle / walk / run / attack). The clips were
// retargeted offline to Bip001 by the viewer's bake tool and shipped as JSON
// under `/anims/baked/<rel>.json`; we load them directly (no runtime retarget).
export type AnimPack = "magic" | "sword_shield" | "longbow" | "unarmed";

export interface LoadoutClips {
  idle: string;
  walk: string;
  run: string;
  attack: string;
}

// Paths are relative to `/anims/baked/`, WITHOUT the `.json` extension. Every
// path below is verified to exist on disk (see character-viewer/public/anims/baked).
export const ANIM_PACK_CLIPS: Record<AnimPack, LoadoutClips> = {
  unarmed: {
    idle: "unarmed/fight_idle",
    walk: "locomotion/walking",
    run: "locomotion/running",
    attack: "unarmed/punching",
  },
  magic: {
    idle: "magic/standing idle",
    walk: "locomotion/walking",
    run: "magic/Standing Run Forward",
    attack: "magic/standing 1h cast spell 01",
  },
  sword_shield: {
    idle: "sword_shield/sword and shield idle",
    walk: "locomotion/walking",
    run: "sword_shield/sword and shield run",
    attack: "sword_shield/sword and shield attack",
  },
  longbow: {
    idle: "longbow/standing idle 01",
    walk: "locomotion/walking",
    run: "longbow/standing run forward",
    attack: "longbow/standing aim recoil",
  },
};

export function asAnimPack(value: string): AnimPack {
  return value in ANIM_PACK_CLIPS ? (value as AnimPack) : "unarmed";
}

// Build the absolute URL for a baked clip. `assetBase` lets a caller served from
// a sub-path resolve assets that live under another artifact's root; the default
// ("") yields a root-relative URL.
export function bakedClipUrl(rel: string, assetBase = ""): string {
  return `${assetBase}/anims/baked/${rel}.json`;
}

// Rotation-only conformation — bone lengths come from the MODEL skeleton, motion
// (rotations) comes from the clip. Ported from AnimationLoader.tsx
// (toRotationOnlyClip). Baked Bip001 clips are already rotation-only, so this is
// effectively a no-op for them, but it stays as a safety net.
export function toRotationOnlyClip(clip: THREE.AnimationClip): THREE.AnimationClip {
  const tracks = clip.tracks.filter((t) => t.name.endsWith(".quaternion"));
  return new THREE.AnimationClip(clip.name, clip.duration, tracks);
}

// Fetch + parse a baked Bip001 clip as a rotation-only AnimationClip.
export async function loadBakedClip(rel: string, assetBase = ""): Promise<THREE.AnimationClip> {
  const url = bakedClipUrl(rel, assetBase);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`baked clip ${url}: HTTP ${res.status}`);
  const json = await res.json();
  return toRotationOnlyClip(THREE.AnimationClip.parse(json));
}
