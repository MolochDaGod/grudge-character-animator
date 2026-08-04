/**
 * Native Meshy toon pirate lords — skinned GLBs with per-character idle/walk/run.
 *
 * Source packs (unzipped from D:\Games\Models):
 *   racalvintoon.zip       → King of Pirates biped
 *   cptjohnwaynetoon.zip   → Gadgeteer Pathfinder biped
 *   scourgefaithtoon.zip   → Crimson Warbrute biped
 *
 * Installed under /assets/world/pirate-lords/toon/
 *   {id}-character.glb  · {id}-idle.glb · {id}-walk.glb · {id}-run.glb
 *
 * Pathfinding owns XZ (hip root position tracks stripped). Height fit → 2.0 m SI.
 */
import * as THREE from "three";
import { prepareMixamoClip } from "./mixamoMotionPack";
import { createGltfLoader } from "../../lib/gltfLoader";
import {
  fitPirateLord,
  reGroundAfterAnimSample,
  PIRATE_LORD_HEIGHT_M,
} from "../../lib/siCharacterFit";

const TOON_BASE = "/assets/world/pirate-lords/toon";

export interface ToonLordAssets {
  character: string;
  idle: string;
  walk: string;
  run: string;
}

export const TOON_LORD_ASSETS: Record<string, ToonLordAssets> = {
  racalvin: {
    character: `${TOON_BASE}/racalvin-character.glb`,
    idle: `${TOON_BASE}/racalvin-idle.glb`,
    walk: `${TOON_BASE}/racalvin-walk.glb`,
    run: `${TOON_BASE}/racalvin-run.glb`,
  },
  scourge: {
    character: `${TOON_BASE}/scourge-character.glb`,
    idle: `${TOON_BASE}/scourge-idle.glb`,
    walk: `${TOON_BASE}/scourge-walk.glb`,
    run: `${TOON_BASE}/scourge-run.glb`,
  },
  johnwayne: {
    character: `${TOON_BASE}/johnwayne-character.glb`,
    idle: `${TOON_BASE}/johnwayne-idle.glb`,
    walk: `${TOON_BASE}/johnwayne-walk.glb`,
    run: `${TOON_BASE}/johnwayne-run.glb`,
  },
};

export interface BuiltToonLord {
  root: THREE.Group;
  mixer: THREE.AnimationMixer;
  idleAction: THREE.AnimationAction;
  walkAction: THREE.AnimationAction;
  runAction: THREE.AnimationAction | null;
  heightM: number;
  setGait: (moving: boolean, speed01?: number) => void;
  pipeline: string;
  actions: Record<string, THREE.AnimationAction>;
}

function collectBoneNames(root: THREE.Object3D): Set<string> {
  const names = new Set<string>();
  root.traverse((o) => {
    if ((o as THREE.Bone).isBone) names.add(o.name);
  });
  return names;
}

function prepMaterials(root: THREE.Object3D): void {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.castShadow = true;
    m.receiveShadow = true;
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    for (const mat of mats) {
      if (!mat) continue;
      const sm = mat as THREE.MeshStandardMaterial;
      if (sm.map) sm.map.colorSpace = THREE.SRGBColorSpace;
      if (sm.emissiveMap) sm.emissiveMap.colorSpace = THREE.SRGBColorSpace;
    }
  });
}

async function loadFirstClip(url: string): Promise<THREE.AnimationClip | null> {
  try {
    const loader = await createGltfLoader();
    const gltf = await loader.loadAsync(url);
    const clip = gltf.animations?.[0];
    return clip ? clip.clone() : null;
  } catch (e) {
    console.warn("[toonPirateLord] clip fail", url, e);
    return null;
  }
}

/**
 * Prefer skinned mesh from Character_output; fall back to walk-withSkin mesh
 * if character has no skeleton (rare).
 */
async function loadCharacterRoot(
  characterUrl: string,
  walkUrl: string,
): Promise<THREE.Group> {
  const loader = await createGltfLoader();
  try {
    const gltf = await loader.loadAsync(characterUrl);
    const scene = gltf.scene as THREE.Group;
    let hasSkin = false;
    scene.traverse((o) => {
      if ((o as THREE.SkinnedMesh).isSkinnedMesh) hasSkin = true;
    });
    if (hasSkin) return scene;
  } catch (e) {
    console.warn("[toonPirateLord] character fail, try walk mesh", e);
  }
  const walkGltf = await loader.loadAsync(walkUrl);
  return walkGltf.scene as THREE.Group;
}

export async function buildToonPirateLord(opts: {
  toonId: keyof typeof TOON_LORD_ASSETS;
  heightM?: number;
  lordId: string;
}): Promise<BuiltToonLord> {
  const assets = TOON_LORD_ASSETS[opts.toonId];
  if (!assets) throw new Error(`unknown toon lord ${opts.toonId}`);

  const meshRoot = await loadCharacterRoot(assets.character, assets.walk);
  prepMaterials(meshRoot);
  // SI: unit decade unclamped + fit to 2.0 m + feet on ground BEFORE anim bind
  const targetH = opts.heightM ?? PIRATE_LORD_HEIGHT_M;
  fitPirateLord(meshRoot, opts.lordId);

  const boneNames = collectBoneNames(meshRoot);
  if (boneNames.size < 8) {
    console.warn(
      `[toonPirateLord] ${opts.lordId} thin bone set`,
      boneNames.size,
    );
  }

  const [idleRaw, walkRaw, runRaw] = await Promise.all([
    loadFirstClip(assets.idle),
    loadFirstClip(assets.walk),
    loadFirstClip(assets.run),
  ]);

  // Fallback chain: walk → idle → empty
  const fallback =
    walkRaw ||
    idleRaw ||
    new THREE.AnimationClip("toon_fallback", 1, []);

  const idleClip = prepareMixamoClip(
    idleRaw || fallback,
    boneNames,
    "idle",
  );
  const walkClip = prepareMixamoClip(
    walkRaw || fallback,
    boneNames,
    "walk",
  );
  const runClip = prepareMixamoClip(
    runRaw || walkRaw || fallback,
    boneNames,
    "run",
  );

  if (idleClip.tracks.length < 4 || walkClip.tracks.length < 4) {
    console.warn(
      `[toonPirateLord] ${opts.lordId} thin tracks idle=${idleClip.tracks.length} walk=${walkClip.tracks.length} bones=${boneNames.size}`,
      [...boneNames].slice(0, 12),
    );
  }

  const outer = new THREE.Group();
  outer.name = `toon_pirate_lord_${opts.lordId}`;
  outer.add(meshRoot);

  const mixer = new THREE.AnimationMixer(meshRoot);
  const idleAction = mixer.clipAction(idleClip);
  const walkAction = mixer.clipAction(walkClip);
  const runAction = mixer.clipAction(runClip);

  idleAction.setLoop(THREE.LoopRepeat, Infinity);
  walkAction.setLoop(THREE.LoopRepeat, Infinity);
  runAction.setLoop(THREE.LoopRepeat, Infinity);
  idleAction.play();
  idleAction.setEffectiveWeight(1);
  walkAction.play();
  walkAction.setEffectiveWeight(0);
  runAction.play();
  runAction.setEffectiveWeight(0);

  // Sample idle once then re-ground (anim can lift hips)
  mixer.update(1 / 30);
  reGroundAfterAnimSample(meshRoot, 0);

  const setGait = (moving: boolean, speed01 = 0.5) => {
    if (!moving) {
      idleAction.setEffectiveWeight(1);
      walkAction.setEffectiveWeight(0);
      runAction.setEffectiveWeight(0);
      return;
    }
    const run = speed01 > 0.72;
    idleAction.setEffectiveWeight(0);
    walkAction.setEffectiveWeight(run ? 0 : 1);
    runAction.setEffectiveWeight(run ? 1 : 0);
  };

  outer.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(outer);
  const heightM = Math.max(box.getSize(new THREE.Vector3()).y, 0.01);
  if (heightM < targetH * 0.7 || heightM > targetH * 1.4) {
    console.warn(
      `[toonPirateLord] ${opts.lordId} height ${heightM.toFixed(2)}m vs target ${targetH}m — re-fit`,
    );
    fitPirateLord(meshRoot, `${opts.lordId}-refit`);
    mixer.update(1 / 30);
    reGroundAfterAnimSample(meshRoot, 0);
  }

  return {
    root: outer,
    mixer,
    idleAction,
    walkAction,
    runAction,
    heightM: Math.max(
      new THREE.Box3().setFromObject(outer).getSize(new THREE.Vector3()).y,
      0.01,
    ),
    setGait,
    pipeline: `meshy-toon/${opts.toonId}`,
    actions: {
      idle: idleAction,
      walk: walkAction,
      run: runAction,
    },
  };
}
