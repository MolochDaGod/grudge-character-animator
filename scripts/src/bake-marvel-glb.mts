/**
 * Retarget Marvel Rivals GLB animations → mixamorig rotation-only JSON for Heavy.
 *
 *   pnpm --filter @workspace/scripts run bake-marvel-glb
 *   pnpm --filter @workspace/scripts run bake-marvel-glb -- knockout jump-start
 */
import * as THREE from "three";
import { NodeIO } from "@gltf-transform/core";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { Blob as NodeBlob, File as NodeFile } from "node:buffer";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

globalThis.self = globalThis;
globalThis.window = globalThis;
if (!globalThis.Blob) globalThis.Blob = NodeBlob;
if (!globalThis.File) globalThis.File = NodeFile;
THREE.TextureLoader.prototype.load = function () {
  return new THREE.Texture();
};
THREE.ImageLoader.prototype.load = function () {
  return {};
};

const REPO = resolve(fileURLToPath(import.meta.url), "../../..");
const HEAVY_FBX = join(REPO, "artifacts/arpg-game/public/assets/grudges/heavy/heavy.fbx");
const BIP_FBX = join(
  REPO,
  "artifacts/character-viewer/.cache/BRB_Characters_customizable.FBX",
);
const ANIM_ROOT = join(REPO, "artifacts/arpg-game/public/assets/grudges/heavy/anim");
const BIP_ROOT = join(REPO, "artifacts/character-viewer/public/anims/baked");
const TMP_DIR = join(REPO, "artifacts/arpg-game/.cache/marvel-glb");

const DOWNLOADS = [
  join("D:", ".downloads", "magneto__marvel_rivals.glb"),
  join("D:", ".downloads", "invisible_women__marvel_rivals.glb"),
  join("D:", ".downloads", "venom__marvel_rivals (1).glb"),
  join("D:", ".downloads", "venom__marvel_rivals.glb"),
  join(process.env.USERPROFILE ?? "", ".downloads", "magneto__marvel_rivals.glb"),
  join(process.env.USERPROFILE ?? "", ".downloads", "invisible_women__marvel_rivals.glb"),
  join(process.env.USERPROFILE ?? "", "Downloads", "venom__marvel_rivals (1).glb"),
];

const MIXAMO_TO_MARVEL_PREFIX: Record<string, string> = {
  mixamorigHips: "pelvis_",
  mixamorigSpine: "spine_03_",
  mixamorigNeck: "neck_02_",
  mixamorigHead: "head_",
  mixamorigLeftShoulder: "clavicle_l_",
  mixamorigLeftArm: "upperarm_l_",
  mixamorigLeftForeArm: "lowerarm_l_",
  mixamorigLeftHand: "hand_l_",
  mixamorigRightShoulder: "clavicle_r_",
  mixamorigRightArm: "upperarm_r_",
  mixamorigRightForeArm: "lowerarm_r_",
  mixamorigRightHand: "hand_r_",
  mixamorigLeftUpLeg: "thigh_l_",
  mixamorigLeftLeg: "calf_l_",
  mixamorigLeftFoot: "foot_l_",
  mixamorigRightUpLeg: "thigh_r_",
  mixamorigRightLeg: "calf_r_",
  mixamorigRightFoot: "foot_r_",
};

const CHILD_FOR_DIR: Record<string, string> = {
  mixamorigSpine: "mixamorigNeck",
  mixamorigNeck: "mixamorigHead",
  mixamorigLeftShoulder: "mixamorigLeftArm",
  mixamorigLeftArm: "mixamorigLeftForeArm",
  mixamorigLeftForeArm: "mixamorigLeftHand",
  mixamorigRightShoulder: "mixamorigRightArm",
  mixamorigRightArm: "mixamorigRightForeArm",
  mixamorigRightForeArm: "mixamorigRightHand",
  mixamorigLeftUpLeg: "mixamorigLeftLeg",
  mixamorigLeftLeg: "mixamorigLeftFoot",
  mixamorigRightUpLeg: "mixamorigRightLeg",
  mixamorigRightLeg: "mixamorigRightFoot",
};

type MarvelSrc = "magneto" | "invisible" | "venom";

interface HarvestJob {
  slug: string;
  src: MarvelSrc;
  clip: string;
  /** mixamorig JSON pack folder under heavy/anim (and Bip001 baked subfolder). */
  pack: "marvel" | "venom";
}

const HARVEST: HarvestJob[] = [
  { slug: "idle-hero", src: "magneto", clip: "Idle_C", pack: "marvel" },
  { slug: "knockout-fall", src: "magneto", clip: "Knockout", pack: "marvel" },
  { slug: "knockout-float", src: "magneto", clip: "KnockOut_Float", pack: "marvel" },
  { slug: "jump-start", src: "magneto", clip: "Jump_Start_C", pack: "marvel" },
  { slug: "jump-fall", src: "magneto", clip: "Jump_Falling_C", pack: "marvel" },
  { slug: "jump-land", src: "magneto", clip: "Jump_Land_C", pack: "marvel" },
  { slug: "smash-recover", src: "magneto", clip: "SmashRecover", pack: "marvel" },
  { slug: "smash-lie-down", src: "magneto", clip: "SmashLieDown", pack: "marvel" },
  { slug: "giddiness", src: "magneto", clip: "Giddiness", pack: "marvel" },
  { slug: "death-forward-heavy", src: "magneto", clip: "DeathPose_F_Heavy", pack: "marvel" },
  { slug: "death-back-heavy", src: "magneto", clip: "DeathPose_B_Heavy", pack: "marvel" },
  { slug: "melee-attack", src: "magneto", clip: "103771_MeleeAttack", pack: "marvel" },
  { slug: "ability-attack-01", src: "magneto", clip: "103773_Attack01", pack: "marvel" },
  { slug: "reload-tactical", src: "magneto", clip: "103719_Reload", pack: "marvel" },
  { slug: "run-forward", src: "invisible", clip: "Run_Fwd_C", pack: "marvel" },
  { slug: "walk-forward", src: "invisible", clip: "Walk_Fwd_C", pack: "marvel" },
  { slug: "stop-forward", src: "invisible", clip: "Stop_Fwd_C", pack: "marvel" },
  { slug: "turn-left-90", src: "invisible", clip: "Turn_L90_C", pack: "marvel" },
  { slug: "turn-right-90", src: "invisible", clip: "Turn_R90_C", pack: "marvel" },
  { slug: "stealth-loop", src: "invisible", clip: "105071_Stealth_Loop", pack: "marvel" },
  { slug: "impact-loop", src: "invisible", clip: "105061_Impact_Loop", pack: "marvel" },
  // Venom — combat, symbiote mobility, traversal (all characters via Bip001 bake).
  { slug: "idle", src: "venom", clip: "Idle_C", pack: "venom" },
  { slug: "attack-01", src: "venom", clip: "103511_Attack01", pack: "venom" },
  { slug: "attack-02", src: "venom", clip: "103511_Attack02", pack: "venom" },
  { slug: "attack-03", src: "venom", clip: "103511_Attack03", pack: "venom" },
  { slug: "tentacles-01", src: "venom", clip: "103521_Tentacles_01", pack: "venom" },
  { slug: "tentacles-02", src: "venom", clip: "103521_Tentacles_02", pack: "venom" },
  { slug: "dash-left", src: "venom", clip: "103551_Dash_L", pack: "venom" },
  { slug: "dash-right", src: "venom", clip: "103551_Dash_R", pack: "venom" },
  { slug: "ground-flight-start", src: "venom", clip: "103551_Ground_Flight_Start_C", pack: "venom" },
  { slug: "ground-flight-loop", src: "venom", clip: "103551_Ground_Flight_Loop_C", pack: "venom" },
  { slug: "symbiote", src: "venom", clip: "103581_Symbiote", pack: "venom" },
  { slug: "devouring-start", src: "venom", clip: "103571_Devouring_Start", pack: "venom" },
  { slug: "devouring-loop", src: "venom", clip: "103571_Devouring_Loop", pack: "venom" },
  { slug: "wallrun", src: "venom", clip: "103501_Wallrun_F", pack: "venom" },
  { slug: "low-crawl", src: "venom", clip: "103501_LowCrawl_Move", pack: "venom" },
  { slug: "onwall-idle", src: "venom", clip: "Onwall_Idle", pack: "venom" },
  { slug: "shackle", src: "venom", clip: "103541_Shackle", pack: "venom" },
  { slug: "knockout-fall", src: "venom", clip: "Knockout", pack: "venom" },
  { slug: "knockout-float", src: "venom", clip: "KnockOut_Float", pack: "venom" },
  { slug: "hit-stagger", src: "venom", clip: "Giddiness", pack: "venom" },
  { slug: "smash-recover", src: "venom", clip: "SmashRecover", pack: "venom" },
  { slug: "jump-start", src: "venom", clip: "Jump_Start_C", pack: "venom" },
  { slug: "jump-fall", src: "venom", clip: "Jump_Falling_C", pack: "venom" },
  { slug: "jump-land", src: "venom", clip: "Jump_Land_C", pack: "venom" },
  { slug: "run-forward", src: "venom", clip: "Run_Fwd_C", pack: "venom" },
  { slug: "walk-forward", src: "venom", clip: "Walk_Fwd_C", pack: "venom" },
  { slug: "death-forward", src: "venom", clip: "DeathPose_F_Heavy", pack: "venom" },
];

const SRC_FILES: Record<MarvelSrc, string | undefined> = {
  magneto: DOWNLOADS.find((p) => /magneto/i.test(p) && existsSync(p)),
  invisible: DOWNLOADS.find((p) => /invisible/i.test(p) && existsSync(p)),
  venom: DOWNLOADS.find((p) => /venom/i.test(p) && existsSync(p)),
};

function loadFBX(path: string): THREE.Group {
  const buf = readFileSync(path);
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  return new FBXLoader().parse(ab, "") as THREE.Group;
}

function canonicalBoneMap(group: THREE.Object3D): Map<string, THREE.Bone> {
  const map = new Map<string, THREE.Bone>();
  const q = [...group.children];
  while (q.length) {
    const n = q.shift()!;
    if ((n as THREE.Bone).isBone && !map.has(n.name)) map.set(n.name, n as THREE.Bone);
    q.push(...n.children);
  }
  return map;
}

function resolveMarvelMap(srcBones: Map<string, THREE.Bone>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [mixamo, prefix] of Object.entries(MIXAMO_TO_MARVEL_PREFIX)) {
    const hit = [...srcBones.keys()].find((n) => n.startsWith(prefix));
    if (hit) out[mixamo] = hit;
  }
  return out;
}

function boneDepth(b: THREE.Bone): number {
  let d = 0;
  let cur: THREE.Object3D | null = b.parent;
  while (cur) {
    if ((cur as THREE.Bone).isBone) d++;
    cur = cur.parent;
  }
  return d;
}

function retarget(
  srcRoot: THREE.Object3D,
  clip: THREE.AnimationClip,
  targetBones: Map<string, THREE.Bone>,
  boneMap: Record<string, string>,
  childForDir: Record<string, string> = CHILD_FOR_DIR,
) {
  srcRoot.updateMatrixWorld(true);
  const srcBones = canonicalBoneMap(srcRoot);

  const srcBindWorld = new Map<string, THREE.Quaternion>();
  const srcBindPos = new Map<string, THREE.Vector3>();
  srcBones.forEach((b, name) => {
    srcBindWorld.set(name, b.getWorldQuaternion(new THREE.Quaternion()));
    srcBindPos.set(name, b.getWorldPosition(new THREE.Vector3()));
  });

  const tgtBindWorld = new Map<string, THREE.Quaternion>();
  const tgtBindLocal = new Map<string, THREE.Quaternion>();
  const tgtBindPos = new Map<string, THREE.Vector3>();
  targetBones.forEach((b, name) => {
    tgtBindWorld.set(name, b.getWorldQuaternion(new THREE.Quaternion()));
    tgtBindLocal.set(name, b.quaternion.clone());
    tgtBindPos.set(name, b.getWorldPosition(new THREE.Vector3()));
  });

  function resetTargetToBind() {
    targetBones.forEach((b, name) => b.quaternion.copy(tgtBindLocal.get(name)!));
    srcRoot.updateMatrixWorld(true);
  }

  const srcInterp = new Map<string, THREE.Interpolant>();
  for (const t of clip.tracks) {
    const dot = t.name.lastIndexOf(".");
    if (dot < 0 || t.name.slice(dot + 1) !== "quaternion") continue;
    srcInterp.set(t.name.slice(0, dot), t.createInterpolant());
  }

  const pairs: Array<{
    tgt: THREE.Bone;
    src: THREE.Bone;
    sBindInv: THREE.Quaternion;
    qFix: THREE.Quaternion;
    tBind: THREE.Quaternion;
  }> = [];

  for (const [tgtName, srcName] of Object.entries(boneMap)) {
    const tgt = targetBones.get(tgtName);
    const src = srcBones.get(srcName);
    if (!tgt || !src) continue;
    const sBind = srcBindWorld.get(srcName);
    const tBind = tgtBindWorld.get(tgtName);
    if (!sBind || !tBind) continue;
    const qFix = new THREE.Quaternion();
    const tChild = childForDir[tgtName];
    const sChild = tChild ? boneMap[tChild] : null;
    if (tChild && sChild) {
      const tDir = tgtBindPos.get(tChild)?.clone().sub(tgtBindPos.get(tgtName)!);
      const sDir = srcBindPos.get(sChild)?.clone().sub(srcBindPos.get(srcName)!);
      if (tDir && sDir && tDir.lengthSq() > 1e-8 && sDir.lengthSq() > 1e-8) {
        qFix.setFromUnitVectors(tDir.normalize(), sDir.normalize());
      }
    }
    pairs.push({ tgt, src, sBindInv: sBind.clone().invert(), qFix, tBind });
  }
  pairs.sort((a, b) => boneDepth(a.tgt) - boneDepth(b.tgt));

  const fps = 30;
  const numFrames = Math.max(2, Math.round(clip.duration * fps));
  const dt = clip.duration / (numFrames - 1);
  const times = new Float32Array(numFrames);
  const quats = pairs.map(() => new Float32Array(numFrames * 4));

  const qWorld = new THREE.Quaternion();
  const qParInv = new THREE.Quaternion();
  const qLocal = new THREE.Quaternion();
  const srcCur = new THREE.Quaternion();

  resetTargetToBind();

  for (let f = 0; f < numFrames; f++) {
    const t = f * dt;
    times[f] = t;
    for (const [name, interp] of srcInterp) {
      const b = srcBones.get(name);
      if (!b) continue;
      interp.evaluate(t);
      const r = interp.resultBuffer;
      b.quaternion.set(r[0], r[1], r[2], r[3]);
    }
    srcRoot.updateMatrixWorld(true);

    for (let i = 0; i < pairs.length; i++) {
      const { tgt, src, sBindInv, qFix, tBind } = pairs[i];
      src.getWorldQuaternion(srcCur);
      qWorld.copy(srcCur).multiply(sBindInv).multiply(qFix).multiply(tBind);
      if (tgt.parent) {
        tgt.parent.getWorldQuaternion(qParInv).invert();
        qLocal.copy(qParInv).multiply(qWorld);
      } else {
        qLocal.copy(qWorld);
      }
      tgt.quaternion.copy(qLocal);
      tgt.updateMatrixWorld(true);
      quats[i][f * 4] = qLocal.x;
      quats[i][f * 4 + 1] = qLocal.y;
      quats[i][f * 4 + 2] = qLocal.z;
      quats[i][f * 4 + 3] = qLocal.w;
    }
  }

  resetTargetToBind();

  const tracks = pairs.map(
    (p, i) =>
      new THREE.QuaternionKeyframeTrack(
        `${p.tgt.name}.quaternion`,
        times,
        quats[i],
      ),
  );
  const out = new THREE.AnimationClip(clip.name || "clip", clip.duration, tracks);

  let moving = false;
  if (quats.length) {
    const a = quats[0].slice(0, 4);
    const m = quats[0].slice((numFrames >> 1) * 4, (numFrames >> 1) * 4 + 4);
    moving = a.some((v, k) => Math.abs(v - m[k]) > 1e-3);
  }
  return { clip: out, pairs: pairs.length, frames: numFrames, moving };
}

/** Bip001 ← mixamorig (heavy bind) for universal race/NPC/world clips. */
const BIP_BONE_MAP: Record<string, string> = {
  Bip001_Pelvis: "mixamorigHips",
  Bip001_Spine: "mixamorigSpine",
  Bip001_Neck: "mixamorigNeck",
  Bip001_Head: "mixamorigHead",
  Bip001_L_Clavicle: "mixamorigLeftShoulder",
  Bip001_L_UpperArm: "mixamorigLeftArm",
  Bip001_L_Forearm: "mixamorigLeftForeArm",
  Bip001_L_Hand: "mixamorigLeftHand",
  Bip001_R_Clavicle: "mixamorigRightShoulder",
  Bip001_R_UpperArm: "mixamorigRightArm",
  Bip001_R_Forearm: "mixamorigRightForeArm",
  Bip001_R_Hand: "mixamorigRightHand",
  Bip001_L_Thigh: "mixamorigLeftUpLeg",
  Bip001_L_Calf: "mixamorigLeftLeg",
  Bip001_L_Foot: "mixamorigLeftFoot",
  Bip001_L_Toe0: "mixamorigLeftToeBase",
  Bip001_R_Thigh: "mixamorigRightUpLeg",
  Bip001_R_Calf: "mixamorigRightLeg",
  Bip001_R_Foot: "mixamorigRightFoot",
  Bip001_R_Toe0: "mixamorigRightToeBase",
};

const BIP_CHILD_FOR_DIR: Record<string, string> = {
  Bip001_Spine: "Bip001_Neck",
  Bip001_Neck: "Bip001_Head",
  Bip001_L_Clavicle: "Bip001_L_UpperArm",
  Bip001_L_UpperArm: "Bip001_L_Forearm",
  Bip001_L_Forearm: "Bip001_L_Hand",
  Bip001_R_Clavicle: "Bip001_R_UpperArm",
  Bip001_R_UpperArm: "Bip001_R_Forearm",
  Bip001_R_Forearm: "Bip001_R_Hand",
  Bip001_L_Thigh: "Bip001_L_Calf",
  Bip001_L_Calf: "Bip001_L_Foot",
  Bip001_R_Thigh: "Bip001_R_Calf",
  Bip001_R_Calf: "Bip001_R_Foot",
};

function retargetToBip001(
  mixamoRoot: THREE.Object3D,
  clip: THREE.AnimationClip,
  bipBones: Map<string, THREE.Bone>,
): THREE.AnimationClip {
  return retarget(mixamoRoot, clip, bipBones, BIP_BONE_MAP, BIP_CHILD_FOR_DIR).clip;
}

/** Strip meshes/textures so THREE.GLTFLoader can parse skeleton + one clip quickly. */
async function writeSkeletonClipGlb(
  sourcePath: string,
  clipName: string,
  outPath: string,
): Promise<void> {
  const io = new NodeIO();
  const doc = await io.read(sourcePath);
  const root = doc.getRoot();

  const keep = root.listAnimations().find((a) => a.getName() === clipName);
  if (!keep) throw new Error(`clip not found: ${clipName}`);

  for (const anim of root.listAnimations()) {
    if (anim !== keep) anim.dispose();
  }
  for (const mesh of [...root.listMeshes()]) mesh.dispose();
  for (const mat of [...root.listMaterials()]) mat.dispose();
  for (const tex of [...root.listTextures()]) tex.dispose();

  mkdirSync(dirname(outPath), { recursive: true });
  await io.write(outPath, doc);
}

async function loadSkeletonGlb(path: string): Promise<{
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
}> {
  const buf = readFileSync(path);
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  const gltf = await new Promise<{
    scene: THREE.Group;
    animations: THREE.AnimationClip[];
  }>((resolve, reject) => {
    new GLTFLoader().parse(ab, "", resolve, reject);
  });
  return gltf;
}

async function main() {
  if (!existsSync(HEAVY_FBX)) {
    console.error(`[bake-marvel] missing target: ${HEAVY_FBX}`);
    process.exit(1);
  }
  if (!existsSync(BIP_FBX)) {
    console.error(`[bake-marvel] missing Bip001 ref: ${BIP_FBX}`);
    process.exit(1);
  }

  const filters = process.argv.slice(2).map((s) => s.toLowerCase());
  const jobs = filters.length
    ? HARVEST.filter(
        (j) =>
          filters.some(
            (f) => j.slug.includes(f) || j.pack.includes(f) || j.src.includes(f),
          ),
      )
    : HARVEST;

  const targetRoot = loadFBX(HEAVY_FBX);
  targetRoot.updateMatrixWorld(true);
  const targetBones = canonicalBoneMap(targetRoot);
  const mixamorigBones = new Map(
    [...targetBones.entries()].filter(([n]) => /^mixamorig/i.test(n)),
  );
  console.log(`[bake-marvel] target mixamorig bones: ${mixamorigBones.size}`);

  const bipRoot = loadFBX(BIP_FBX);
  bipRoot.updateMatrixWorld(true);
  const bipBones = canonicalBoneMap(bipRoot);
  console.log(
    `[bake-marvel] Bip001 bones: ${bipBones.size} (${[...bipBones.keys()].filter((n) => n in BIP_BONE_MAP).length} mappable)`,
  );

  mkdirSync(ANIM_ROOT, { recursive: true });
  mkdirSync(BIP_ROOT, { recursive: true });
  mkdirSync(TMP_DIR, { recursive: true });

  const boneMapCache = new Map<string, Record<string, string>>();
  let ok = 0;
  let failed = 0;

  for (const job of jobs) {
    const glbPath = SRC_FILES[job.src];
    if (!glbPath) {
      console.warn(`[bake-marvel] skip ${job.slug}: missing ${job.src} GLB`);
      failed++;
      continue;
    }

    const tmpGlb = join(TMP_DIR, `${job.src}__${job.slug}.glb`);
    try {
      await writeSkeletonClipGlb(glbPath, job.clip, tmpGlb);
      const gltf = await loadSkeletonGlb(tmpGlb);

      if (!boneMapCache.has(glbPath)) {
        const map = resolveMarvelMap(canonicalBoneMap(gltf.scene));
        boneMapCache.set(glbPath, map);
        console.log(
          `[bake-marvel] ${job.src} bone map: ${Object.keys(map).length}/20`,
        );
      }

      const srcClip = gltf.animations[0];
      if (!srcClip) throw new Error("no animation in skeleton GLB");

      const { clip, pairs, frames, moving } = retarget(
        gltf.scene,
        srcClip,
        mixamorigBones,
        boneMapCache.get(glbPath)!,
      );
      clip.name = job.slug;
      const bipClip = retargetToBip001(targetRoot, clip, bipBones);
      bipClip.name = job.slug;

      const outDir = join(ANIM_ROOT, job.pack);
      mkdirSync(outDir, { recursive: true });
      writeFileSync(
        join(outDir, `${job.slug}.json`),
        JSON.stringify(THREE.AnimationClip.toJSON(clip)),
      );
      const bipDir = join(BIP_ROOT, job.pack);
      mkdirSync(bipDir, { recursive: true });
      writeFileSync(
        join(bipDir, `${job.slug}.json`),
        JSON.stringify(THREE.AnimationClip.toJSON(bipClip)),
      );
      ok++;
      console.log(
        `[bake-marvel] ✓ ${job.slug} ← ${job.clip}  pairs=${pairs} frames=${frames} motion=${moving ? "Y" : "n"}`,
      );
    } catch (e) {
      failed++;
      console.error(
        `[bake-marvel] ✗ ${job.slug}: ${e instanceof Error ? e.message : e}`,
      );
    }
  }

  try {
    rmSync(TMP_DIR, { recursive: true, force: true });
  } catch {
    /* cache cleanup optional */
  }

  console.log(
    `\n[bake-marvel] done: ${ok} baked, ${failed} failed → ${ANIM_ROOT} + ${BIP_ROOT}`,
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});