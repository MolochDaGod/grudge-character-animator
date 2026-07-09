/**
 * GRUDGE6 character scene graph — the canonical parent/child layout every
 * converter (viewer, /world, offline GLB bake) must produce.
 *
 * ## Source asset (on disk / R2)
 *
 *   /assets/<race>/models/characters/<ABBR>_Characters_customizable.FBX
 *   /assets/<race>/textures/<ABBR>_StandardUnits_texture.webp
 *
 * One FBX file contains ALL gear variants as sibling meshes under one armature.
 * Meshes are toggled visible/invisible by gear preset — they are NOT separate files.
 *
 * ## After load + normalize (runtime & bake share loadCharacter.ts)
 *
 *   CharacterRoot (Group)                    ← normalizeCharacterGroup target
 *   ├── Bip001 (Bone)                        ← skeleton root, faces +Z
 *   │   └── Bip001 Pelvis
 *   │       ├── Bip001 Spine → … → Bip001 Head
 *   │       ├── Bip001 L Clavicle → … → Bip001 L Hand
 *   │       ├── Bip001 R Clavicle → … → Bip001 R Hand
 *   │       └── Bip001 L/R Thigh → … → Bip001 L/R Foot
 *   ├── <ABBR>_head_* (SkinnedMesh)          ← visible per gear preset
 *   ├── <ABBR>_body_* (SkinnedMesh)
 *   ├── <ABBR>_arms_* (SkinnedMesh)
 *   ├── <ABBR>_legs_* (SkinnedMesh)
 *   ├── <ABBR>_shoulderpads_* (SkinnedMesh) ← knight/warrior presets
 *   ├── <ABBR>_weapon_* (SkinnedMesh|Mesh)   ← weapon slot
 *   ├── <ABBR>_Shield_* (Mesh)               ← knight preset
 *   └── <ABBR>_Xtra_* (Mesh)                 ← quiver, bag, etc.
 *
 * Rules:
 * - unifySkeletons(): ~27 per-mesh skeletons → ONE canonical Bip001 chain (BFS shallowest bone wins).
 * - Scale: bbox over SkinnedMesh body parts ONLY → ~2.0 world units tall, feet at y=0.
 * - Static weapon meshes get power-of-ten unit correction; they never warp body scale.
 * - applyGearPreset(): only preset.visibleMeshes stay visible; all other meshes hidden.
 *
 * ## Baked GLB output (exportCharacterGlb)
 *
 * - Geometry + unified skin + embedded rotation-only Bip001 animation clips.
 * - Single body_atlas texture (PNG, Y-flipped for glTF) on material "body_atlas".
 * - Controller wiring: manifests/*.controller.json + game-content animDefaults.ts.
 *
 * ## Hybrid pipeline (modular consumers)
 *
 *   bases/<race>.glb          — unarmed body + skeleton + atlas (no clips)
 *   gear/<race>/<mesh>.glb    — one attachable part + bound bones
 *   anim-bank.glb             — skeleton + all shared Bip001 clips (no mesh)
 *   characters/<race>_<preset>.glb — flat standalone (mesh + clips + atlas)
 *
 * ## Worge forms / ranger pets (separate rigs — NOT Bip001)
 *
 *   assets/forms/<id>/<id>.glb   — embedded theHunter clips (bear/boar/goat starters)
 *   assets/pets/<id>/<id>.glb    — companion GLBs (wolf/gorilla/kangaroo — stage + upload)
 */

export const PIPELINE_DEPS = {
  runtime: ["three@^0.184", "@react-three/fiber", "@react-three/drei"],
  headlessBake: [
    "@gltf-transform/core",
    "@gltf-transform/functions",
    "@gltf-transform/extensions",
    "meshoptimizer",
    "sharp",
    "tsx",
  ],
  loaders: ["FBXLoader (three/examples)", "TGALoader → WebP (textureLoader.ts)"],
  editors: [
    "Blender — import GLB (File › Import › glTF 2.0); never use /viewer GLTF JSON export",
    "character-viewer /viewer — preview + gear preset tuning only",
    "Retarget Lab /retarget-lab — Mixamo→Bip001 bone map tuning before bake-anims.mjs",
  ],
} as const;