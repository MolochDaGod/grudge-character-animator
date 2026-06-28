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
const OUT_DIR = join(REPO, "artifacts/arpg-game/public/assets/grudges/heavy/anim/marvel");
const TMP_DIR = join(REPO, "artifacts/arpg-game/.cache/marvel-glb");

const DOWNLOADS = [
  join("D:", ".downloads", "magneto__marvel_rivals.glb"),
  join("D:", ".downloads", "invisible_women__marvel_rivals.glb"),
  join(process.env.USERPROFILE ?? "", ".downloads", "magneto__marvel_rivals.glb"),
  join(process.env.USERPROFILE ?? "", ".downloads", "invisible_women__marvel_rivals.glb"),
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

interface HarvestJob {
  slug: string;
  src: "magneto" | "invisible";
  clip: string;
}

const HARVEST: HarvestJob[] = [
  { slug: "idle-hero", src: "magneto", clip: "Idle_C" },
  { slug: "knockout-fall", src: "magneto", clip: "Knockout" },
  { slug: "knockout-float", src: "magneto", clip: "KnockOut_Float" },
  { slug: "jump-start", src: "magneto", clip: "Jump_Start_C" },
  { slug: "jump-fall", src: "magneto", clip: "Jump_Falling_C" },
  { slug: "jump-land", src: "magneto", clip: "Jump_Land_C" },
  { slug: "smash-recover", src: "magneto", clip: "SmashRecover" },
  { slug: "smash-lie-down", src: "magneto", clip: "SmashLieDown" },
  { slug: "giddiness", src: "magneto", clip: "Giddiness" },
  { slug: "death-forward-heavy", src: "magneto", clip: "DeathPose_F_Heavy" },
  { slug: "death-back-heavy", src: "magneto", clip: "DeathPose_B_Heavy" },
  { slug: "melee-attack", src: "magneto", clip: "103771_MeleeAttack" },
  { slug: "ability-attack-01", src: "magneto", clip: "103773_Attack01" },
  { slug: "reload-tactical", src: "magneto", clip: "103719_Reload" },
  { slug: "run-forward", src: "invisible", clip: "Run_Fwd_C" },
  { slug: "walk-forward", src: "invisible", clip: "Walk_Fwd_C" },
  { slug: "stop-forward", src: "invisible", clip: "Stop_Fwd_C" },
  { slug: "turn-left-90", src: "invisible", clip: "Turn_L90_C" },
  { slug: "turn-right-90", src: "invisible", clip: "Turn_R90_C" },
  { slug: "stealth-loop", src: "invisible", clip: "105071_Stealth_Loop" },
  { slug: "impact-loop", src: "invisible", clip: "105061_Impact_Loop" },
];

const SRC_FILES: Record<HarvestJob["src"], string | undefined> = {
  magneto: DOWNLOADS.find((p) => /magneto/i.test(p) && existsSync(p)),
  invisible: DOWNLOADS.find((p) => /invisible/i.test(p) && existsSync(p)),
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
    const tChild = CHILD_FOR_DIR[tgtName];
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

  const filters = process.argv.slice(2).map((s) => s.toLowerCase());
  const jobs = filters.length
    ? HARVEST.filter((j) => filters.some((f) => j.slug.includes(f)))
    : HARVEST;

  const targetRoot = loadFBX(HEAVY_FBX);
  targetRoot.updateMatrixWorld(true);
  const targetBones = canonicalBoneMap(targetRoot);
  const mixamorigBones = new Map(
    [...targetBones.entries()].filter(([n]) => /^mixamorig/i.test(n)),
  );
  console.log(`[bake-marvel] target mixamorig bones: ${mixamorigBones.size}`);

  mkdirSync(OUT_DIR, { recursive: true });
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
      writeFileSync(
        join(OUT_DIR, `${job.slug}.json`),
        JSON.stringify(THREE.AnimationClip.toJSON(clip)),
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

  console.log(`\n[bake-marvel] done: ${ok} baked, ${failed} failed → ${OUT_DIR}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});