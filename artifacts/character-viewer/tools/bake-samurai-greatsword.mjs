// Offline samurai → Bip001 rotation-only bake (no full GLTFLoader texture path)
// Parses GLB JSON + accessors for animation tracks only.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ARTIFACT = join(__dirname, "..");

const SAMURAI_TO_BIP001 = {
  Core_01: "Bip001_Pelvis",
  Belly_02: "Bip001_Spine",
  Cheast_03: "Bip001_Spine1",
  Nesk_04: "Bip001_Neck",
  Head_05: "Bip001_Head",
  L_Arm_A_06: "Bip001_L_Clavicle",
  L_Arm_B_07: "Bip001_L_UpperArm",
  L_Arm_C_08: "Bip001_L_Forearm",
  L_Arm_D_09: "Bip001_L_Hand",
  R_Arm_A_020: "Bip001_R_Clavicle",
  R_Arm_B_021: "Bip001_R_UpperArm",
  R_Arm_C_022: "Bip001_R_Forearm",
  R_Arm_D_023: "Bip001_R_Hand",
  L_Leg_A_00: "Bip001_L_Thigh",
  L_Leg_B_035: "Bip001_L_Calf",
  L_Leg_C_036: "Bip001_L_Foot",
  L_Leg_D_037: "Bip001_L_Toe0",
  R_Leg_A_039: "Bip001_R_Thigh",
  R_Leg_B_040: "Bip001_R_Calf",
  R_Leg_C_041: "Bip001_R_Foot",
  R_Leg_D_042: "Bip001_R_Toe0",
};

const CLIP_RENAME = {
  "1Attack": "gs_samurai_dash_opener",
  "2Combo_1": "gs_samurai_combo_a",
  "3Combo_2": "gs_samurai_combo_b",
  "4Combo_3": "gs_samurai_teleport_strike",
  "5Idle": "gs_samurai_idle",
  "6Idle_sword": "gs_samurai_idle_sword",
  "7Jump": "gs_samurai_jump",
  "8Jump_sword": "gs_samurai_jump_sword",
  "9Rurring": "gs_samurai_run",
  "10Rurring_sword": "gs_samurai_run_sword",
  "11Sword_On": "gs_samurai_sword_on",
  "11Sword_Off": "gs_samurai_sword_off",
  "12Walking": "gs_samurai_walk",
  "13Walking_Sword": "gs_samurai_walk_sword",
};

const SRC = [
  join(process.env.USERPROFILE || "", "Documents/sworattackssamurai.glb"),
  "F:/GitHub/GrudgeBuilder/client/public/models/warlords/ingest/anims/combat/sworattackssamurai.glb",
].find((p) => existsSync(p));

const OUT_DIRS = [
  join(ARTIFACT, "public/anims/baked/greatsword_samurai"),
  "F:/GitHub/GrudgeBuilder/client/public/anims/baked/greatsword_samurai",
  "F:/GitHub/GrudgeBuilder/client/public/models/warlords/ingest/anims/combat/baked",
];

function parseGlb(path) {
  const buf = readFileSync(path);
  const magic = buf.toString("utf8", 0, 4);
  if (magic !== "glTF") throw new Error("not glb");
  const jsonLen = buf.readUInt32LE(12);
  const jsonStart = 20;
  const jsonStr = buf.toString("utf8", jsonStart, jsonStart + jsonLen).replace(/\0/g, "");
  const gltf = JSON.parse(jsonStr);
  // binary chunk after JSON chunk
  const binChunkStart = jsonStart + jsonLen;
  // align to 4
  let off = binChunkStart;
  // may need pad
  while (off % 4 !== 0) off++;
  const binLen = buf.readUInt32LE(off);
  const binType = buf.readUInt32LE(off + 4);
  const binStart = off + 8;
  const binary = buf.subarray(binStart, binStart + binLen);
  return { gltf, binary };
}

function accessorData(gltf, binary, accessorIndex) {
  const acc = gltf.accessors[accessorIndex];
  const bv = gltf.bufferViews[acc.bufferView];
  const start = (bv.byteOffset || 0) + (acc.byteOffset || 0);
  const comps = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[acc.type] || 1;
  const count = acc.count * comps;
  // component types
  let arr;
  if (acc.componentType === 5126) {
    // FLOAT
    arr = new Float32Array(binary.buffer, binary.byteOffset + start, count);
  } else if (acc.componentType === 5123) {
    arr = new Uint16Array(binary.buffer, binary.byteOffset + start, count);
  } else if (acc.componentType === 5125) {
    arr = new Uint32Array(binary.buffer, binary.byteOffset + start, count);
  } else {
    arr = new Float32Array(binary.buffer, binary.byteOffset + start, count);
  }
  return Array.from(arr);
}

function mapBone(name) {
  if (SAMURAI_TO_BIP001[name]) return SAMURAI_TO_BIP001[name];
  return null;
}

function main() {
  if (!SRC) {
    console.error("source missing");
    process.exit(1);
  }
  console.log("[bake] source", SRC);
  const { gltf, binary } = parseGlb(SRC);
  const nodes = gltf.nodes || [];
  const anims = gltf.animations || [];
  console.log("[bake] animations", anims.map((a) => a.name).join(", "));

  for (const d of OUT_DIRS) mkdirSync(d, { recursive: true });

  const manifest = {
    pack: "greatsword_samurai",
    source: "sworattackssamurai.glb",
    sourceSkeleton: "Core_01",
    targetSkeleton: "Bip001",
    bakedAt: new Date().toISOString(),
    bestPractices: {
      positionTracks: "stripped — no hip-float",
      naming: "gs_samurai_*",
      ground: "runtime feet y=0 + pelvis XZ center on kit",
      units: "1 unit = 1 m after kit fit 1.8m human",
    },
    boneMap: SAMURAI_TO_BIP001,
    clips: [],
  };

  for (const anim of anims) {
    const outName = CLIP_RENAME[anim.name] || anim.name;
    const tracks = [];
    let mapped = 0;
    let stripped = 0;
    for (const ch of anim.channels || []) {
      const path = ch.target?.path; // translation | rotation | scale
      const nodeIdx = ch.target?.node;
      const nodeName = nodes[nodeIdx]?.name || "";
      if (path === "translation" || path === "scale") {
        stripped++;
        continue;
      }
      if (path !== "rotation") continue;
      const tgt = mapBone(nodeName);
      if (!tgt) continue;
      const sampler = anim.samplers[ch.sampler];
      const times = accessorData(gltf, binary, sampler.input);
      const values = accessorData(gltf, binary, sampler.output);
      // glTF quats are xy zw
      tracks.push({
        name: `${tgt}.quaternion`,
        type: "quaternion",
        times,
        values,
      });
      mapped++;
    }
    const duration = tracks.reduce((d, t) => Math.max(d, t.times[t.times.length - 1] || 0), 0);
    console.log(`  ${anim.name} → ${outName}: ${mapped} bones, stripped ${stripped} pos/scale, ${duration.toFixed(2)}s`);
    if (!tracks.length) continue;
    const json = { name: outName, duration, tracks };
    const file = `${outName}.json`;
    for (const d of OUT_DIRS) writeFileSync(join(d, file), JSON.stringify(json));
    manifest.clips.push({
      source: anim.name,
      baked: outName,
      duration,
      tracks: tracks.length,
      file,
    });
  }

  const combatMap = {
    pack: "greatsword_samurai",
    weaponApiId: "GREATSWORD",
    bakedPath: "/anims/baked/greatsword_samurai/",
    cdnPath: "https://assets.grudge-studio.com/anims/baked/greatsword_samurai/",
    slots: {
      1: {
        id: "gs_samurai_cleave_combo",
        clips: ["gs_samurai_combo_a", "gs_samurai_combo_b"],
        role: "normal_attack_two_hit",
        source: ["2Combo_1", "3Combo_2"],
      },
      2: {
        id: "gs_samurai_teleport_strike",
        clips: ["gs_samurai_teleport_strike"],
        role: "teleport_skill",
        movement: "teleport",
        source: ["4Combo_3"],
      },
      3: {
        id: "gs_samurai_dash_opener",
        clips: ["gs_samurai_dash_opener"],
        role: "opener_slash_dash",
        movement: "dash",
        source: ["1Attack"],
      },
      4: {
        id: "gs_flaming_fissure",
        clips: ["magic_cast"],
        pack: "magic",
        role: "flaming_fissure",
        vfx: "fx.mage.fire_fissure",
      },
    },
  };

  for (const d of OUT_DIRS) {
    writeFileSync(join(d, "manifest.json"), JSON.stringify(manifest, null, 2));
    writeFileSync(join(d, "combat-map.json"), JSON.stringify(combatMap, null, 2));
  }
  console.log("[bake] wrote", manifest.clips.length, "clips");
  OUT_DIRS.forEach((d) => console.log(" ", d));
}

main();
