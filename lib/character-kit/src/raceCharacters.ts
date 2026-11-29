// Fantasy race loaders for the arpg-game TPS lab — Toon RTS GLB via deployGrudge6.
// Do NOT load author FBX as play. Do NOT rename bones to mixamorig.

import * as THREE from "three";
import { fleetRaceToKitId, deployGrudge6 } from "./deployGrudge6";
import type { PresetId } from "./gearPresets";
import type { LoadedHeavy } from "./heavyLoad";

/** Load one Toon RTS play kit for the arpg TPS controller. */
export async function loadRaceCharacter(
  raceId: string,
  opts: { presetId?: PresetId } = {},
): Promise<LoadedHeavy> {
  const id = fleetRaceToKitId(String(raceId));
  const presetId = opts.presetId ?? "unarmed";
  const deployed = await deployGrudge6({
    raceId: id,
    presetId,
    preferProductionGlb: true,
    loadAnimPack: true,
    // Same-origin /asset-packs rewrite on arpg-game (R2 has no CORS).
    cdn: "",
    label: `arpg-toon:${id}:${presetId}`,
  });

  const meshNames: string[] = [];
  deployed.model.traverse((child) => {
    if ((child as THREE.Mesh).isMesh && child.visible && child.name) {
      meshNames.push(child.name);
    }
  });

  const mixer = deployed.mixer ?? new THREE.AnimationMixer(deployed.root);
  return {
    group: deployed.root,
    mixer,
    meshNames,
    animProfile: "baked-bip001",
    animPack: deployed.animPack,
    kitEmbeddedWeapons: true,
  };
}