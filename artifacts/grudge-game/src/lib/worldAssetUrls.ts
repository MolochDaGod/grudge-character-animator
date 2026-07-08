// URL computation for the /world asset prefetch (see prefetchWorld.ts). Kept in
// its own module so the character-kit data tables it pulls in (RACE_ASSETS,
// RACE_GEAR_PRESETS, ANIM_PACK_CLIPS) land in a lazily-loaded chunk rather than
// the codex entry bundle — this only loads when assets are actually being warmed.
import {
  ANIM_PACK_CLIPS,
  asAnimPack,
  bakedClipUrl,
  getPreset,
  RACE_ASSETS,
  resolveAssetUrl,
  SPRINT_CLIP,
} from "@workspace/character-kit";
import { prefabBakedGlbUrl, PREFAB_BY_ID } from "@workspace/game-content";
import { usePanelStore } from "@/state/panelStore";
import { presetForLoadout } from "@/lib/loadoutPreset";

// Generic walk clip the world's blend tree always loads, mirroring GameCharacter's
// WALK_CLIP. Kept here so the prefetch warms the exact same locomotion set the
// character load fetches (loadCharacterModel + texture + idle/walk/run/sprint/attack).
const WALK_CLIP = "locomotion/walking";

// The full set of asset URLs GameCharacter fetches for the current persisted
// race + loadout, resolved against the configured asset host. Order/contents
// mirror the Promise.all in GameCharacter's load effect.
export function defaultLoadoutAssetUrls(): string[] {
  const { race, selectedLoadout, activePrefabId } = usePanelStore.getState();
  if (activePrefabId && PREFAB_BY_ID[activePrefabId]) {
    return [resolveAssetUrl(prefabBakedGlbUrl(activePrefabId))];
  }
  const asset = RACE_ASSETS[race];
  const preset = getPreset(race, presetForLoadout(selectedLoadout));
  const pack = ANIM_PACK_CLIPS[asAnimPack(preset.animPack)];

  return [
    resolveAssetUrl(asset.modelUrl),
    resolveAssetUrl(asset.textureUrl),
    bakedClipUrl(pack.idle),
    bakedClipUrl(WALK_CLIP),
    bakedClipUrl(pack.run),
    bakedClipUrl(SPRINT_CLIP),
    bakedClipUrl(pack.attack),
  ];
}
