import { Suspense, useEffect, useRef, useState, useMemo, useCallback } from "react";
import type { MutableRefObject } from "react";
import { MonitorX } from "lucide-react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls, Grid, Environment, TransformControls, Html } from "@react-three/drei";
import * as THREE from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { loadAtlasTexture } from "../../config/textureLoader";
import { fleetRaceToKitId, loadRaceKit } from "@workspace/character-kit";
import { assetUrl, uiAssetUrl, ASSET_CDN } from "../../config/assets";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { OBJExporter } from "three/examples/jsm/exporters/OBJExporter.js";
import { useFrame, useThree } from "@react-three/fiber";
import type { ThreeEvent } from "@react-three/fiber";
import { Physics, useRapier, useAfterPhysicsStep } from "@react-three/rapier";
import { useCharacterStore } from "../../hooks/useCharacterStore";
import type { MaterialKind, BodyTuning } from "../../hooks/useCharacterStore";

// Decide what happens when a one-shot clip reaches its end, based on the user's
// "On end" preference: hold (clamp on last frame), loop (replay), or return to idle.
function applyEndBehavior(action: THREE.AnimationAction | null) {
  const s = useCharacterStore.getState();
  if (s.endBehavior === "loop" && action) {
    const clip = action.getClip();
    action.reset();
    action.time = (s.animTrimStart / 100) * clip.duration;
    action.paused = false;
    action.play();
    s.setAnimPaused(false);
    s.setAnimProgress(s.animTrimStart);
    return;
  }
  if (s.endBehavior === "idle" && s.currentAnim.file !== LOCOMOTION_ANIMS[0].file) {
    s.setCurrentAnim(LOCOMOTION_ANIMS[0]);
    return;
  }
  if (action) action.paused = true;
  s.setAnimPaused(true);
  s.setAnimProgress(100);
}
import {
  buildRagdoll,
  applyRagdollToBones,
  disposeRagdoll,
  restorePose,
  type RagdollState,
} from "../../utils/ragdoll";

import { FaceOverlay } from "./FaceOverlay";
import { AnimationLoader } from "./AnimationLoader";
import { StudioAnimDirector } from "./StudioAnimDirector";
import { getStudioDirector } from "../../lib/studioAnimDirector";
import { AnimalForm } from "./AnimalForm";
import { SkillVfxBurst } from "../editor/SkillVfxBurst";
import { useEditorStore } from "../../hooks/useEditorStore";
import { TransformMorph } from "./TransformMorph";
import { setLiveHumanoidRoot } from "../../utils/formFit";
import { FORM_CATALOG } from "../../types/forms";
import { CLASS_BOOK, bookIdFromClass } from "../../types/classBooks";
import { useGrudgeStore } from "../../hooks/useGrudgeStore";
import { parseViewerQuery } from "../../lib/viewerQuery";
import type { RaceConfig } from "../../types/races";
import { WEAPON_REGISTRY, combatForWeapon, gripForWeapon } from "../../types/weapons";
import type { WeaponDamageRole } from "../../types/weapons";
import { detectCombatMarkers } from "../../utils/weaponAim";
import { lawOfCosinesAngle, clampReach } from "../../utils/armIk";
import type { BoneNode } from "../../types/boneTree";
import { presetsForRace } from "../../types/meshCatalog";
import { harvestToolById, isHarvestHiddenCombatProp } from "../../types/harvestTools";
import {
  loadToolSourceAny,
  fitToolForHand,
  disposeToolClone,
  type ToolAssetFormat,
} from "../../utils/toolMesh";
import { LOCOMOTION_ANIMS } from "../../types/animations";
import { UPLOADED_ANIMS } from "../../types/uploadedAnims";

// Map race IDs to their Toon RTS GLB slugs for female body loading
const RACE_TO_GLB_SLUG: Record<string, string> = {
  "barbarians": "barbarian",
  "dwarves": "dwarf",
  "high-elves": "elf",
  "orcs": "orc",
  "undead": "undead",
  "western-kingdoms": "human",
};

function getFemaleGlbUrl(raceId: string): string | null {
  const slug = RACE_TO_GLB_SLUG[raceId];
  if (!slug) return null;
  return `${ASSET_CDN}/asset-packs/toon-rts-characters/glb/characters/${slug}_female.glb?v=anatomy2`;
}

// Parse a texture URL that may carry a tint suffix: "path/to.tga#tint-RRGGBB"
function parseTextureUrl(url: string): { baseUrl: string; tintColor: string | null } {
  const idx = url.indexOf("#tint-");
  if (idx === -1) return { baseUrl: url, tintColor: null };
  return { baseUrl: url.slice(0, idx), tintColor: "#" + url.slice(idx + 6) };
}

// Overlay blend of one normalised channel value onto another
function overlayBlend(base: number, tint: number): number {
  return base < 0.5 ? 2 * base * tint : 1 - 2 * (1 - base) * (1 - tint);
}

// Mutate the TGA image data buffer with a 50 % overlay of `hexColor`
function applyOverlayTint(tex: THREE.Texture, hexColor: string): void {
  const img = tex.image as { data: Uint8Array; width: number; height: number } | undefined;
  if (!img?.data) return;
  const r = parseInt(hexColor.slice(1, 3), 16) / 255;
  const g = parseInt(hexColor.slice(3, 5), 16) / 255;
  const b = parseInt(hexColor.slice(5, 7), 16) / 255;
  const data = img.data;
  const alpha = 0.5;
  for (let i = 0; i < data.length; i += 4) {
    const sr = data[i] / 255;
    const sg = data[i + 1] / 255;
    const sb = data[i + 2] / 255;
    data[i]     = Math.round(((1 - alpha) * sr + alpha * overlayBlend(sr, r)) * 255);
    data[i + 1] = Math.round(((1 - alpha) * sg + alpha * overlayBlend(sg, g)) * 255);
    data[i + 2] = Math.round(((1 - alpha) * sb + alpha * overlayBlend(sb, b)) * 255);
  }
  tex.needsUpdate = true;
}

// ─── HSL colour math ──────────────────────────────────────────────────────────

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h: number;
  if (max === r)      h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
  else if (max === g) h = ((b - r) / d + 2) / 6;
  else                h = ((r - g) / d + 4) / 6;
  return [h, s, l];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  if (s === 0) return [l, l, l];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue2rgb = (p: number, q: number, t: number) => {
    if (t < 0) t += 1; if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [hue2rgb(p, q, h + 1 / 3), hue2rgb(p, q, h), hue2rgb(p, q, h - 1 / 3)];
}

// Per-pixel skin recolouring — mutates tex.image.data in place.
// Only pixels whose HSL falls within the race's skin detection bands are remapped.
function applySkinTint(
  tex: THREE.Texture,
  targetHex: string,
  hueRange: [number, number],
  satRange: [number, number],
  litRange: [number, number],
): void {
  const img = tex.image as { data: Uint8Array; width: number; height: number } | undefined;
  if (!img?.data) return;

  const tr = parseInt(targetHex.slice(1, 3), 16) / 255;
  const tg = parseInt(targetHex.slice(3, 5), 16) / 255;
  const tb = parseInt(targetHex.slice(5, 7), 16) / 255;
  const [th, ts, tl] = rgbToHsl(tr, tg, tb);

  const [hMin, hMax] = hueRange;
  const [sMin, sMax] = satRange;
  const [lMin, lMax] = litRange;
  const midL = (lMin + lMax) / 2;

  const data = img.data;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i] / 255, g = data[i + 1] / 255, b = data[i + 2] / 255;
    const [h, s, l] = rgbToHsl(r, g, b);

    // Wraparound hue check (needed when hueRange spans 0)
    const hOk = hMin <= hMax
      ? h >= hMin && h <= hMax
      : h >= hMin || h <= hMax;

    if (hOk && s >= sMin && s <= sMax && l >= lMin && l <= lMax) {
      // Preserve luminance variation relative to midpoint
      const newL = Math.max(0, Math.min(1, tl + (l - midL) * 0.75));
      const newS = Math.max(0, Math.min(1, ts * (s / Math.max(0.01, (sMin + sMax) / 2))));
      const [nr, ng, nb] = hslToRgb(th, newS, newL);
      data[i]     = Math.round(nr * 255);
      data[i + 1] = Math.round(ng * 255);
      data[i + 2] = Math.round(nb * 255);
    }
  }
  tex.needsUpdate = true;
}

// Returns the power-of-ten scale that maps `current` units onto `reference`
// units. When the two are the same order of magnitude (normal authoring
// variation) it returns 1 (a no-op); only a gross order-of-magnitude unit
// mismatch — e.g. a mesh/FBX authored ~100x larger — is corrected. This
// replaces brittle absolute thresholds (like `> 100`) with a robust, scale-
// invariant snap so meshes always render in the character's unit space.
function powerOfTenScale(reference: number, current: number): number {
  if (!(reference > 0) || !(current > 0)) return 1;
  return Math.pow(10, Math.round(Math.log10(reference / current)));
}

// ── Skeleton unification ─────────────────────────────────────────────────────
// The Toon_RTS customizable FBX ships each of its ~27 SkinnedMeshes with its OWN
// skeleton, and those skeletons reference DISCONNECTED duplicate bone instances
// (Head×18, Spine×15, L_Thigh×11 …). Rotating a thigh in such a skeleton never
// moves the foot (they live in separate dead-end chains), so no animation clip
// could ever deform the mesh — this is why animation appeared totally broken.
//
// Fix: a single CANONICAL skeleton — the shallowest bone-node per name (BFS from
// the root) — forms one clean, connected anatomical chain. We rebind every
// SkinnedMesh to share those canonical bone instances. We REUSE each mesh's
// original boneInverses (and bindMatrix): the canonical bone sits at the exact
// same bind world position as the duplicate it replaces (proven offline:
// max |canon.matrixWorld · boneInverse − I| = 0), so the bind pose is preserved
// and nothing deforms at rest. Afterwards a single name-based mixer clip drives
// the canonical chain and all meshes follow. (THREE.PropertyBinding.findNode
// already resolves each track name to the shallowest/canonical bone, so the mixer
// targets the same instances we just bound to — no bone renaming required.)
function unifySkeletons(root: THREE.Object3D): THREE.Skeleton | null {
  root.updateMatrixWorld(true);
  const canon = new Map<string, THREE.Bone>();
  const queue: THREE.Object3D[] = [...root.children];
  while (queue.length) {
    const node = queue.shift()!;
    if (node instanceof THREE.Bone && !canon.has(node.name)) canon.set(node.name, node);
    queue.push(...node.children);
  }
  if (canon.size === 0) return null;

  let widest: THREE.Skeleton | null = null;
  let unresolved = 0;
  root.traverse((node) => {
    if (node instanceof THREE.SkinnedMesh && node.skeleton) {
      const newBones = node.skeleton.bones.map((b) => {
        const c = canon.get(b.name);
        if (!c) unresolved++;
        return c ?? b;
      });
      const newSkel = new THREE.Skeleton(newBones, node.skeleton.boneInverses);
      node.bind(newSkel, node.bindMatrix);
      if (!widest || newSkel.bones.length > widest.bones.length) widest = newSkel;
    }
  });
  if (unresolved > 0) {
    console.warn(
      `[unifySkeletons] ${unresolved} bone(s) had no canonical match and stay non-canonical; ` +
        `those regions may not deform.`,
    );
  }
  return widest;
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ── Edit-mode material "look" presets ────────────────────────────────────────
// Each kind maps to a specular colour + shininess on the mesh's MeshPhongMaterial.
// Texture map + diffuse colour are never touched — only the highlight character
// changes, so the underlying skin/texture still drives all colour. These work
// with the scene's direct lights (no env map needed), so "metal" reads as a tight
// bright highlight rather than going black the way PBR metalness would.
const MATERIAL_PROFILES: Record<MaterialKind, { specular: number; shininess: number }> = {
  metal:   { specular: 0xcccccc, shininess: 110 },
  leather: { specular: 0x2a1d12, shininess: 14 },
  cloth:   { specular: 0x000000, shininess: 1 },
  wood:    { specular: 0x1c130a, shininess: 20 },
  hair:    { specular: 0x222226, shininess: 45 },
  skin:    { specular: 0x3a2a26, shininess: 22 },
};

// Highlight emissive tints used in edit mode.
const HL_SELECTED = 0x5a3d00; // warm amber glow on the selected mesh
const HL_HOVERED  = 0x12304f; // cool blue glow on the hovered mesh
const HL_NONE     = 0x000000;

// Convert any loaded material into a unique MeshPhongMaterial so per-mesh
// highlight + material-kind edits never bleed across meshes that shared one
// material instance in the FBX. The flat-toon baseline (no specular, shininess 0)
// matches the pack's Unity Standard data sheets; material kinds add sheen on top.
function toPhongMaterial(src: THREE.Material): THREE.MeshPhongMaterial {
  const s = src as THREE.MeshPhongMaterial &
    Partial<{ map: THREE.Texture; color: THREE.Color }>;
  const out = new THREE.MeshPhongMaterial();
  if (s.map) out.map = s.map;
  if (s.color) out.color.copy(s.color);
  out.name = src.name;
  out.transparent = src.transparent;
  out.opacity = src.opacity;
  out.side = src.side;
  out.alphaTest = src.alphaTest;
  out.specular.setHex(0x000000);
  out.shininess = 0;
  out.needsUpdate = true;
  return out;
}

// Robustly resolve a character's hand bone for weapon attachment. All six races
// use the unified Bip001 rig (exact "Bip001_R_Hand" / "Bip001_L_Hand"), so that
// exact name is tried FIRST and wins for every shipped asset. The fuzzy fallback
// only fires for a non-standard skeleton (e.g. a re-exported FBX, Mixamo naming,
// or spaces vs underscores) so attachment degrades gracefully instead of dumping
// the weapon on the model root. Finger/thumb bones are excluded so we always land
// on the wrist/hand root rather than a knuckle, and among fuzzy matches the
// shortest name wins (the hand root is shorter than its finger descendants).
function findHandBone(
  root: THREE.Object3D,
  side: "L" | "R",
): THREE.Object3D | null {
  const exact = side === "R" ? "Bip001_R_Hand" : "Bip001_L_Hand";
  let exactHit: THREE.Object3D | null = null;
  let fuzzyHit: THREE.Object3D | null = null;
  let fuzzyName = "";
  // Patterns over a normalized (lowercased, alphanumerics-only) bone name.
  const want = side === "R" ? /rhand|righthand|handr|rwrist/ : /lhand|lefthand|handl|lwrist/;
  const isFinger = /finger|thumb|index|middle|ring|pinky|pinkie|metacarp|digit/;
  root.traverse((node) => {
    if (exactHit) return;
    if (node.name === exact) {
      exactHit = node;
      return;
    }
    const norm = node.name.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (!want.test(norm) || isFinger.test(norm)) return;
    if (!fuzzyHit || norm.length < fuzzyName.length) {
      fuzzyHit = node;
      fuzzyName = norm;
    }
  });
  return exactHit ?? fuzzyHit;
}

interface CharacterInnerProps {
  race: RaceConfig;
  textureUrl: string;
  sex?: "male" | "female";
}

function CharacterInner({ race, textureUrl, sex = "male" }: CharacterInnerProps) {
  const {
    currentAnim,
    activeWeapon,
    hiddenMeshes,
    speed,
    showWireframe,
    showSkeleton,
    setMeshNames,
    setIsLoading,
    setLoadError,
    pendingExport,
    clearExport,
    selectedSkinTint,
    activeStandaloneWeapon,
    activeHarvestTool,
    harvestToolAssets,
    stanceMode,
    sheathed,
    weaponOffsets,
    weaponTypeOffsets,
    setBoneTree,
    applyGearPreset,
    setCurrentAnim,
    animOverdrive,
    animArmSpace,
    animTrimStart,
    animTrimEnd,
    animMirror,
    animPaused,
    setAnimProgress,
    animScrubTo,
    setAnimScrubTo,
    lookYaw,
    lookPitch,
    bodyTuning,
    isRagdoll,
    editMode,
    gizmoMode,
    selectedEditMesh,
    setSelectedEditMesh,
    meshTransforms,
    setMeshTransform,
    meshMaterials,
  } = useCharacterStore();

  const groupRef = useRef<THREE.Group>(null);
  // Current eased hover lift (world units) applied to the character group.
  const hoverYRef = useRef(0);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const currentActionRef = useRef<THREE.AnimationAction | null>(null);
  // Driven at the END of this component's useFrame so BowRig always reads
  // bones AFTER the mixer + procedural pose offsets have been applied.
  const bowUpdateRef = useRef<((delta: number) => void) | null>(null);
  const skeletonRef = useRef<THREE.Skeleton | null>(null);
  const [modelObj, setModelObj] = useState<THREE.Group | null>(null);

  // Drop the published live-humanoid reference when this body unmounts (e.g. the
  // transform to an animal form completed) so a later animal→human morph doesn't
  // sample a detached, stale humanoid for its target cloud.
  useEffect(() => () => setLiveHumanoidRoot(null), []);

  // The character's loaded body texture (TGA atlas). Weapons share this same
  // standard-units atlas, so we re-use it to texture standalone weapon meshes
  // (their FBX only reference an unloadable .psd, so they'd otherwise be bare).
  const bodyTexRef = useRef<THREE.Texture | null>(null);
  // Bumped when the body texture finishes loading, so the weapon-attach effect
  // re-runs and applies the now-available atlas to the equipped weapon.
  const [weaponTexVersion, setWeaponTexVersion] = useState(0);
  // Bumped once a weapon's clones are registered, so the live-offset effect
  // re-applies the latest overrides even if they were edited mid-FBX-load.
  const [weaponAttachVersion, setWeaponAttachVersion] = useState(0);
  // Live handles to the currently attached weapon clone(s) + their grip role, so
  // offset slider edits re-pose them in place without reloading the FBX.
  // `role` = grip slot. `damageRole` + tip/edge are the combat-aim markers (only
  // meaningful on the primary clone); `gripQuat` is the weapon's base grip
  // rotation, the rest pose the aim pass slerps FROM toward the aimed pose.
  const weaponClonesRef = useRef<
    {
      clone: THREE.Object3D;
      role: "primary" | "secondary" | "stow";
      damageRole?: WeaponDamageRole;
      tip?: THREE.Vector3;
      edge?: THREE.Vector3;
      gripQuat: THREE.Quaternion;
      // Combat hit-test bookkeeping (reused across frames, no per-frame allocs).
      prevTipWorld?: THREE.Vector3; // tip world pos last frame (swept-segment test)
      tipTracked?: boolean;         // prevTipWorld is valid (cleared between attacks)
      tipInside?: boolean;          // tip was intersecting the hit volume last frame
    }[]
  >([]);
  // Harvest-tool prop clones currently socketed to a hand bone (the fishing rod is
  // the first real one). Tracked separately from weapons so each system attaches /
  // disposes only its own meshes.
  const toolClonesRef = useRef<THREE.Object3D[]>([]);
  // Default placement when a weapon is stowed on the authored quiver socket /
  // upper-spine fallback. Tunable per-weapon via the grip editor (stowPos/Rot).
  const DEFAULT_STOW_POS: [number, number, number] = [0, 0.12, -0.1];
  const DEFAULT_STOW_ROT: [number, number, number] = [0, 0, 155];

  // Edit mode: name of the mesh currently under the cursor (hover highlight).
  const [hoveredMesh, setHoveredMesh] = useState<string | null>(null);
  // Loaded specular/shininess profile per mesh name, so clearing a material
  // override restores the mesh to exactly how it loaded.
  const matDefaultsRef = useRef<Map<string, { specular: number; shininess: number }>>(new Map());
  const { gl } = useThree();

  // Ragdoll: physics handles to the live world + the active ragdoll state.
  const { world, rapier } = useRapier();
  const ragdollRef = useRef<RagdollState | null>(null);

  // Enter/exit the ragdoll. On death: freeze the mixer's pose authority and build
  // a physics ragdoll from the current pose. On reset (cleanup): tear the bodies
  // down, restore the pre-death pose, and resume the active clip. The cleanup also
  // fires on model/race change while dead, which safely disposes the old bodies.
  useEffect(() => {
    if (!modelObj || !isRagdoll) return;

    // Drop any hover lift so the ragdoll builds from a grounded pose instead of
    // collapsing out of mid-air. Rotation/spin is left as-is so it falls from
    // the current facing; hoverYRef resets so a revive re-floats from the floor.
    if (groupRef.current) {
      groupRef.current.position.y = 0;
      groupRef.current.updateMatrixWorld(true);
    }
    hoverYRef.current = 0;

    const state = buildRagdoll(rapier, world, modelObj);
    if (!state) {
      // Rig has no recognisable Bip001 bones — bail out instead of freezing in a
      // paused, non-physical "dead" state.
      useCharacterStore.getState().resetRagdoll();
      return;
    }
    ragdollRef.current = state;

    const action = currentActionRef.current;
    if (action) action.paused = true; // stop the clip from writing bones

    return () => {
      if (ragdollRef.current) {
        disposeRagdoll(world, ragdollRef.current);
        restorePose(ragdollRef.current);
        ragdollRef.current = null;
      }
      // Resume playback from the start of the current clip on revive.
      const a = currentActionRef.current;
      if (a) {
        a.reset();
        a.paused = false;
        a.play();
      }
      useCharacterStore.getState().setAnimPaused(false);
    };
  }, [modelObj, isRagdoll, world, rapier]);

  // Write physics → bones once per physics step while the ragdoll is active.
  useAfterPhysicsStep(() => {
    const state = ragdollRef.current;
    if (state) applyRagdollToBones(state);
  });

  // Cached refs for arm-space bone manipulation (avoids per-frame allocation)
  const armLRef = useRef<THREE.Bone | null>(null);
  const armRRef = useRef<THREE.Bone | null>(null);
  const _qArm = useRef(new THREE.Quaternion());
  const _vAxis = useRef(new THREE.Vector3(0, 0, 1));

  // Mirror: paired bone refs [left, right] for quaternion-swap animation mirror
  const mirrorPairsRef = useRef<[THREE.Bone, THREE.Bone][]>([]);
  const _qTmp = useRef(new THREE.Quaternion());

  // Head-look: Neck/Head bone refs + scratch quaternions for the world-space
  // rotation offset layered over the active clip each frame.
  const neckRef = useRef<THREE.Bone | null>(null);
  const headRef = useRef<THREE.Bone | null>(null);
  const _qLook = useRef(new THREE.Quaternion());
  const _qYaw = useRef(new THREE.Quaternion());
  const _qPitch = useRef(new THREE.Quaternion());
  const _qParent = useRef(new THREE.Quaternion());
  const _qParentInv = useRef(new THREE.Quaternion());
  const _vYawAxis = useRef(new THREE.Vector3(0, 1, 0));
  const _vPitchAxis = useRef(new THREE.Vector3(1, 0, 0));

  // ── Weapon aim scratch ──────────────────────────────────────────────────────
  const _aimTargetWorld = useRef(new THREE.Vector3());
  const _aimPivot = useRef(new THREE.Vector3());
  const _edgeWorld = useRef(new THREE.Vector3());
  const _desiredDir = useRef(new THREE.Vector3());
  const _qWorldBase = useRef(new THREE.Quaternion());
  const _qAimDelta = useRef(new THREE.Quaternion());
  const _qAimWorld = useRef(new THREE.Quaternion());
  const _qAimLocal = useRef(new THREE.Quaternion());
  const _qAimParent = useRef(new THREE.Quaternion());
  const _qAimParentInv = useRef(new THREE.Quaternion());
  const _mAimBase = useRef(new THREE.Matrix4());
  const _mAimLocal = useRef(new THREE.Matrix4());
  const _aimCloneOrigin = useRef(new THREE.Vector3());
  const _aimTipWorld = useRef(new THREE.Vector3());
  const _aimCurDir = useRef(new THREE.Vector3());

  // Combat: imperative handle to the training-dummy rig (CombatRig). The aim pass
  // detects a weapon-tip hit (it already has the tip world position) and reports
  // it here for visible feedback; the rig owns the dummy, sparks and shield-block
  // (incoming-strike) simulation.
  const combatApiRef = useRef<CombatApi | null>(null);

  // ── Body / posture tuning refs ──────────────────────────────────────────────
  // Hand-roll: wrist bones + their local long-axis (forearm→hand direction in
  // hand-local space). Per-frame additive roll about that axis (opposite sign
  // L/R) un-curls hands gripping weapons. Applied after the clip like arm-space.
  const handLRef = useRef<THREE.Bone | null>(null);
  const handRRef = useRef<THREE.Bone | null>(null);
  const handAxisLRef = useRef(new THREE.Vector3(1, 0, 0));
  const handAxisRRef = useRef(new THREE.Vector3(1, 0, 0));
  const _qRoll = useRef(new THREE.Quaternion());

  // Posture: per-bone rest position + forward direction (in the bone's own
  // parent-local space, scaled to local-units-per-world-unit) so a lean dial
  // slides the bone along the body's forward axis by a fraction of torso height.
  const postureBaseRef = useRef<
    { bone: THREE.Bone; basePos: THREE.Vector3; dirLocal: THREE.Vector3; key: keyof BodyTuning }[]
  >([]);
  const torsoHeightRef = useRef(1);

  // Size dials: per-bone rest scale + which local axis runs along the bone, so a
  // thickness dial scales only the two PERPENDICULAR axes (no lengthening).
  // Hands scale uniformly (end bone). `factorKey` selects the dial.
  const sizeBaseRef = useRef<
    { bone: THREE.Bone; baseScale: THREE.Vector3; perp: number[]; factorKey: keyof BodyTuning }[]
  >([]);

  // Throttle progress readback to ~10 fps to avoid flooding React renders
  const _frameIdx = useRef(0);


  // Load model when race changes; texture is applied separately
  useEffect(() => {
    if (!race?.modelUrl) return;

    setIsLoading(true);
    setModelObj(null);
    setLiveHumanoidRoot(null);
    setBoneTree(null);
    mixerRef.current = null;
    skeletonRef.current = null;
    currentActionRef.current = null;

    let cancelled = false;

    const femaleGlbUrl = sex === "female" ? getFemaleGlbUrl(race.id) : null;

    if (femaleGlbUrl) {
      const gltfLoader = new GLTFLoader();
      gltfLoader.load(
        femaleGlbUrl,
        (gltf) => {
          if (cancelled) return;
          handleModelLoaded(gltf.scene as THREE.Group, true);
        },
        undefined,
        (error) => {
          console.warn(`[Scene] Failed to load female GLB for ${race.id}, falling back to FBX:`, error);
          if (!cancelled) loadFbxFallback();
        }
      );
    } else {
      loadToonKit();
    }

    function loadFbxFallback() {
      const fbxLoader = new FBXLoader();
      fbxLoader.load(
        race.modelUrl,
        (fbx) => {
          if (cancelled) return;
          handleModelLoaded(fbx, false);
        },
        undefined,
        (error) => {
          if (cancelled) return;
          console.error("Model load failed:", error);
          setLoadError("Failed to load character model");
          setIsLoading(false);
        }
      );
    }

    function handleModelLoaded(fbx: THREE.Group, isFemaleGlb: boolean) {
        if (cancelled) return;

        const meshNames: string[] = [];

        fbx.traverse((child) => {
          if (child instanceof THREE.SkinnedMesh || child instanceof THREE.Mesh) {
            child.castShadow = true;
            child.receiveShadow = true;
            if (child.name) meshNames.push(child.name);
          }
        });

        // Collapse the ~27 per-mesh disconnected skeletons onto ONE canonical
        // connected chain so animation clips actually deform every mesh.
        const foundSkeleton = unifySkeletons(fbx);

        // Bare arms (`*_arms_A`) are only ~44 triangles with a near-square
        // cross-section, so welding normals alone still leaves a blocky forearm
        // silhouette. Subdivide + round those meshes (skin-weight aware, wrist/
        // shoulder rims pinned so they still meet the hand/body). Run BEFORE the
        // normal weld; it flags rounded geometry so the weld below skips it.
        smoothBareLimbs(fbx);

        // Weld shading across the FBX's split hard-edge vertices so the low-poly
        // body parts shade smoothly at the wrist/ankle/elbow bends instead of
        // looking blocky and "cut-off". Only touches the normal attribute ΓÇö
        // positions/UVs/skin weights are untouched (animation/ragdoll safe).
        smoothCharacterBodyNormals(fbx);

        // Face character toward camera.
        // Skip the +╧Ç/2 kit rotation for monolithic female GLBs (they're already
        // viewer-forward); apply it only for modular Toon RTS FBX kits.
        if (!isFemaleGlb) {
          fbx.rotation.y = Math.PI / 2;
        }

        // Auto-fit to ~2-unit bounding box.
        // IMPORTANT: compute the bbox over SkinnedMeshes only (the body parts).
        // Static meshes (weapons, shields, extras) can sit at extreme local
        // positions inside the FBX (e.g. ELF_weapon_staff_C off-origin) and would
        // warp the scale, making the visible character appear ~100x too small/big.
        fbx.updateWorldMatrix(true, true);

        // ΓöÇΓöÇ Per-mesh unit normalization ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
        // The global auto-fit below applies ONE uniform scale derived from the
        // body (SkinnedMesh) parts only. Any static/gear mesh authored in a
        // different unit system (e.g. ~100x baked into its own local transform
        // or geometry units) would inherit that uniform scale and render grossly
        // oversized once toggled visible. Establish the body's baked unit as the
        // reference, then snap each non-skinned mesh's order-of-magnitude unit
        // mismatch back onto it ΓÇö leaving normal authoring variation (<~3x)
        // untouched. This runs over every mesh, including ones that start hidden,
        // so toggling gear on later always shows a correctly-sized mesh.
        const _p = new THREE.Vector3();
        const _q = new THREE.Quaternion();
        const _s = new THREE.Vector3();
        const effScaleOf = (node: THREE.Object3D): number => {
          node.matrixWorld.decompose(_p, _q, _s);
          return Math.max(Math.abs(_s.x), Math.abs(_s.y), Math.abs(_s.z));
        };
        const skinnedEff: number[] = [];
        fbx.traverse((node) => {
          if (node instanceof THREE.SkinnedMesh) skinnedEff.push(effScaleOf(node));
        });
        skinnedEff.sort((a, b) => a - b);
        const refEff = skinnedEff.length > 0 ? skinnedEff[Math.floor(skinnedEff.length / 2)] : 1;
        let normalizedAny = false;
        fbx.traverse((node) => {
          // Skinned body parts define the reference unit ΓÇö never rescale them.
          if (node instanceof THREE.Mesh && !(node instanceof THREE.SkinnedMesh)) {
            const correction = powerOfTenScale(refEff, effScaleOf(node));
            if (correction !== 1) {
              node.scale.multiplyScalar(correction);
              normalizedAny = true;
            }
          }
        });
        if (normalizedAny) fbx.updateWorldMatrix(true, true);

        const bodyBox = new THREE.Box3();
        let bodyMeshCount = 0;
        fbx.traverse((node) => {
          if (node instanceof THREE.SkinnedMesh) {
            bodyBox.expandByObject(node);
            bodyMeshCount++;
          }
        });
        const box = bodyMeshCount > 0 ? bodyBox : new THREE.Box3().setFromObject(fbx);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z);
        if (maxDim > 0) fbx.scale.setScalar(2 / maxDim);
        // Remember the body's raw (pre-fit) unit extent so standalone weapons
        // attached to hand bones can be normalized to the same unit space.
        fbx.userData.bodyRawMax = maxDim;

        // Sit model on y=0 ΓÇö re-measure body-only after scaling
        fbx.updateWorldMatrix(true, true);
        const bodyBox2 = new THREE.Box3();
        fbx.traverse((node) => {
          if (node instanceof THREE.SkinnedMesh) bodyBox2.expandByObject(node);
        });
        const box2 = bodyMeshCount > 0 ? bodyBox2 : new THREE.Box3().setFromObject(fbx);
        fbx.position.set(-center.x * fbx.scale.x, -box2.min.y, -center.z * fbx.scale.z);

        // Build bone hierarchy tree for the inspector
        const buildBoneNode = (node: THREE.Object3D): BoneNode => ({
          name: node.name,
          children: node.children
            .filter((c) => c instanceof THREE.Bone)
            .map((c) => buildBoneNode(c)),
        });
        const rootBones: THREE.Object3D[] = [];
        fbx.traverse((node) => {
          if (node instanceof THREE.Bone && !(node.parent instanceof THREE.Bone)) {
            rootBones.push(node);
          }
        });
        if (rootBones.length > 0) {
          const syntheticRoot: BoneNode = rootBones.length === 1
            ? buildBoneNode(rootBones[0])
            : { name: "(skeleton)", children: rootBones.map(buildBoneNode) };
          setBoneTree(syntheticRoot);
        }

        const mixer = new THREE.AnimationMixer(fbx);
        mixerRef.current = mixer;
        skeletonRef.current = foundSkeleton;
        setMeshNames(meshNames);
        setModelObj(fbx);
        // Publish the live humanoid so a worge transform morph dissolves the
        // ACTUAL on-screen character mesh into the particle cloud.
        setLiveHumanoidRoot(fbx);
        setIsLoading(false);

        // On a fresh model load, apply the GRUDGE selector's chosen preset if one
        // is pending (handoff from the class selector); otherwise fall back to the
        // unarmed preset so the scene always opens with a clean, minimal character.
        const racePresets = RACE_GEAR_PRESETS[race.id] ?? [];
        const { pendingPresetId, setPendingPreset } = useCharacterStore.getState();
        const wanted =
          (pendingPresetId && racePresets.find((p) => p.id === pendingPresetId)) ||
          racePresets.find((p) => p.id === "unarmed");
        if (pendingPresetId) setPendingPreset(null);
        if (wanted) {
          applyGearPreset(wanted, meshNames);
          // A combat/gear preset opens on its combat pack; unarmed opens on Idle.
          if (wanted.id === "unarmed") setCurrentAnim(LOCOMOTION_ANIMS[0]);
        }
      }


    function loadToonKit() {
      const kitId = fleetRaceToKitId(race.id);
      const { pendingPresetId } = useCharacterStore.getState();
      loadRaceKit(kitId, {
        targetHeight: 1.8,
        unarmed: !pendingPresetId,
      })
        .then((kit) => {
          if (cancelled) return;
          const root = kit.root;
          const meshNames = kit.meshNames.slice();
          root.traverse((child) => {
            if (child instanceof THREE.SkinnedMesh || child instanceof THREE.Mesh) {
              child.castShadow = true;
              child.receiveShadow = true;
            }
          });
          let foundSkeleton: THREE.Skeleton | null = null;
          root.traverse((node) => {
            if (foundSkeleton) return;
            if (node instanceof THREE.SkinnedMesh && node.skeleton) foundSkeleton = node.skeleton;
          });
          const buildBoneNode = (node: THREE.Object3D): BoneNode => ({
            name: node.name,
            children: node.children.filter((c) => c instanceof THREE.Bone).map((c) => buildBoneNode(c)),
          });
          const rootBones: THREE.Object3D[] = [];
          root.traverse((node) => {
            if (node instanceof THREE.Bone && !(node.parent instanceof THREE.Bone)) rootBones.push(node);
          });
          if (rootBones.length > 0) {
            const syntheticRoot: BoneNode = rootBones.length === 1
              ? buildBoneNode(rootBones[0])
              : { name: "(skeleton)", children: rootBones.map(buildBoneNode) };
            setBoneTree(syntheticRoot);
          }
          const mixer = kit.mixer || new THREE.AnimationMixer(root);
          mixerRef.current = mixer;
          skeletonRef.current = foundSkeleton;
          setMeshNames(meshNames);
          setModelObj(root);
          setLiveHumanoidRoot(root);
          setIsLoading(false);
          const racePresets = presetsForRace(race.id);
          const { pendingPresetId: pending, setPendingPreset } = useCharacterStore.getState();
          const want = pending === "knight" ? "worge" : pending;
          const wanted = (want && racePresets.find((preset) => preset.id === want)) || racePresets.find((preset) => preset.id === "unarmed");
          if (pending) setPendingPreset(null);
          if (wanted) {
            applyGearPreset(wanted, meshNames);
            if (wanted.id === "unarmed") setCurrentAnim(LOCOMOTION_ANIMS[0]);
          }
        })
        .catch((err) => {
          if (cancelled) return;
          setLoadError("Failed to load model: " + (err instanceof Error ? err.message : String(err)));
          setIsLoading(false);
        });
    }

    return () => {
      cancelled = true;
    };
  }, [race, sex]);

  // ── Mesh edit gizmo: non-destructive per-mesh transform overrides ───────────
  // Pristine per-mesh transforms, captured once per model so a reset restores the
  // exact FBX/normalized placement (static props carry real local offsets — never
  // reset them to identity).
  const originalXformRef = useRef<
    Map<string, { p: THREE.Vector3; q: THREE.Quaternion; s: THREE.Vector3 }>
  >(new Map());

  useEffect(() => {
    if (!modelObj) {
      originalXformRef.current = new Map();
      return;
    }
    const orig = new Map<string, { p: THREE.Vector3; q: THREE.Quaternion; s: THREE.Vector3 }>();
    modelObj.traverse((node) => {
      if (node instanceof THREE.Mesh || node instanceof THREE.SkinnedMesh) {
        orig.set(node.name, {
          p: node.position.clone(),
          q: node.quaternion.clone(),
          s: node.scale.clone(),
        });
      }
    });
    originalXformRef.current = orig;
  }, [modelObj]);

  // Apply overrides: a mesh with a saved transform gets it; one without is restored
  // to its pristine transform. During a live gizmo drag the override equals the
  // object's current transform, so re-applying is a harmless no-op (no fight).
  useEffect(() => {
    if (!modelObj) return;
    modelObj.traverse((node) => {
      if (!(node instanceof THREE.Mesh || node instanceof THREE.SkinnedMesh)) return;
      const t = meshTransforms[node.name];
      if (t) {
        node.position.set(t.position[0], t.position[1], t.position[2]);
        node.rotation.set(t.rotation[0], t.rotation[1], t.rotation[2]);
        node.scale.set(t.scale[0], t.scale[1], t.scale[2]);
      } else {
        const o = originalXformRef.current.get(node.name);
        if (o) {
          node.position.copy(o.p);
          node.quaternion.copy(o.q);
          node.scale.copy(o.s);
        }
      }
    });
  }, [modelObj, meshTransforms]);

  // The Object3D currently bound to the gizmo (only while in edit mode).
  const selectedObj = useMemo(
    () =>
      editMode && selectedEditMesh && modelObj
        ? modelObj.getObjectByName(selectedEditMesh) ?? null
        : null,
    [editMode, selectedEditMesh, modelObj],
  );

  // The nearest PICKABLE mesh under the cursor. three's raycaster does NOT skip
  // invisible objects, so a hidden mesh (toggled off, or behind the visible
  // silhouette) would otherwise win the hit. Walk the front-to-back intersection
  // list and return the first hit whose mesh is actually visible AND not hidden,
  // so you can never select/hover a mesh you can't see.
  const firstPickableName = useCallback(
    (e: ThreeEvent<MouseEvent>): string | null => {
      for (const hit of e.intersections) {
        const obj = hit.object;
        if (!(obj instanceof THREE.Mesh || obj instanceof THREE.SkinnedMesh)) continue;
        if (!obj.visible || hiddenMeshes.has(obj.name)) continue;
        return obj.name;
      }
      return null;
    },
    [hiddenMeshes],
  );

  // Click-to-select a mesh in the viewport while editing.
  const handleMeshPick = useCallback(
    (e: ThreeEvent<MouseEvent>) => {
      if (!editMode) return;
      e.stopPropagation();
      const name = firstPickableName(e);
      if (name) setSelectedEditMesh(name);
    },
    [editMode, setSelectedEditMesh, firstPickableName],
  );

  // Hover-to-highlight a mesh in the viewport while editing. Skips invisible /
  // hidden meshes the same way the click does, so the highlight only ever lands
  // on something you can see.
  const handleMeshHover = useCallback(
    (e: ThreeEvent<PointerEvent>) => {
      if (!editMode) return;
      e.stopPropagation();
      const name = firstPickableName(e);
      setHoveredMesh((prev) => (prev === name ? prev : name));
    },
    [editMode, firstPickableName],
  );
  const handleMeshHoverOut = useCallback(() => setHoveredMesh(null), []);

  // Give every mesh its OWN MeshPhongMaterial (clone shared ones) so per-mesh
  // highlight + material-kind edits never bleed, and snapshot each mesh's loaded
  // specular/shininess so a cleared override restores the original look.
  useEffect(() => {
    if (!modelObj) return;
    const defaults = matDefaultsRef.current;
    defaults.clear();
    const created: THREE.Material[] = [];
    modelObj.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const mats = Array.isArray(node.material) ? node.material : [node.material];
      const phongs = mats.map((m) => toPhongMaterial(m));
      mats.forEach((m) => m.dispose());
      node.material = Array.isArray(node.material) ? phongs : phongs[0];
      created.push(...phongs);
      // Snapshot the real loaded look so a cleared override restores it.
      defaults.set(node.name, {
        specular: phongs[0].specular.getHex(),
        shininess: phongs[0].shininess,
      });
    });
    // Dispose the materials we created when this model is swapped/unmounted.
    return () => {
      created.forEach((m) => m.dispose());
    };
  }, [modelObj]);

  // Apply per-mesh material "look" overrides (or restore the loaded default).
  useEffect(() => {
    if (!modelObj) return;
    const defaults = matDefaultsRef.current;
    modelObj.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const kind = meshMaterials[node.name];
      const prof = kind ? MATERIAL_PROFILES[kind] : defaults.get(node.name);
      if (!prof) return;
      const mats = Array.isArray(node.material) ? node.material : [node.material];
      mats.forEach((m) => {
        const mat = m as THREE.MeshPhongMaterial;
        if (mat.specular) mat.specular.setHex(prof.specular);
        mat.shininess = prof.shininess;
        mat.needsUpdate = true;
      });
    });
  }, [modelObj, meshMaterials]);

  // Edit-mode highlight: selected mesh glows amber, hovered mesh glows blue,
  // everything else has no emissive. Cleared entirely when not editing.
  useEffect(() => {
    if (!modelObj) return;
    modelObj.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const mats = Array.isArray(node.material) ? node.material : [node.material];
      mats.forEach((m) => {
        const mat = m as THREE.MeshPhongMaterial;
        if (!mat.emissive) return;
        if (editMode && node.name === selectedEditMesh) mat.emissive.setHex(HL_SELECTED);
        else if (editMode && node.name === hoveredMesh) mat.emissive.setHex(HL_HOVERED);
        else mat.emissive.setHex(HL_NONE);
      });
    });
  }, [modelObj, editMode, hoveredMesh, selectedEditMesh]);

  // Pointer cursor feedback while hovering a mesh in edit mode.
  useEffect(() => {
    gl.domElement.style.cursor = editMode && hoveredMesh ? "pointer" : "auto";
    return () => { gl.domElement.style.cursor = "auto"; };
  }, [gl, editMode, hoveredMesh]);

  // Apply (or hot-swap) texture whenever model, textureUrl, or skin tint changes
  useEffect(() => {
    if (!modelObj || !textureUrl) return;

    // Toon RTS play kits keep embedded maps. forceAtlas + flipY=true is the
    // yellow/upside-down sludge path (grudge6-cdn-ssot).
    const toonPlay =
      modelObj.userData?.importPipeline === "toon-rts-glb" ||
      modelObj.userData?.grudge6Play === true;
    if (toonPlay) {
      modelObj.traverse((child) => {
        if (!(child instanceof THREE.SkinnedMesh || child instanceof THREE.Mesh)) return;
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach((m) => {
          const mat = m as THREE.MeshStandardMaterial;
          if (mat?.map) {
            mat.map.colorSpace = THREE.SRGBColorSpace;
            mat.map.flipY = false;
            mat.map.needsUpdate = true;
          }
          if (mat.color) mat.color.set(0xffffff);
          mat.needsUpdate = true;
        });
      });
      return;
    }

    const { baseUrl, tintColor } = parseTextureUrl(textureUrl);
    let cancelled = false;

    // Drop the cached atlas immediately so a weapon attached during this async
    // load shows bare (then re-textures on bump) rather than the previous race's
    // texture.
    bodyTexRef.current = null;

    loadAtlasTexture(
      baseUrl,
      (tex) => {
        if (cancelled) return;
        tex.colorSpace = THREE.SRGBColorSpace;
        // flipY is set inside loadAtlasTexture to match TGALoader (flipY=true),
        // so both the WebP and .tga paths sample identically against FBX UVs.

        // Cache the atlas + signal the weapon-attach effect so an equipped
        // weapon picks up the (now loaded) standard-units texture.
        bodyTexRef.current = tex;
        setWeaponTexVersion((v) => v + 1);

        // Apply clothing colour overlay first (synthesised variants)
        if (tintColor) applyOverlayTint(tex, tintColor);

        // Apply skin colour remap if the user has picked one
        if (
          selectedSkinTint &&
          race.skinHueRange && race.skinSatRange && race.skinLitRange
        ) {
          applySkinTint(
            tex, selectedSkinTint,
            race.skinHueRange, race.skinSatRange, race.skinLitRange,
          );
        }

        modelObj.traverse((child) => {
          if (child instanceof THREE.SkinnedMesh || child instanceof THREE.Mesh) {
            const mats = Array.isArray(child.material) ? child.material : [child.material];
            mats.forEach((m) => {
              const mat = m as THREE.MeshPhongMaterial;
              mat.map = tex;
              if (mat.color) mat.color.set(0xffffff);
              mat.needsUpdate = true;
            });
          }
        });
      },
      () => { /* texture load failed — keep existing material */ }
    );

    return () => { cancelled = true; };
  }, [modelObj, textureUrl, selectedSkinTint, race]);

  // Mesh visibility + wireframe
  useEffect(() => {
    if (!modelObj) return;
    modelObj.traverse((child) => {
      if (child instanceof THREE.Mesh || child instanceof THREE.SkinnedMesh) {
        const harvestHide =
          (stanceMode === "harvest" || stanceMode === "build") &&
          isHarvestHiddenCombatProp(child.name);
        child.visible = !hiddenMeshes.has(child.name) && !harvestHide;
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach((m) => {
          (m as THREE.MeshPhongMaterial).wireframe = showWireframe;
        });
      }
    });
  }, [modelObj, hiddenMeshes, showWireframe, stanceMode]);

  // Locate arm-space and mirror bone pairs once the model is loaded
  useEffect(() => {
    armLRef.current = null;
    armRRef.current = null;
    mirrorPairsRef.current = [];
    handLRef.current = null;
    handRRef.current = null;
    postureBaseRef.current = [];
    sizeBaseRef.current = [];
    if (!modelObj) return;

    // Bone pairs that should be swapped when Mirror is active.
    // FBXLoader converts spaces to underscores in bone names:
    //   "Bip001 L UpperArm" → "Bip001_L_UpperArm"
    const MIRROR_PAIRS = [
      ["Bip001_L_Clavicle",  "Bip001_R_Clavicle"],
      ["Bip001_L_UpperArm",  "Bip001_R_UpperArm"],
      ["Bip001_L_Forearm",   "Bip001_R_Forearm"],
      ["Bip001_L_Hand",      "Bip001_R_Hand"],
      ["Bip001_L_Thigh",     "Bip001_R_Thigh"],
      ["Bip001_L_Calf",      "Bip001_R_Calf"],
      ["Bip001_L_Foot",      "Bip001_R_Foot"],
      ["Bip001_L_Toe0",      "Bip001_R_Toe0"],
    ];

    const boneMap = new Map<string, THREE.Bone>();
    modelObj.traverse((node) => {
      if (node instanceof THREE.Bone) boneMap.set(node.name, node as THREE.Bone);
    });

    armLRef.current = boneMap.get("Bip001_L_UpperArm") ?? null;
    armRRef.current = boneMap.get("Bip001_R_UpperArm") ?? null;

    // Head-look bones by skeleton ROLE (every race shares the unified Bip001
    // rig, so Neck/Head resolve by name across all races — no hard-coded index).
    neckRef.current = boneMap.get("Bip001_Neck") ?? null;
    headRef.current = boneMap.get("Bip001_Head") ?? null;

    // ── Body / posture tuning base data (computed once from the bind pose) ────
    handLRef.current = boneMap.get("Bip001_L_Hand") ?? null;
    handRRef.current = boneMap.get("Bip001_R_Hand") ?? null;

    modelObj.updateWorldMatrix(true, true);
    const _wq = new THREE.Quaternion();
    const _ws = new THREE.Vector3();
    const _wpTmp = new THREE.Vector3();
    const worldPos = (b: THREE.Object3D | null) =>
      b ? b.getWorldPosition(new THREE.Vector3()) : null;

    // Hand-roll axis: the forearm→hand direction expressed in the HAND's local
    // frame. Multiplying the hand quaternion by a rotation about it is therefore
    // a pure wrist roll, independent of each race's bone roll.
    const setHandAxis = (
      hand: THREE.Bone | null,
      forearm: THREE.Bone | null,
      out: THREE.Vector3,
    ) => {
      if (!hand) return;
      const hp = worldPos(hand)!;
      const fp = forearm ? worldPos(forearm)! : null;
      const child = hand.children.find((c) => c instanceof THREE.Bone) as THREE.Bone | undefined;
      const dirWorld = fp
        ? hp.clone().sub(fp)
        : child
        ? worldPos(child)!.sub(hp)
        : new THREE.Vector3(1, 0, 0);
      hand.getWorldQuaternion(_wq);
      out.copy(dirWorld).applyQuaternion(_wq.invert()).normalize();
      if (out.lengthSq() < 1e-8) out.set(1, 0, 0);
    };
    setHandAxis(handLRef.current, boneMap.get("Bip001_L_Forearm") ?? null, handAxisLRef.current);
    setHandAxis(handRRef.current, boneMap.get("Bip001_R_Forearm") ?? null, handAxisRRef.current);

    // Posture: forward axis from the bind pose (right × up), torso height, and a
    // per-bone slide direction in LOCAL units per 1 WORLD unit of forward travel.
    const pelvis = boneMap.get("Bip001_Pelvis") ?? null;
    const clavL = boneMap.get("Bip001_L_Clavicle") ?? null;
    const clavR = boneMap.get("Bip001_R_Clavicle") ?? null;
    const pPelvis = worldPos(pelvis);
    const pNeck = worldPos(neckRef.current);
    const pClavL = worldPos(clavL);
    const pClavR = worldPos(clavR);
    if (pPelvis && pNeck && pClavL && pClavR) {
      const up = pNeck.clone().sub(pPelvis).normalize();
      const right = pClavR.clone().sub(pClavL).normalize();
      const forward = right.clone().cross(up).normalize(); // points toward the face
      torsoHeightRef.current = Math.max(0.001, pPelvis.distanceTo(pNeck));

      const addPosture = (bone: THREE.Bone | null, key: keyof BodyTuning) => {
        if (!bone || !bone.parent) return;
        bone.parent.matrixWorld.decompose(_wpTmp, _wq, _ws);
        const dirLocal = forward.clone().applyQuaternion(_wq.invert());
        dirLocal.set(dirLocal.x / (_ws.x || 1), dirLocal.y / (_ws.y || 1), dirLocal.z / (_ws.z || 1));
        postureBaseRef.current.push({ bone, basePos: bone.position.clone(), dirLocal, key });
      };
      addPosture(pelvis, "leanHips");
      addPosture(boneMap.get("Bip001_Spine") ?? null, "leanSpine");
      addPosture(clavL, "leanShoulder");
      addPosture(clavR, "leanShoulder");
      addPosture(neckRef.current, "leanNeck");
    }

    // Size dials: along-axis = the bone's dominant child-offset axis; a thickness
    // dial scales only the two PERPENDICULAR axes (no lengthening). Hands scale
    // uniformly (end bone, no meaningful along-axis).
    const alongAxisOf = (bone: THREE.Bone): number => {
      const child = bone.children.find((c) => c instanceof THREE.Bone) as THREE.Bone | undefined;
      if (!child) return 0;
      const p = child.position;
      const ax = Math.abs(p.x), ay = Math.abs(p.y), az = Math.abs(p.z);
      return ax >= ay && ax >= az ? 0 : ay >= az ? 1 : 2;
    };
    const addRadial = (name: string, key: keyof BodyTuning) => {
      const b = boneMap.get(name);
      if (!b) return;
      const along = alongAxisOf(b);
      const perp = [0, 1, 2].filter((i) => i !== along);
      sizeBaseRef.current.push({ bone: b, baseScale: b.scale.clone(), perp, factorKey: key });
    };
    const addUniform = (name: string, key: keyof BodyTuning) => {
      const b = boneMap.get(name);
      if (!b) return;
      sizeBaseRef.current.push({ bone: b, baseScale: b.scale.clone(), perp: [0, 1, 2], factorKey: key });
    };
    addRadial("Bip001_L_UpperArm", "bicepSize");
    addRadial("Bip001_R_UpperArm", "bicepSize");
    addRadial("Bip001_L_Thigh", "thighSize");
    addRadial("Bip001_R_Thigh", "thighSize");
    addRadial("Bip001_Spine1", "chestSize");
    addUniform("Bip001_L_Hand", "handSize");
    addUniform("Bip001_R_Hand", "handSize");

    mirrorPairsRef.current = MIRROR_PAIRS.flatMap(([l, r]) => {
      const bL = boneMap.get(l), bR = boneMap.get(r);
      return bL && bR ? [[bL, bR] as [THREE.Bone, THREE.Bone]] : [];
    });
  }, [modelObj]);

  // Apply posture leans (bone slide) + size dials (bone scale) whenever the
  // tuning changes. The mixer strips clip POSITION tracks and never writes
  // SCALE, so these offsets persist across frames without fighting playback.
  // (Hand-roll is a per-frame rotation and lives in useFrame, since the mixer
  // DOES overwrite bone rotations every frame.)
  useEffect(() => {
    if (!modelObj) return;
    const t = bodyTuning;
    for (const p of postureBaseRef.current) {
      const dist = ((t[p.key] as number) ?? 0) * torsoHeightRef.current;
      p.bone.position.set(
        p.basePos.x + p.dirLocal.x * dist,
        p.basePos.y + p.dirLocal.y * dist,
        p.basePos.z + p.dirLocal.z * dist,
      );
    }
    for (const sb of sizeBaseRef.current) {
      const f = (t[sb.factorKey] as number) ?? 1;
      sb.bone.scale.copy(sb.baseScale);
      for (const axis of sb.perp) {
        if (axis === 0) sb.bone.scale.x = sb.baseScale.x * f;
        else if (axis === 1) sb.bone.scale.y = sb.baseScale.y * f;
        else sb.bone.scale.z = sb.baseScale.z * f;
      }
    }
  }, [modelObj, bodyTuning]);

  // Overdrive: map 0-100 → 0.0-2.0× timeScale (50 = 1× = no change)
  useEffect(() => {
    const scale = speed * (animOverdrive / 50) * (useCharacterStore.getState().castTimeScale || 1);
    const action = currentActionRef.current ?? getStudioDirector()?.overlayAction ?? null;
    if (action) action.timeScale = scale;
  }, [speed, animOverdrive]);

  // Pause / resume — also handles "Play after finished" (restart from trim-start)
  useEffect(() => {
    const action = currentActionRef.current;
    if (!action) return;
    if (animPaused) {
      action.paused = true;
    } else {
      const clip = action.getClip();
      const { animTrimStart: ts, animTrimEnd: te } = useCharacterStore.getState();
      const tStart = (ts / 100) * clip.duration;
      const tEnd   = (te / 100) * clip.duration;
      // If the action is stopped/clamped at end, reset it to trim-start and replay
      if (!action.isRunning() || action.time >= tEnd - 0.01) {
        action.time = tStart;
        action.paused = false;
        action.play();
      } else {
        action.paused = false;
      }
    }
  }, [animPaused]);

  // Export handler — triggered by ExportPanel via store
  useEffect(() => {
    if (!pendingExport || !modelObj) return;
    const baseName = `${race.id}-character`;

    if (pendingExport === "glb" || pendingExport === "gltf") {
      const exporter = new GLTFExporter();
      exporter.parse(
        modelObj,
        (result) => {
          if (result instanceof ArrayBuffer) {
            downloadBlob(new Blob([result], { type: "model/gltf-binary" }), `${baseName}.glb`);
          } else {
            const json = JSON.stringify(result, null, 2);
            downloadBlob(new Blob([json], { type: "model/gltf+json" }), `${baseName}.gltf`);
          }
          clearExport();
        },
        (err) => { console.error("GLTF export error", err); clearExport(); },
        { binary: pendingExport === "glb" }
      );
    } else if (pendingExport === "obj") {
      const exporter = new OBJExporter();
      // Export only visible meshes as a static group
      const visGroup = new THREE.Group();
      modelObj.traverse((c) => {
        if ((c instanceof THREE.SkinnedMesh || c instanceof THREE.Mesh) && c.visible) {
          const clone = new THREE.Mesh(
            (c as THREE.SkinnedMesh).geometry.clone(),
            (c as THREE.SkinnedMesh).material
          );
          clone.applyMatrix4(c.matrixWorld);
          visGroup.add(clone);
        }
      });
      const obj = exporter.parse(visGroup);
      downloadBlob(new Blob([obj], { type: "text/plain" }), `${baseName}.obj`);
      clearExport();
    }
  }, [pendingExport, modelObj, race.id, clearExport]);

  // Load and attach a standalone weapon FBX to the character hand bone
  useEffect(() => {
    if (!modelObj) return;

    // Remove any previously attached standalone weapons
    const TAG = "__standalone_weapon__";
    modelObj.traverse((node) => {
      const toRemove: THREE.Object3D[] = [];
      node.children.forEach((c) => {
        if ((c as THREE.Object3D & { userData: Record<string, unknown> }).userData[TAG]) {
          toRemove.push(c);
        }
      });
      toRemove.forEach((c) => {
        // Dispose the per-clone MeshPhongMaterials created in textureClone() to
        // avoid leaking GPU programs on repeated stance/sheathe/texture changes.
        // Geometry is shared with the source FBX clone tree (do not dispose); the
        // .map points at the shared body atlas (owned elsewhere, do not dispose).
        c.traverse((o) => {
          const mesh = o as THREE.Mesh;
          if (mesh.isMesh && mesh.material) {
            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            mats.forEach((m) => m.dispose());
          }
        });
        node.remove(c);
      });
    });
    weaponClonesRef.current = [];

    // Harvest/build: hide weapons and off-hand. Hands hold the gather tool only.
    if (stanceMode !== "combat") return;

    if (!activeStandaloneWeapon) return;

    const weaponDef = WEAPON_REGISTRY.find((w) => w.id === activeStandaloneWeapon);
    if (!weaponDef || (!weaponDef.file && !weaponDef.meshId)) return;

    let cancelled = false;

    // Shared attach path: given a weapon root (a freshly loaded standalone FBX, or
    // a plain-Mesh group cloned out of the character's internal arsenal), size it,
    // texture it, resolve its grip, and socket it to the hand bone(s).
    const attachRoot = (weaponFbx: THREE.Object3D) => {
        if (cancelled) return;

        // GLB drop-in weapons ship with their own baseColor texture, so they keep
        // their own materials (optionally re-tinted) instead of borrowing the body
        // atlas the way the untextured FBX arsenal does.
        const isGlb =
          !!weaponDef.file && weaponDef.file.toLowerCase().endsWith(".glb");

        // Size the weapon to match the character's authoring unit. The hand bone
        // it attaches to already carries the character's auto-fit scale, so a
        // weapon authored in the same unit as the character needs local scale 1.
        // Snap any order-of-magnitude unit mismatch (e.g. a weapon FBX exported
        // ~100x larger) back onto the character's unit via the same power-of-ten
        // logic used for per-mesh normalization. This replaces the brittle
        // `maxDim > 100 ? 1/maxDim : 1` heuristic, which never fired for in-unit
        // weapons and, when it did, shrank big weapons to near-invisible.
        weaponFbx.updateWorldMatrix(true, true);
        const box = new THREE.Box3().setFromObject(weaponFbx);
        const size = box.getSize(new THREE.Vector3());
        const weaponRawMax = Math.max(size.x, size.y, size.z);
        const bodyRawMax =
          typeof modelObj.userData.bodyRawMax === "number"
            ? (modelObj.userData.bodyRawMax as number)
            : weaponRawMax;
        const weaponScale = powerOfTenScale(bodyRawMax, weaponRawMax);

        // Resolve effective offsets with a three-layer fallback so the entire
        // arsenal grips consistently: live per-weapon override (grip editor) wins,
        // then the per-TYPE override (tune one weapon → every weapon of that type
        // inherits it), then the static per-type/per-weapon default from
        // weapons.ts (gripForWeapon).
        const grip = gripForWeapon(weaponDef);
        const ov = weaponOffsets[weaponDef.id] ?? {};
        const tov = weaponTypeOffsets[weaponDef.type] ?? {};
        const primaryPos = ov.pos ?? tov.pos ?? grip.posOffset;
        const primaryRot = ov.rot ?? tov.rot ?? grip.rotOffset;
        const secondaryPos = ov.lhPos ?? tov.lhPos ?? grip.lhPosOffset;
        const secondaryRot = ov.lhRot ?? tov.lhRot ?? grip.lhRotOffset;
        const stowPos = ov.stowPos ?? tov.stowPos ?? DEFAULT_STOW_POS;
        const stowRot = ov.stowRot ?? tov.stowRot ?? DEFAULT_STOW_ROT;

        // Texture weapon meshes with the shared standard-units atlas (their FBX
        // only references an unloadable .psd, so they ship effectively bare).
        const textureClone = (root: THREE.Object3D) => {
          const tex = bodyTexRef.current;
          root.traverse((c) => {
            if (c instanceof THREE.Mesh || c instanceof THREE.SkinnedMesh) {
              const mats = Array.isArray(c.material) ? c.material : [c.material];
              const next = mats.map((m) => {
                const pm = toPhongMaterial(m as THREE.Material);
                if (tex) {
                  pm.map = tex;
                  pm.color.set(0xffffff);
                }
                pm.needsUpdate = true;
                return pm;
              });
              c.material = Array.isArray(c.material) ? next : next[0];
            }
          });
        };

        // GLB weapons: rebuild each material as a fresh Phong (so detach can safely
        // dispose it without touching the shared GLTF cache) while KEEPING the
        // GLB's own baseColor map. An optional `material` spec re-tints it — e.g. a
        // heavy golden metallic mace via a warm specular highlight.
        const applyGlbMaterial = (root: THREE.Object3D) => {
          const spec = weaponDef.material;
          root.traverse((c) => {
            if (c instanceof THREE.Mesh || c instanceof THREE.SkinnedMesh) {
              const mats = Array.isArray(c.material) ? c.material : [c.material];
              const next = mats.map((m) => {
                const pm = toPhongMaterial(m as THREE.Material);
                if (spec?.keepMap === false) pm.map = null;
                if (spec?.color) pm.color.set(spec.color);
                if (spec?.metallic) {
                  pm.specular.set(spec.specular ?? "#ffe7a0");
                  pm.shininess = spec.shininess ?? 80;
                }
                pm.needsUpdate = true;
                return pm;
              });
              c.material = Array.isArray(c.material) ? next : next[0];
            }
          });
        };

        // Helper: configure a weapon clone with given offsets + grip role, and
        // register it so the live-offset effect can re-pose it without reloading.
        const makeClone = (
          posOff: [number, number, number] | undefined,
          rotOff: [number, number, number] | undefined,
          role: "primary" | "secondary" | "stow",
        ): THREE.Group => {
          const clone = weaponFbx.clone();
          clone.userData[TAG] = true;
          clone.scale.setScalar(weaponScale);
          if (posOff) {
            clone.position.set(posOff[0], posOff[1], posOff[2]);
          }
          if (rotOff) {
            clone.rotation.set(
              THREE.MathUtils.degToRad(rotOff[0]),
              THREE.MathUtils.degToRad(rotOff[1]),
              THREE.MathUtils.degToRad(rotOff[2]),
            );
          }
          if (isGlb) applyGlbMaterial(clone);
          else textureClone(clone);

          // Base grip rotation = the rest pose the per-frame aim pass slerps FROM.
          // Capture the clone's ACTUAL local quaternion (which already reflects any
          // authored rotOff AND any inherent FBX-root rotation), so the first frame
          // blends from the true rest pose, not just the authored offset.
          const gripQuat = new THREE.Quaternion().copy(clone.quaternion);

          const entry: (typeof weaponClonesRef.current)[number] = {
            clone,
            role,
            gripQuat,
          };
          // Combat aim markers only matter for the in-hand primary weapon: an
          // authored tip/edge (weapons.ts or the live override) wins; otherwise
          // they're auto-detected straight from the clone's geometry.
          if (role === "primary") {
            const spec = combatForWeapon(weaponDef);
            const damageRole = ov.role ?? spec.role;
            entry.damageRole = damageRole;
            if (damageRole !== "none") {
              const t = ov.tip ?? spec.tipLocal;
              const e = ov.edge ?? spec.edgeAxis;
              const auto = t && e ? null : detectCombatMarkers(clone, damageRole);
              entry.tip = t ? new THREE.Vector3(t[0], t[1], t[2]) : auto!.tip;
              entry.edge = e
                ? new THREE.Vector3(e[0], e[1], e[2]).normalize()
                : auto!.edge;
            }
          }
          weaponClonesRef.current.push(entry);
          return clone as THREE.Group;
        };

        // ── Stowed: weapon goes on the authored quiver socket ───────────────────
        // Triggered by an explicit "put weapon away" (sheathed) OR a non-combat
        // stance (harvest/build hands are busy). Prefer the artist-authored
        // `Quiver_container` socket (correct back placement); fall back to the
        // upper spine, then model root.
        const stow = sheathed || stanceMode !== "combat";
        if (stow) {
          const STOW_BONES = [
            "Quiver_container",
            "Bip001_Spine2",
            "Bip001_Spine1",
            "Bip001_Spine",
          ];
          let stowed = false;
          for (const boneName of STOW_BONES) {
            if (stowed) break;
            modelObj.traverse((node) => {
              if (!stowed && node.name === boneName) {
                node.add(makeClone(stowPos, stowRot, "stow"));
                stowed = true;
              }
            });
          }
          if (!stowed) modelObj.add(makeClone(stowPos, stowRot, "stow"));
          return;
        }

        const is2H = weaponDef.hands === 2;
        const isOff = weaponDef.hand === "off";
        // Resolve the hand bones robustly (exact Bip001 name first, fuzzy fallback
        // for non-standard skeletons) instead of matching a hard-coded name during
        // traversal — a re-exported or Mixamo-named FBX would otherwise miss every
        // bone and dump the weapon on the model root.
        const rHand = findHandBone(modelObj, "R");
        const lHand = findHandBone(modelObj, "L");

        let attached = false;
        if (is2H) {
          if (rHand) {
            rHand.add(makeClone(primaryPos, primaryRot, "primary"));
            attached = true;
          }
          if (lHand) {
            lHand.add(makeClone(secondaryPos, secondaryRot, "secondary"));
            attached = true;
          }
        } else if (isOff) {
          // Off-hand weapon prefers the left hand, but falls back to the right so
          // it still lands in a hand if only one resolves.
          const target = lHand ?? rHand;
          if (target) {
            target.add(makeClone(primaryPos, primaryRot, "primary"));
            attached = true;
          }
        } else {
          const target = rHand ?? lHand;
          if (target) {
            target.add(makeClone(primaryPos, primaryRot, "primary"));
            attached = true;
          }
        }

        // Last-resort fallback: attach to model root if no hand bone resolved.
        if (!attached) {
          modelObj.add(makeClone(primaryPos, primaryRot, "primary"));
        }

        // Clones now exist & are registered — trigger the live-offset effect so the
        // newest overrides apply even if they were edited during this async load.
        setWeaponAttachVersion((v) => v + 1);
    };

    if (weaponDef.file) {
      if (weaponDef.file.toLowerCase().endsWith(".glb")) {
        const loader = new GLTFLoader();
        loader.load(
          weaponDef.file,
          (gltf) => attachRoot(gltf.scene),
          undefined,
          (err) => console.warn("Standalone weapon load failed:", err),
        );
      } else {
        const loader = new FBXLoader();
        loader.load(
          weaponDef.file,
          (weaponFbx) => attachRoot(weaponFbx),
          undefined,
          (err) => console.warn("Standalone weapon load failed:", err),
        );
      }
    } else if (weaponDef.meshId) {
      // Internal arsenal: the weapon/shield is a static mesh embedded in the
      // already-loaded character FBX. Clone its geometry into a plain Mesh group
      // (drop skinning — these props are rigid) and run the same socket path. No
      // async load. Geometry is SHARED with the source model and must never be
      // disposed on detach (the cleanup only disposes per-clone materials).
      const meshId = weaponDef.meshId;
      const root = new THREE.Group();
      modelObj.traverse((node) => {
        if (
          node.name === meshId &&
          (node instanceof THREE.Mesh || node instanceof THREE.SkinnedMesh)
        ) {
          const src = node as THREE.Mesh;
          // Drop skinning (these props are rigid) but PRESERVE the source node's
          // authored local transform so the clone keeps the same orientation/pivot
          // the asset was modelled with — mirroring how a standalone weapon FBX's
          // root→mesh child is laid out. Forcing identity here would strip the
          // authored pose and make the per-type grip compensate for transform loss
          // instead of real per-type differences.
          const m = new THREE.Mesh(src.geometry, src.material);
          m.position.copy(src.position);
          m.quaternion.copy(src.quaternion);
          m.scale.copy(src.scale);
          root.add(m);
        }
      });
      if (root.children.length > 0) attachRoot(root);
      else console.warn("Internal weapon mesh not found in model:", meshId);
    }

    return () => { cancelled = true; };
    // weaponOffsets / weaponTypeOffsets intentionally omitted: offset edits are
    // applied live by the effect below (re-posing existing clones) instead of
    // reloading the FBX.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modelObj, activeStandaloneWeapon, stanceMode, sheathed, weaponTexVersion]);

  // Harvest-tool prop attach: socket the active harvest tool's mesh (currently the
  // fishing rod — the FIRST real tool mesh) onto a hand bone while in the Harvest
  // stance. Mirrors the weapon-attach path (findHandBone + socket) but runs the
  // tool through the standards loader (toolMesh) since tools ship as standalone
  // GLBs with their own units/materials rather than as embedded character meshes.
  // Only shows in the harvest stance so it never clashes with an equipped weapon.
  useEffect(() => {
    for (const c of toolClonesRef.current) {
      c.parent?.remove(c);
      disposeToolClone(c);
    }
    toolClonesRef.current = [];

    if (!modelObj || !activeHarvestTool || stanceMode !== "harvest") return;
    const tool = harvestToolById(activeHarvestTool);

    // Resolve the mesh to attach: a user-uploaded override takes precedence over
    // the pack asset, so tools with no shipped mesh ("awaiting asset") still show
    // once the user uploads one in the Harvest tab.
    const override = harvestToolAssets[activeHarvestTool];
    let descriptor: { url: string; format: ToolAssetFormat } | null = null;
    if (override) {
      descriptor = { url: override.url, format: override.format };
    } else if (tool.model && !tool.awaitingAsset) {
      descriptor = {
        url: assetUrl(`/assets/${tool.model}`),
        format: "glb",
      };
    }
    if (!descriptor) return;

    const bone =
      tool.socket === "leftHand"
        ? findHandBone(modelObj, "L") ?? findHandBone(modelObj, "R")
        : findHandBone(modelObj, "R") ?? findHandBone(modelObj, "L");
    if (!bone) return;

    let cancelled = false;
    loadToolSourceAny(descriptor.url, descriptor.format)
      .then((source) => {
        if (cancelled || !bone) return;
        const clone = fitToolForHand(source, bone);
        bone.add(clone);
        toolClonesRef.current.push(clone);
      })
      .catch((err) => console.warn("Harvest tool mesh load failed:", err));

    return () => {
      cancelled = true;
    };
  }, [modelObj, activeHarvestTool, harvestToolAssets, stanceMode]);

  // Live grip tuning: re-pose the already-attached weapon clone(s) when the
  // per-weapon offset overrides change, without reloading the FBX (smooth slider
  // dragging). Reads the same role → offset mapping as the attach effect.
  useEffect(() => {
    const def = activeStandaloneWeapon
      ? WEAPON_REGISTRY.find((w) => w.id === activeStandaloneWeapon)
      : undefined;
    if (!def) return;
    const grip = gripForWeapon(def);
    const ov = weaponOffsets[def.id] ?? {};
    const tov = weaponTypeOffsets[def.type] ?? {};
    for (const entry of weaponClonesRef.current) {
      const { clone, role } = entry;
      const pos =
        role === "primary" ? ov.pos ?? tov.pos ?? grip.posOffset
        : role === "secondary" ? ov.lhPos ?? tov.lhPos ?? grip.lhPosOffset
        : ov.stowPos ?? tov.stowPos ?? DEFAULT_STOW_POS;
      const rot =
        role === "primary" ? ov.rot ?? tov.rot ?? grip.rotOffset
        : role === "secondary" ? ov.lhRot ?? tov.lhRot ?? grip.lhRotOffset
        : ov.stowRot ?? tov.stowRot ?? DEFAULT_STOW_ROT;
      clone.position.set(pos?.[0] ?? 0, pos?.[1] ?? 0, pos?.[2] ?? 0);
      if (rot) {
        clone.rotation.set(
          THREE.MathUtils.degToRad(rot[0]),
          THREE.MathUtils.degToRad(rot[1]),
          THREE.MathUtils.degToRad(rot[2]),
        );
      } else {
        clone.rotation.set(0, 0, 0);
      }
      // Keep the aim pass's "rest pose" in sync with the live grip rotation.
      entry.gripQuat.copy(clone.quaternion);

      // Re-resolve combat markers from live overrides (role / tip / edge).
      if (role === "primary") {
        const spec = combatForWeapon(def);
        const damageRole = ov.role ?? spec.role;
        entry.damageRole = damageRole;
        if (damageRole === "none") {
          entry.tip = undefined;
          entry.edge = undefined;
        } else {
          const t = ov.tip ?? spec.tipLocal;
          const e = ov.edge ?? spec.edgeAxis;
          const auto = t && e ? null : detectCombatMarkers(clone, damageRole);
          entry.tip = t ? new THREE.Vector3(t[0], t[1], t[2]) : auto!.tip;
          entry.edge = e
            ? new THREE.Vector3(e[0], e[1], e[2]).normalize()
            : auto!.edge;
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weaponOffsets, weaponTypeOffsets, activeStandaloneWeapon, weaponAttachVersion]);

  // Play a stow / draw transition clip when the weapon is stowed/drawn (explicit
  // sheathe OR a stance change) with a weapon equipped.
  const stow = sheathed || stanceMode !== "combat";
  const prevStowRef = useRef(stow);
  useEffect(() => {
    const prev = prevStowRef.current;
    prevStowRef.current = stow;
    if (prev === stow || !activeStandaloneWeapon) return;
    const clipName = stow
      ? "Put Back Rifle Behind Shoulder"
      : "Grab Rifle From Behind Shoulder";
    const clip = UPLOADED_ANIMS.find((c) => c.name === clipName);
    if (clip) setCurrentAnim(clip);
  }, [stow, activeStandaloneWeapon, setCurrentAnim]);

  useFrame((state, delta) => {
    // While dead, physics owns the bones — skip the mixer + all procedural pose
    // offsets so they don't fight the ragdoll writeback.
    if (isRagdoll) return;

    // AnimationDirector owns mixer.update when bootstrapped (StudioAnimDirector).
    if (!getStudioDirector() && mixerRef.current) mixerRef.current.update(delta);

    const action = currentActionRef.current ?? getStudioDirector()?.overlayAction ?? null;
    if (action) {
      const clip = action.getClip();
      const dur = clip.duration;

      // Scrub: one-shot target set by the UI scrub bar or Stop button
      const scrubTarget = useCharacterStore.getState().animScrubTo;
      if (scrubTarget !== null && dur > 0) {
        action.time = Math.max(0, Math.min(dur, (scrubTarget / 100) * dur));
        // Tick mixer by 0 to flush bone poses while paused
        mixerRef.current!.update(0);
        setAnimScrubTo(null);
      }

      // Trim: enforce [trimStart%, trimEnd%] window — clamp (no wrap), stop at trimEnd
      if (dur > 0) {
        const tStart = (animTrimStart / 100) * dur;
        const tEnd   = (animTrimEnd   / 100) * dur;
        if (tEnd > tStart) {
          if (action.time < tStart) action.time = tStart;
          if (action.time >= tEnd && !action.paused) {
            action.time = tEnd;
            // Hold / replay / return-to-idle, per the user's "On end" choice.
            applyEndBehavior(action);
          }
        }
      }

      // Progress readback — throttled to ~10 fps
      _frameIdx.current++;
      if (_frameIdx.current % 6 === 0 && dur > 0) {
        setAnimProgress(Math.round((action.time / dur) * 100));
      }
    }

    // Mirror: swap L/R bone quaternions and reflect across the YZ plane
    // This runs BEFORE arm-space so arm-space is applied to whichever side ends up jabbing
    if (animMirror) {
      for (const [bL, bR] of mirrorPairsRef.current) {
        // Save left quaternion
        _qTmp.current.copy(bL.quaternion);
        // Reflect right → left: negate x to mirror across YZ plane
        bL.quaternion.set(-bR.quaternion.x, bR.quaternion.y, bR.quaternion.z, bR.quaternion.w);
        // Reflect old-left → right
        bR.quaternion.set(-_qTmp.current.x, _qTmp.current.y, _qTmp.current.z, _qTmp.current.w);
      }
    }

    // Arm-Space: after mixer (and optional mirror) sets bone rotations, apply an additive Z offset
    // 50 = no change, 0 = arms tucked in, 100 = arms spread wide (±25°)
    if (animArmSpace !== 50) {
      const offsetRad = THREE.MathUtils.degToRad((animArmSpace - 50) / 50 * 25);
      if (armLRef.current) {
        _qArm.current.setFromAxisAngle(_vAxis.current,  offsetRad);
        armLRef.current.quaternion.multiply(_qArm.current);
      }
      if (armRRef.current) {
        _qArm.current.setFromAxisAngle(_vAxis.current, -offsetRad);
        armRRef.current.quaternion.multiply(_qArm.current);
      }
    }

    // Head-look: layer a procedural yaw/pitch offset over the animated neck/head
    // pose. The slider range -100..100 maps to clamped joint limits (yaw ±70°,
    // pitch ±45°). The rotation is built in WORLD space (yaw about world-up,
    // pitch about world-right) so it reads correctly regardless of per-bone roll
    // or the character's facing, then converted into each bone's local space so
    // it composes cleanly on top of the base clip without fighting it. The look
    // is split across neck and head for a natural, distributed turn.
    if (lookYaw !== 0 || lookPitch !== 0) {
      const yawRad = THREE.MathUtils.degToRad((lookYaw / 100) * 70);
      const pitchRad = THREE.MathUtils.degToRad((lookPitch / 100) * 45);
      _qYaw.current.setFromAxisAngle(_vYawAxis.current, yawRad);
      _qPitch.current.setFromAxisAngle(_vPitchAxis.current, pitchRad);
      // Full world-space look rotation = yaw ∘ pitch
      _qLook.current.copy(_qYaw.current).multiply(_qPitch.current);

      applyLookToBone(neckRef.current, 0.45);
      applyLookToBone(headRef.current, 0.55);
    }

    // Hand-roll: additive wrist roll about each forearm's long axis (opposite
    // sign L/R so both rotate "outward"), un-curling hands on weapon grips.
    // Runs after the clip because the mixer overwrites bone rotations each frame.
    if (bodyTuning.handRollDeg !== 0) {
      const rad = THREE.MathUtils.degToRad(bodyTuning.handRollDeg);
      if (handLRef.current) {
        _qRoll.current.setFromAxisAngle(handAxisLRef.current, rad);
        handLRef.current.quaternion.multiply(_qRoll.current);
      }
      if (handRRef.current) {
        _qRoll.current.setFromAxisAngle(handAxisRRef.current, -rad);
        handRRef.current.quaternion.multiply(_qRoll.current);
      }
    }

    // ── Weapon aim ────────────────────────────────────────────────────────────
    // Rotate the equipped primary weapon's damage edge toward the invisible aim
    // target (model-local forward/height/side). The clone is a child of the hand
    // bone, so we build the world rotation that points its edge axis from the
    // hand at the target, convert it into the clone's local frame, and slerp the
    // grip→aimed pose by `weight`. Shields present their block face outward at all
    // times; weapons aim only during attack clips (unless attackOnly is off).
    {
      const aim = useCharacterStore.getState().weaponAim;
      const combat = useCharacterStore.getState().combat;
      const animName = useCharacterStore.getState().currentAnim.name;
      const isAttack =
        /attack|swing|slash|stab|chop|cleave|cast|thrust|strike|combo|shoot|fire/i.test(
          animName,
        );
      if (modelObj) {
        modelObj.updateWorldMatrix(true, false);
        _aimTargetWorld.current
          .set(aim.side, aim.height, aim.forward)
          .applyMatrix4(modelObj.matrixWorld);
      }
      for (const entry of weaponClonesRef.current) {
        if (
          entry.role !== "primary" ||
          !entry.tip ||
          !entry.edge ||
          !entry.damageRole ||
          entry.damageRole === "none"
        ) {
          continue;
        }
        const clone = entry.clone;
        const parent = clone.parent;
        if (!parent) continue;
        const isShield = entry.damageRole === "shield";
        const w = isShield
          ? aim.weight
          : aim.attackOnly
            ? isAttack
              ? aim.weight
              : 0
            : aim.weight;
        if (w <= 1e-4) {
          clone.quaternion.copy(entry.gripQuat);
          // Not aiming this frame (e.g. between attacks) — drop the swept-tip
          // history so the next attack starts a fresh hit window (no false
          // intersection across the gap).
          entry.tipTracked = false;
          entry.tipInside = false;
          continue;
        }
        // getWorldQuaternion forces an ancestor matrix update, so parent.matrixWorld
        // is current for the tip transform below.
        parent.getWorldQuaternion(_qAimParent.current);
        _qWorldBase.current.copy(_qAimParent.current).multiply(entry.gripQuat);
        _qAimParentInv.current.copy(_qAimParent.current).invert();

        if (isShield) {
          // Shields present a FACE, not a point: align the plate normal (edge axis)
          // outward toward the target, rotating about the hand pivot.
          parent.getWorldPosition(_aimPivot.current);
          _edgeWorld.current
            .copy(entry.edge)
            .applyQuaternion(_qWorldBase.current)
            .normalize();
          _desiredDir.current.subVectors(
            _aimTargetWorld.current,
            _aimPivot.current,
          );
          if (_desiredDir.current.lengthSq() < 1e-8) {
            clone.quaternion.copy(entry.gripQuat);
            continue;
          }
          _desiredDir.current.normalize();
          // A shield's plate has two faces — present whichever already faces more
          // toward the target (the minimal turn) so the block face is outward.
          if (_edgeWorld.current.dot(_desiredDir.current) < 0) {
            _edgeWorld.current.negate();
          }
          _qAimDelta.current.setFromUnitVectors(
            _edgeWorld.current,
            _desiredDir.current,
          );
        } else {
          // True hit-point aim: rotate about the clone's own origin so the ACTUAL
          // damage tip (not just the abstract long axis) lands on the line to the
          // target. Works for curved/off-axis blades where tip ∉ edge axis.
          _mAimLocal.current.compose(
            clone.position,
            entry.gripQuat,
            clone.scale,
          );
          _mAimBase.current.multiplyMatrices(
            parent.matrixWorld,
            _mAimLocal.current,
          );
          _aimCloneOrigin.current.setFromMatrixPosition(_mAimBase.current);
          _aimTipWorld.current.copy(entry.tip).applyMatrix4(_mAimBase.current);
          _aimCurDir.current.subVectors(
            _aimTipWorld.current,
            _aimCloneOrigin.current,
          );
          _desiredDir.current.subVectors(
            _aimTargetWorld.current,
            _aimCloneOrigin.current,
          );
          if (
            _aimCurDir.current.lengthSq() < 1e-8 ||
            _desiredDir.current.lengthSq() < 1e-8
          ) {
            clone.quaternion.copy(entry.gripQuat);
            continue;
          }
          _aimCurDir.current.normalize();
          _desiredDir.current.normalize();
          _qAimDelta.current.setFromUnitVectors(
            _aimCurDir.current,
            _desiredDir.current,
          );
        }
        _qAimWorld.current.copy(_qAimDelta.current).multiply(_qWorldBase.current);
        _qAimLocal.current.copy(_qAimParentInv.current).multiply(_qAimWorld.current);
        clone.quaternion.copy(entry.gripQuat).slerp(_qAimLocal.current, Math.min(w, 1));

        // ── Weapon hit test ─────────────────────────────────────────────────
        // Non-shield damage parts (blade/pierce/blunt): when the tip sweeps
        // through the dummy's hit volume (centred on the shared aim target),
        // fire a hit. Swept-segment vs. sphere catches fast swings without
        // tunnelling; an inside-flag makes it an edge trigger (one hit per
        // entry into the volume). `entry.tip` world pos was computed above.
        if (combat.enabled && !isShield && combatApiRef.current) {
          if (!entry.prevTipWorld) entry.prevTipWorld = new THREE.Vector3();
          if (!entry.tipTracked) {
            entry.prevTipWorld.copy(_aimTipWorld.current);
            entry.tipTracked = true;
            entry.tipInside = false;
          }
          const hitting = segmentHitsSphere(
            entry.prevTipWorld,
            _aimTipWorld.current,
            _aimTargetWorld.current,
            combat.hitRadius,
          );
          if (hitting && !entry.tipInside) {
            combatApiRef.current.reportWeaponHit(
              _aimTipWorld.current,
              entry.damageRole,
            );
          }
          entry.tipInside = hitting;
          entry.prevTipWorld.copy(_aimTipWorld.current);
        }
      }
    }

    // Drive the bow rig LAST, so it reads fully-posed bones this same frame.
    bowUpdateRef.current?.(delta);

    // ── Hover / Levitation ─────────────────────────────────────────────────
    // Visual-only vertical offset on the character GROUP. Rotation-only clips
    // can't leave the floor, so the lift lives here, composing on top of the
    // inner model's auto-fit feet-on-ground placement (height measured from the
    // ground). Runs only while alive (ragdoll bails out at the top of useFrame),
    // so it never fights the physics writeback. A skill's extended cast lifts via
    // `castHoverHeight`; otherwise the manual Hover toggle governs.
    const hgroup = groupRef.current;
    if (hgroup) {
      const { hover, castHoverHeight } = useCharacterStore.getState();
      const active = castHoverHeight != null || hover.enabled;
      const targetY =
        castHoverHeight != null ? castHoverHeight : hover.enabled ? hover.height : 0;
      // Ease toward the target so lifts/settles float instead of popping.
      hoverYRef.current += (targetY - hoverYRef.current) * Math.min(1, delta * 6);
      if (Math.abs(hoverYRef.current) < 1e-4) hoverYRef.current = 0;

      let y = hoverYRef.current;
      if (active && hover.bob > 0) {
        y += Math.sin(state.clock.elapsedTime * 2) * hover.bob;
      }
      hgroup.position.y = y;

      if (active && hover.spin) {
        hgroup.rotation.y += delta * 0.6;
        if (hgroup.rotation.y > Math.PI) hgroup.rotation.y -= Math.PI * 2;
        hgroup.rotation.z = Math.sin(state.clock.elapsedTime * 1.3) * 0.05;
      } else if (hgroup.rotation.y !== 0 || hgroup.rotation.z !== 0) {
        // Settle spin/tilt back to neutral when spin is off or hover ends.
        const k = Math.min(1, delta * 6);
        hgroup.rotation.y += (0 - hgroup.rotation.y) * k;
        hgroup.rotation.z += (0 - hgroup.rotation.z) * k;
        if (Math.abs(hgroup.rotation.y) < 1e-4) hgroup.rotation.y = 0;
        if (Math.abs(hgroup.rotation.z) < 1e-4) hgroup.rotation.z = 0;
      }
    }
  });

  // Apply a fraction of the world-space look rotation to a bone, converted into
  // the bone's local frame: newLocal = inv(parentWorld) · Δworld · parentWorld · oldLocal.
  // This is axis-agnostic (works for any race's bone roll) and preserves the
  // animated pose. `fraction` slerps the offset so neck + head sum to the full turn.
  function applyLookToBone(bone: THREE.Bone | null, fraction: number) {
    if (!bone) return;
    const parent = bone.parent;
    if (parent) parent.getWorldQuaternion(_qParent.current);
    else _qParent.current.identity();
    _qParentInv.current.copy(_qParent.current).invert();

    // Partial world-space delta (identity → full look, by fraction)
    _qTmp.current.identity().slerp(_qLook.current, fraction);

    // bone.quaternion = inv(parentW) · Δ · parentW · oldLocal
    bone.quaternion
      .premultiply(_qParent.current)
      .premultiply(_qTmp.current)
      .premultiply(_qParentInv.current);
  }

  return (
    <group ref={groupRef}>
      {modelObj && (
        <primitive
          object={modelObj}
          onClick={editMode ? handleMeshPick : undefined}
          onPointerMove={editMode ? handleMeshHover : undefined}
          onPointerOut={editMode ? handleMeshHoverOut : undefined}
        />
      )}
      {editMode && selectedObj && selectedObj.visible && (
        <TransformControls
          object={selectedObj}
          mode={gizmoMode}
          onObjectChange={() => {
            setMeshTransform(selectedObj.name, {
              position: [selectedObj.position.x, selectedObj.position.y, selectedObj.position.z],
              rotation: [selectedObj.rotation.x, selectedObj.rotation.y, selectedObj.rotation.z],
              scale: [selectedObj.scale.x, selectedObj.scale.y, selectedObj.scale.z],
            });
          }}
        />
      )}
      {modelObj && <FaceOverlay modelObj={modelObj} />}
      {modelObj && (
        <BowRig
          modelObj={modelObj}
          currentActionRef={currentActionRef}
          bowUpdateRef={bowUpdateRef}
        />
      )}
      {modelObj && (
        <WeaponAimDebug modelObj={modelObj} clonesRef={weaponClonesRef} />
      )}
      {modelObj && (
        <CombatRig
          modelObj={modelObj}
          clonesRef={weaponClonesRef}
          apiRef={combatApiRef}
        />
      )}
      {modelObj && <SkillVfxBurst modelObj={modelObj} />}
      {modelObj && showSkeleton && <skeletonHelper args={[modelObj]} />}
      {mixerRef.current && skeletonRef.current && modelObj && (
        <>
          <StudioAnimDirector
            mixer={mixerRef.current}
            animPack={activeWeapon}
            currentActionRef={currentActionRef}
          />
          <AnimationLoader
            mixer={mixerRef.current}
            skeleton={skeletonRef.current}
            modelObj={modelObj}
            anim={currentAnim}
            speed={speed}
            currentActionRef={currentActionRef}
          />
        </>
      )}
    </group>
  );
}

// ── Weapon-aim debug gizmos ───────────────────────────────────────────────────
// Visualizes the aim system (gated by weaponAim.showDebug): a cyan sphere at the
// invisible aim target, a yellow sphere at the primary weapon's damage tip, a red
// arrow along its edge axis, and a line from tip → target. All drawn on top
// (depthTest off) so they're visible through the model while tuning.
type AimCloneEntry = {
  clone: THREE.Object3D;
  role: "primary" | "secondary" | "stow";
  damageRole?: WeaponDamageRole;
  tip?: THREE.Vector3;
  edge?: THREE.Vector3;
  gripQuat: THREE.Quaternion;
};

function WeaponAimDebug({
  modelObj,
  clonesRef,
}: {
  modelObj: THREE.Group;
  clonesRef: MutableRefObject<AimCloneEntry[]>;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const targetRef = useRef<THREE.Mesh>(null);
  const tipRef = useRef<THREE.Mesh>(null);

  const arrow = useMemo(
    () =>
      new THREE.ArrowHelper(
        new THREE.Vector3(0, 0, 1),
        new THREE.Vector3(),
        0.25,
        0xff4040,
      ),
    [],
  );
  const lineObj = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(6), 3));
    const l = new THREE.Line(
      g,
      new THREE.LineBasicMaterial({ color: 0xffcc00, transparent: true, opacity: 0.8 }),
    );
    l.frustumCulled = false;
    return l;
  }, []);

  useEffect(() => {
    [arrow.line.material, arrow.cone.material, lineObj.material].forEach((m) => {
      (m as THREE.Material).depthTest = false;
    });
    arrow.renderOrder = 999;
    lineObj.renderOrder = 999;
    return () => {
      arrow.dispose();
      lineObj.geometry.dispose();
      (lineObj.material as THREE.Material).dispose();
    };
  }, [arrow, lineObj]);

  const _t = useRef(new THREE.Vector3());
  const _tip = useRef(new THREE.Vector3());
  const _edge = useRef(new THREE.Vector3());
  const _nm = useRef(new THREE.Matrix3());

  useFrame(() => {
    const aim = useCharacterStore.getState().weaponAim;
    const on = aim.showDebug;
    if (groupRef.current) groupRef.current.visible = on;
    arrow.visible = on;
    lineObj.visible = on;
    if (!on) return;

    modelObj.updateWorldMatrix(true, false);
    _t.current
      .set(aim.side, aim.height, aim.forward)
      .applyMatrix4(modelObj.matrixWorld);
    if (targetRef.current) targetRef.current.position.copy(_t.current);

    const entry = clonesRef.current.find(
      (e) =>
        e.role === "primary" &&
        e.tip &&
        e.edge &&
        e.damageRole &&
        e.damageRole !== "none",
    );
    if (entry && entry.tip && entry.edge) {
      const clone = entry.clone;
      clone.updateWorldMatrix(true, false);
      _tip.current.copy(entry.tip).applyMatrix4(clone.matrixWorld);
      _edge.current
        .copy(entry.edge)
        .applyMatrix3(_nm.current.getNormalMatrix(clone.matrixWorld))
        .normalize();

      if (tipRef.current) {
        tipRef.current.visible = true;
        tipRef.current.position.copy(_tip.current);
      }
      arrow.visible = true;
      arrow.position.copy(_tip.current);
      arrow.setDirection(_edge.current);
      arrow.setLength(Math.max(_tip.current.distanceTo(_t.current) * 0.3, 0.08));

      const lp = lineObj.geometry.attributes.position as THREE.BufferAttribute;
      lp.setXYZ(0, _tip.current.x, _tip.current.y, _tip.current.z);
      lp.setXYZ(1, _t.current.x, _t.current.y, _t.current.z);
      lp.needsUpdate = true;
      lineObj.visible = true;
    } else {
      if (tipRef.current) tipRef.current.visible = false;
      arrow.visible = false;
      lineObj.visible = false;
    }
  });

  return (
    <group ref={groupRef}>
      <mesh ref={targetRef}>
        <sphereGeometry args={[0.05, 14, 14]} />
        <meshBasicMaterial color="#36e0ff" transparent opacity={0.85} depthTest={false} />
      </mesh>
      <mesh ref={tipRef} visible={false}>
        <sphereGeometry args={[0.03, 12, 12]} />
        <meshBasicMaterial color="#ffcc00" depthTest={false} />
      </mesh>
      <primitive object={arrow} />
      <primitive object={lineObj} />
    </group>
  );
}

// ── Combat: hit detection + shield blocking ───────────────────────────────────
// Turns the weapon-aim seam into real interaction. A training dummy sits at the
// shared aim target (model-local forward/height/side); its hit volume is the
// sphere weapons already aim at, so any race/weapon that aims lands hits with
// zero per-weapon tuning. Two interactions:
//   • WEAPON HIT — the main aim pass (which already has the tip world position)
//     swept-tests the tip vs. the dummy sphere and calls reportWeaponHit().
//   • SHIELD BLOCK — the dummy periodically "strikes back": an incoming bolt
//     flies from the dummy toward the character's torso. If the equipped shield
//     (damageRole "shield", auto block-face presented by the aim pass) is
//     interposed on its path, the bolt is intercepted; otherwise it connects.
// Visible feedback only (dummy / shield / torso flashes + sparks + tallies) — no
// damage model, matching the task scope.

/** Imperative handle the aim pass uses to report a landed weapon hit. */
interface CombatApi {
  reportWeaponHit: (worldPoint: THREE.Vector3, role: WeaponDamageRole) => void;
}

/** True if the segment a→b passes within `r` of sphere centre `c`. */
function segmentHitsSphere(
  a: THREE.Vector3,
  b: THREE.Vector3,
  c: THREE.Vector3,
  r: number,
): boolean {
  const abx = b.x - a.x, aby = b.y - a.y, abz = b.z - a.z;
  const acx = c.x - a.x, acy = c.y - a.y, acz = c.z - a.z;
  const ab2 = abx * abx + aby * aby + abz * abz;
  let t = ab2 > 1e-12 ? (acx * abx + acy * aby + acz * abz) / ab2 : 0;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  const px = a.x + abx * t, py = a.y + aby * t, pz = a.z + abz * t;
  const dx = px - c.x, dy = py - c.y, dz = pz - c.z;
  return dx * dx + dy * dy + dz * dz <= r * r;
}

const SPARK_POOL = 10;     // simultaneous impact bursts
const SPARK_LIFE = 0.34;   // seconds a burst lives
const STRIKE_POOL = 4;     // simultaneous incoming bolts
const STRIKE_SPEED = 3.2;  // world units / second
const STRIKE_LIFE = 2.5;   // seconds before a bolt despawns
const TORSO_RADIUS = 0.26; // incoming-hit volume on the character's chest
const FLASH_TIME = 0.32;   // dummy / shield / torso flash duration

type SparkSlot = { pos: THREE.Vector3; t: number; color: THREE.Color } | null;
type StrikeSlot = { pos: THREE.Vector3; dir: THREE.Vector3; t: number } | null;

function CombatRig({
  modelObj,
  clonesRef,
  apiRef,
}: {
  modelObj: THREE.Group;
  clonesRef: MutableRefObject<AimCloneEntry[]>;
  apiRef: MutableRefObject<CombatApi | null>;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const dummyCoreRef = useRef<THREE.Mesh>(null);
  const torsoBoneRef = useRef<THREE.Object3D | null>(null);
  const sparkRefs = useRef<(THREE.Mesh | null)[]>([]);
  const strikeRefs = useRef<(THREE.Mesh | null)[]>([]);
  const sparksRef = useRef<SparkSlot[]>(Array.from({ length: SPARK_POOL }, () => null));
  const strikesRef = useRef<StrikeSlot[]>(Array.from({ length: STRIKE_POOL }, () => null));
  const dummyFlashRef = useRef(0);
  const strikeTimerRef = useRef(0);
  const prevNonceRef = useRef(useCharacterStore.getState().combatStrikeNonce);
  // Per-shield-clone block radius (world units), cached by clone uuid so the
  // block test never re-traverses geometry each frame.
  const shieldRadiusRef = useRef<Map<string, number>>(new Map());

  // Scratch (no per-frame allocation).
  const _center = useRef(new THREE.Vector3());
  const _torso = useRef(new THREE.Vector3());
  const _shieldPos = useRef(new THREE.Vector3());
  const _prevStrike = useRef(new THREE.Vector3());
  const _tmpBox = useRef(new THREE.Box3());
  const _tmpSphere = useRef(new THREE.Sphere());

  // Find a torso bone to aim incoming strikes at (chest, then spine fallbacks).
  useEffect(() => {
    torsoBoneRef.current = null;
    const names = ["Bip001_Spine2", "Bip001_Spine1", "Bip001_Spine", "Bip001_Pelvis"];
    for (const n of names) {
      if (torsoBoneRef.current) break;
      modelObj.traverse((o) => {
        if (!torsoBoneRef.current && o.name === n) torsoBoneRef.current = o;
      });
    }
  }, [modelObj]);

  // Expose the hit-report handle to the parent's aim pass.
  useEffect(() => {
    apiRef.current = {
      reportWeaponHit: (worldPoint, role) => {
        useCharacterStore.getState().recordHit();
        dummyFlashRef.current = FLASH_TIME;
        // role tints the spark: blade cyan, pierce amber, blunt orange.
        spawnSpark(
          worldPoint,
          role === "pierce" ? "#ffd166" : role === "blunt" ? "#ff7b3d" : "#7df9ff",
        );
        const lab = useEditorStore.getState().impactLab;
        if (lab.ragdollOnHeavy && role === "blunt" && !useCharacterStore.getState().isRagdoll) {
          useCharacterStore.getState().triggerDeath();
        }
      },
    };
    return () => {
      apiRef.current = null;
    };
  }, [apiRef]);

  function spawnSpark(at: THREE.Vector3, color: string) {
    const combat = useCharacterStore.getState().combat;
    if (!combat.showImpacts) return;
    const slots = sparksRef.current;
    let idx = slots.findIndex((s) => s === null);
    if (idx === -1) idx = 0; // recycle oldest-ish
    slots[idx] = { pos: new THREE.Vector3().copy(at), t: 0, color: new THREE.Color(color) };
  }

  function spawnStrike(from: THREE.Vector3, toward: THREE.Vector3) {
    const slots = strikesRef.current;
    let idx = slots.findIndex((s) => s === null);
    if (idx === -1) return; // all bolts in flight — skip this one
    const dir = new THREE.Vector3().subVectors(toward, from);
    if (dir.lengthSq() < 1e-8) return;
    dir.normalize();
    slots[idx] = { pos: new THREE.Vector3().copy(from), dir, t: 0 };
  }

  // World block-sphere of the equipped shield (auto from geometry, cached).
  function shieldBlockSphere(out: THREE.Vector3): number | null {
    const entry = clonesRef.current.find(
      (e) => e.damageRole === "shield" && e.clone.parent,
    );
    if (!entry) return null;
    const clone = entry.clone;
    clone.getWorldPosition(out);
    const cache = shieldRadiusRef.current;
    let r = cache.get(clone.uuid);
    if (r === undefined) {
      _tmpBox.current.setFromObject(clone);
      if (_tmpBox.current.isEmpty()) return null;
      _tmpBox.current.getBoundingSphere(_tmpSphere.current);
      // Slightly enlarge: a held shield should forgive near-misses.
      r = _tmpSphere.current.radius * 1.15;
      cache.set(clone.uuid, r);
    }
    return r;
  }

  useFrame((_, delta) => {
    const combat = useCharacterStore.getState().combat;
    const on = combat.enabled;
    if (groupRef.current) groupRef.current.visible = on;

    // Hit-volume centre = the shared aim target (what weapons aim at).
    const aim = useCharacterStore.getState().weaponAim;
    modelObj.updateWorldMatrix(true, false);
    _center.current
      .set(aim.side, aim.height, aim.forward)
      .applyMatrix4(modelObj.matrixWorld);

    // Dummy core sits at the hit volume; flash + pulse on a landed hit.
    if (dummyCoreRef.current) {
      dummyCoreRef.current.position.copy(_center.current);
      const flash = dummyFlashRef.current > 0 ? dummyFlashRef.current / FLASH_TIME : 0;
      const mat = dummyCoreRef.current.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = 0.2 + flash * 1.6;
      const s = combat.hitRadius * (1 + flash * 0.25);
      dummyCoreRef.current.scale.setScalar(s);
    }
    if (dummyFlashRef.current > 0) dummyFlashRef.current = Math.max(0, dummyFlashRef.current - delta);

    if (!on) {
      // Park all transient visuals when combat is off.
      for (let i = 0; i < SPARK_POOL; i++) {
        sparksRef.current[i] = null;
        const m = sparkRefs.current[i];
        if (m) m.visible = false;
      }
      for (let i = 0; i < STRIKE_POOL; i++) {
        strikesRef.current[i] = null;
        const m = strikeRefs.current[i];
        if (m) m.visible = false;
      }
      prevNonceRef.current = useCharacterStore.getState().combatStrikeNonce;
      return;
    }

    // ── Incoming strikes (shield-block test) ────────────────────────────────
    // Manual trigger (UI nonce) always fires; auto timer fires on interval.
    const nonce = useCharacterStore.getState().combatStrikeNonce;
    let fire = false;
    if (nonce !== prevNonceRef.current) {
      prevNonceRef.current = nonce;
      fire = true;
    }
    if (combat.autoStrike) {
      strikeTimerRef.current += delta;
      if (strikeTimerRef.current >= combat.strikeInterval) {
        strikeTimerRef.current = 0;
        fire = true;
      }
    } else {
      strikeTimerRef.current = 0;
    }
    // Torso target world position (chest bone, fallback to model centre + height).
    if (torsoBoneRef.current) torsoBoneRef.current.getWorldPosition(_torso.current);
    else _torso.current.copy(_center.current).setComponent(2, _center.current.z - aim.forward);
    if (fire) spawnStrike(_center.current, _torso.current);

    // Advance bolts; test block (shield sphere) then connect (torso sphere).
    const blockR = shieldBlockSphere(_shieldPos.current);
    for (let i = 0; i < STRIKE_POOL; i++) {
      const s = strikesRef.current[i];
      const mesh = strikeRefs.current[i];
      if (!s) {
        if (mesh) mesh.visible = false;
        continue;
      }
      s.t += delta;
      _prevStrike.current.copy(s.pos);
      s.pos.addScaledVector(s.dir, STRIKE_SPEED * delta);
      let consumed = false;
      if (blockR !== null &&
          segmentHitsSphere(_prevStrike.current, s.pos, _shieldPos.current, blockR)) {
        useCharacterStore.getState().recordBlock();
        spawnSpark(_shieldPos.current, "#9fd0ff");
        consumed = true;
      } else if (segmentHitsSphere(_prevStrike.current, s.pos, _torso.current, TORSO_RADIUS)) {
        useCharacterStore.getState().recordTaken();
        spawnSpark(_torso.current, "#ff4d4d");
        consumed = true;
      }
      if (consumed || s.t > STRIKE_LIFE) {
        strikesRef.current[i] = null;
        if (mesh) mesh.visible = false;
        continue;
      }
      if (mesh) {
        mesh.visible = true;
        mesh.position.copy(s.pos);
      }
    }

    // Advance sparks (expand + fade).
    for (let i = 0; i < SPARK_POOL; i++) {
      const sp = sparksRef.current[i];
      const mesh = sparkRefs.current[i];
      if (!sp) {
        if (mesh) mesh.visible = false;
        continue;
      }
      sp.t += delta;
      if (sp.t > SPARK_LIFE) {
        sparksRef.current[i] = null;
        if (mesh) mesh.visible = false;
        continue;
      }
      if (mesh) {
        const k = sp.t / SPARK_LIFE;
        mesh.visible = true;
        mesh.position.copy(sp.pos);
        mesh.scale.setScalar(0.04 + k * 0.34);
        const mat = mesh.material as THREE.MeshBasicMaterial;
        mat.color.copy(sp.color);
        mat.opacity = 1 - k;
      }
    }
  });

  return (
    <group ref={groupRef} visible={false}>
      {/* Training dummy: a translucent hit core on a post + crossbar arms. */}
      <mesh ref={dummyCoreRef}>
        <sphereGeometry args={[1, 20, 20]} />
        <meshStandardMaterial
          color="#caa472"
          emissive="#ffae5a"
          emissiveIntensity={0.2}
          transparent
          opacity={0.55}
          roughness={0.8}
        />
      </mesh>
      {/* Impact spark pool */}
      {Array.from({ length: SPARK_POOL }).map((_, i) => (
        <mesh
          key={`spark-${i}`}
          ref={(m) => (sparkRefs.current[i] = m)}
          visible={false}
        >
          <sphereGeometry args={[1, 8, 8]} />
          <meshBasicMaterial color="#7df9ff" transparent opacity={1} depthWrite={false} />
        </mesh>
      ))}
      {/* Incoming strike (bolt) pool */}
      {Array.from({ length: STRIKE_POOL }).map((_, i) => (
        <mesh
          key={`strike-${i}`}
          ref={(m) => (strikeRefs.current[i] = m)}
          visible={false}
        >
          <sphereGeometry args={[0.06, 10, 10]} />
          <meshStandardMaterial
            color="#3a1d1d"
            emissive="#ff5a3c"
            emissiveIntensity={1.4}
          />
        </mesh>
      ))}
    </group>
  );
}

// ── Bow rig ───────────────────────────────────────────────────────────────────
// Adds notch markers at the bow's two limb tips and a dynamic bowstring that
// pulls toward the draw hand while a longbow draw/attack clip plays, snapping
// back at release. All world-space math is recomputed each frame so it tracks
// the animated bow + hand at any race/scale. Hidden whenever the bow mesh isn't
// visible. No nocked or flying arrow is drawn here — arrow VFX (e.g. a future
// "rain of arrows" spell) are handled separately.
const RELEASE_FRAC = 0.5; // clip progress at which the string snaps back

// Rotate a bone by `angle` about a WORLD-space axis, written back as a local
// quaternion (preserving the animated parent pose). Scratch quaternions are
// passed in so the per-frame draw-hand IK allocates nothing. Mirrors the /world
// foot-IK applier (footIk.ts) — the hinge sign is self-corrected at the call
// site since the elbow axis is unverifiable in the GPU-less sandbox.
function rotateBoneWorldAxis(
  bone: THREE.Object3D,
  worldAxis: THREE.Vector3,
  angle: number,
  q: THREE.Quaternion,
  bw: THREE.Quaternion,
  pw: THREE.Quaternion,
): void {
  if (Math.abs(angle) < 1e-6) return;
  q.setFromAxisAngle(worldAxis, angle);
  bone.getWorldQuaternion(bw);
  bw.premultiply(q); // newWorld = q * oldWorld
  if (bone.parent) {
    bone.parent.getWorldQuaternion(pw);
    pw.invert();
    bone.quaternion.copy(pw).multiply(bw);
  } else {
    bone.quaternion.copy(bw);
  }
  bone.updateWorldMatrix(false, true);
}

function BowRig({
  modelObj,
  currentActionRef,
  bowUpdateRef,
}: {
  modelObj: THREE.Group;
  currentActionRef: MutableRefObject<THREE.AnimationAction | null>;
  bowUpdateRef: MutableRefObject<((delta: number) => void) | null>;
}) {
  const bowRef = useRef<THREE.Mesh | null>(null);
  const drawBoneRef = useRef<THREE.Object3D | null>(null);
  const drawUpperRef = useRef<THREE.Object3D | null>(null);
  const drawForeRef = useRef<THREE.Object3D | null>(null);
  const nockMarkerRef = useRef<THREE.Mesh | null>(null);
  const topLocalRef = useRef(new THREE.Vector3());
  const botLocalRef = useRef(new THREE.Vector3());
  const [bowHeight, setBowHeight] = useState(0);

  // The bowstring is built imperatively (the JSX `line` intrinsic clashes with
  // SVGLineElement types) and rendered via <primitive>.
  const stringObj = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(9), 3));
    const line = new THREE.Line(
      g,
      new THREE.LineBasicMaterial({ color: 0xefe8d2, transparent: true, opacity: 0.9 }),
    );
    line.visible = false;
    line.frustumCulled = false;
    return line;
  }, []);
  const notchTopRef = useRef<THREE.Mesh | null>(null);
  const notchBotRef = useRef<THREE.Mesh | null>(null);

  // scratch
  const _top = useRef(new THREE.Vector3());
  const _bot = useRef(new THREE.Vector3());
  const _mid = useRef(new THREE.Vector3());
  const _hand = useRef(new THREE.Vector3());
  const _strMid = useRef(new THREE.Vector3());
  // Draw-hand IK scratch (no per-frame allocs).
  const _shoulder = useRef(new THREE.Vector3());
  const _elbow = useRef(new THREE.Vector3());
  const _nock = useRef(new THREE.Vector3());
  const _ikTarget = useRef(new THREE.Vector3());
  const _ikAxis = useRef(new THREE.Vector3());
  const _ikV1 = useRef(new THREE.Vector3());
  const _ikV2 = useRef(new THREE.Vector3());
  const _ikQ = useRef(new THREE.Quaternion());
  const _ikBW = useRef(new THREE.Quaternion());
  const _ikPW = useRef(new THREE.Quaternion());

  // Locate the bow mesh + derive its limb-tip nock points (in mesh-local space).
  useEffect(() => {
    let bow: THREE.Mesh | null = null;
    modelObj.traverse((n) => {
      if (!bow && n instanceof THREE.Mesh && /_weapon_bow/i.test(n.name)) bow = n;
    });
    bowRef.current = bow;
    if (!bow) { setBowHeight(0); return; }
    const mesh = bow as THREE.Mesh;

    const geo = mesh.geometry;
    geo.computeBoundingBox();
    const bb = geo.boundingBox!;
    const size = new THREE.Vector3();
    bb.getSize(size);
    // The longest local axis is the bow's limb (top↔bottom) axis.
    const axis: "x" | "y" | "z" =
      size.x >= size.y && size.x >= size.z ? "x" : size.y >= size.z ? "y" : "z";
    // Use the ACTUAL extreme tip vertices (not the bbox-center ± half-axis): a
    // bow curves forward, so its real nock tips are offset from the bbox axis.
    // Scanning for the vertices furthest along the limb axis makes the string
    // attach to the visible tips at all times.
    const posAttr = geo.attributes.position as THREE.BufferAttribute;
    const tmp = new THREE.Vector3();
    let maxA = -Infinity;
    let minA = Infinity;
    for (let i = 0; i < posAttr.count; i++) {
      tmp.fromBufferAttribute(posAttr, i);
      const a = tmp[axis];
      if (a > maxA) { maxA = a; topLocalRef.current.copy(tmp); }
      if (a < minA) { minA = a; botLocalRef.current.copy(tmp); }
    }

    mesh.updateWorldMatrix(true, false);
    const tw = topLocalRef.current.clone().applyMatrix4(mesh.matrixWorld);
    const bw = botLocalRef.current.clone().applyMatrix4(mesh.matrixWorld);
    setBowHeight(tw.distanceTo(bw));

    // Draw hand = the hand NOT holding the bow (walk up to find the holder bone).
    let holder: "L" | "R" | null = null;
    let p: THREE.Object3D | null = mesh.parent;
    while (p) {
      const m = /Bip001_(L|R)_(Hand|Finger)/.exec(p.name);
      if (m) { holder = m[1] as "L" | "R"; break; }
      p = p.parent;
    }
    const drawSide = holder === "R" ? "L" : "R";
    drawBoneRef.current = modelObj.getObjectByName(`Bip001_${drawSide}_Hand`) ?? null;
    drawUpperRef.current = modelObj.getObjectByName(`Bip001_${drawSide}_UpperArm`) ?? null;
    drawForeRef.current = modelObj.getObjectByName(`Bip001_${drawSide}_Forearm`) ?? null;
  }, [modelObj]);

  // Registered with the parent (not its own useFrame) so it always runs AFTER
  // the mixer + pose offsets — guaranteeing it reads fully-posed bones.
  useEffect(() => {
    const update = () => {
    const bow = bowRef.current;
    const draw = drawBoneRef.current;
    const visible = !!bow && bow.visible && bowHeight > 0 && !!draw;

    stringObj.visible = visible;
    if (notchTopRef.current) notchTopRef.current.visible = visible;
    if (notchBotRef.current) notchBotRef.current.visible = visible;

    // How far the bow is drawn (0 = string rests on the bow, 1 = fully pulled
    // to the draw hand). Only a longbow attack/draw clip pulls the string back;
    // it snaps to 0 at release. At rest the string lies straight on the bow.
    const action = currentActionRef.current;
    const anim = useCharacterStore.getState().currentAnim;
    const isBowAttack =
      anim.weapon === "longbow" && /attack|overdraw|draw/i.test(anim.name);
    let drawFrac = 0;
    if (isBowAttack && action) {
      const clip = action.getClip();
      const frac = clip.duration > 0 ? action.time / clip.duration : 0;
      drawFrac = frac < RELEASE_FRAC ? Math.min(frac / RELEASE_FRAC, 1) : 0;
    }

    const bowIk = useCharacterStore.getState().bowIk;
    // Hidden by default; only the IK-applied branch reveals it (at its real nock
    // position) so it never lingers at a stale spot when IK didn't run this frame.
    if (nockMarkerRef.current) nockMarkerRef.current.visible = false;

    if (visible && bow && draw) {
      bow.updateWorldMatrix(true, false);
      _top.current.copy(topLocalRef.current).applyMatrix4(bow.matrixWorld);
      _bot.current.copy(botLocalRef.current).applyMatrix4(bow.matrixWorld);
      _mid.current.addVectors(_top.current, _bot.current).multiplyScalar(0.5);
      draw.getWorldPosition(_hand.current);

      // Notch markers ride the limb tips.
      if (notchTopRef.current) notchTopRef.current.position.copy(_top.current);
      if (notchBotRef.current) notchBotRef.current.position.copy(_bot.current);

      // ── Draw-hand IK ─────────────────────────────────────────────────────
      // Instead of stretching the string to wherever the baked clip leaves the
      // hand, drive the draw hand ONTO the string nock with two-bone arm IK so it
      // actually grips the middle of the string. The nock target is the bow's
      // string midpoint pulled back toward the draw shoulder by drawFrac (then
      // lifted toward a cheek anchor), and the elbow bend is auto-derived from the
      // live arm bone lengths. Runs LAST (this update already runs after the mixer
      // + pose) so it isn't overwritten this frame. Falls back to the old
      // string-follows-hand behaviour when disabled or the arm bones are missing.
      const upper = drawUpperRef.current;
      const fore = drawForeRef.current;
      let ikApplied = false;
      if (bowIk.enabled && drawFrac > 0 && upper && fore) {
        upper.getWorldPosition(_shoulder.current);
        fore.getWorldPosition(_elbow.current);
        const l1 = _shoulder.current.distanceTo(_elbow.current);
        const l2 = _elbow.current.distanceTo(_hand.current);
        // Pull direction: from the bow's string mid back toward the draw shoulder.
        _ikV1.current.copy(_shoulder.current).sub(_mid.current);
        if (l1 > 1e-5 && l2 > 1e-5 && _ikV1.current.lengthSq() > 1e-8) {
          const armLen = l1 + l2;
          _ikV1.current.normalize();
          _nock.current
            .copy(_mid.current)
            .addScaledVector(_ikV1.current, bowIk.drawStrength * armLen * drawFrac);
          _nock.current.y += bowIk.anchorRaise * drawFrac;

          // Ease the IK in by drawFrac × weight: blend from the baked hand pos
          // toward the nock so the draw arm doesn't pop at the start of the clip.
          const weight = Math.min(1, Math.max(0, bowIk.ikWeight)) * drawFrac;
          _ikTarget.current.copy(_hand.current).lerp(_nock.current, weight);

          // Elbow bend: rotate the forearm so the shoulder→hand reach matches the
          // (clamped) shoulder→target distance. Sign is self-corrected since the
          // elbow hinge axis is unverifiable in the GPU-less sandbox.
          const curDist = _shoulder.current.distanceTo(_hand.current);
          const wantDist = clampReach(
            _shoulder.current.distanceTo(_ikTarget.current),
            l1,
            l2,
            0.02,
          );
          const elbowNow = lawOfCosinesAngle(l1, l2, curDist);
          const elbowWant = lawOfCosinesAngle(l1, l2, wantDist);
          _ikAxis.current.copy(_shoulder.current).sub(_elbow.current);
          _ikV2.current.copy(_hand.current).sub(_elbow.current);
          _ikAxis.current.cross(_ikV2.current);
          if (_ikAxis.current.lengthSq() < 1e-8) {
            _ikV2.current.copy(_hand.current).sub(_shoulder.current).normalize();
            _ikAxis.current.set(0, 0, 1).cross(_ikV2.current);
            if (_ikAxis.current.lengthSq() < 1e-8) _ikAxis.current.set(1, 0, 0);
          }
          _ikAxis.current.normalize();
          const bend = elbowWant - elbowNow;
          rotateBoneWorldAxis(fore, _ikAxis.current, bend, _ikQ.current, _ikBW.current, _ikPW.current);
          draw.getWorldPosition(_hand.current);
          const afterDist = _shoulder.current.distanceTo(_hand.current);
          if (Math.abs(afterDist - wantDist) > Math.abs(curDist - wantDist) + 1e-4) {
            rotateBoneWorldAxis(fore, _ikAxis.current, -2 * bend, _ikQ.current, _ikBW.current, _ikPW.current);
            draw.getWorldPosition(_hand.current);
          }

          // Aim the whole arm so the hand lands on the target (cross product gives
          // the correct axis + sign — no ambiguity here).
          _ikV1.current.copy(_hand.current).sub(_shoulder.current);
          _ikV2.current.copy(_ikTarget.current).sub(_shoulder.current);
          if (_ikV1.current.lengthSq() > 1e-8 && _ikV2.current.lengthSq() > 1e-8) {
            const ang = _ikV1.current.angleTo(_ikV2.current);
            if (ang > 1e-4) {
              _ikAxis.current.copy(_ikV1.current).cross(_ikV2.current);
              if (_ikAxis.current.lengthSq() > 1e-8) {
                _ikAxis.current.normalize();
                rotateBoneWorldAxis(upper, _ikAxis.current, ang, _ikQ.current, _ikBW.current, _ikPW.current);
              }
            }
          }

          // The hand now sits at the nock — attach the string to its real pose.
          draw.getWorldPosition(_hand.current);
          _strMid.current.copy(_hand.current);
          if (nockMarkerRef.current && bowIk.showDebug) {
            nockMarkerRef.current.position.copy(_ikTarget.current);
            nockMarkerRef.current.visible = true;
          }
          ikApplied = true;
        }
      }

      if (!ikApplied) {
        // The string nock point: rests on the bow (midpoint of the two limb tips)
        // and is pulled toward the draw hand only as the bow is drawn. At rest
        // (drawFrac 0) it sits on the bow, so the string runs top → bottom along it.
        _strMid.current.copy(_mid.current).lerp(_hand.current, drawFrac);
      }

      // String: topNock → nock point → bottomNock.
      const pos = stringObj.geometry.attributes.position as THREE.BufferAttribute;
      pos.setXYZ(0, _top.current.x, _top.current.y, _top.current.z);
      pos.setXYZ(1, _strMid.current.x, _strMid.current.y, _strMid.current.z);
      pos.setXYZ(2, _bot.current.x, _bot.current.y, _bot.current.z);
      pos.needsUpdate = true;
    }
    };
    bowUpdateRef.current = update;
    return () => {
      if (bowUpdateRef.current === update) bowUpdateRef.current = null;
    };
  });

  // Dispose the imperatively-built bowstring on unmount.
  useEffect(() => {
    return () => {
      stringObj.geometry.dispose();
      (stringObj.material as THREE.Material).dispose();
    };
  }, [stringObj]);

  const notchR = Math.max(bowHeight * 0.025, 0.01);

  return (
    <>
      <primitive object={stringObj} />

      <mesh ref={notchTopRef} visible={false}>
        <sphereGeometry args={[notchR, 8, 8]} />
        <meshStandardMaterial color="#f0c060" emissive="#3a2a00" />
      </mesh>
      <mesh ref={notchBotRef} visible={false}>
        <sphereGeometry args={[notchR, 8, 8]} />
        <meshStandardMaterial color="#f0c060" emissive="#3a2a00" />
      </mesh>
      {/* Draw-hand IK nock target (debug-only). */}
      <mesh ref={nockMarkerRef} visible={false}>
        <sphereGeometry args={[notchR * 1.4, 10, 10]} />
        <meshStandardMaterial color="#40e0ff" emissive="#004a5a" />
      </mesh>
    </>
  );
}

// Floating class emblem above the character — opens that class Grimoire.
function WorgeEmblemButton() {
  const toggleGrimoire = useCharacterStore((s) => s.toggleGrimoire);
  const currentFormId = useCharacterStore((s) => s.currentFormId);
  const classId = useGrudgeStore((s) => s.classId);
  const book = CLASS_BOOK[bookIdFromClass(classId, parseViewerQuery().rawClass)];
  const emblemClass =
    book.title.startsWith("Priest")
      ? "mage"
      : book.title.startsWith("Warrior")
        ? "warrior"
        : book.title.startsWith("Ranger")
          ? "ranger"
          : book.title.startsWith("Mage")
            ? "mage"
            : "worge";
  const emblem = uiAssetUrl(`/assets/class-emblems/${emblemClass}.webp`);
  const accent = currentFormId ? FORM_CATALOG[currentFormId]?.accent ?? "#c98a3a" : "#c98a3a";
  return (
    <Html position={[0, 2.85, 0]} center distanceFactor={6} occlude={false}>
      <button
        onClick={toggleGrimoire}
        title={`Open ${book.title}`}
        style={{
          width: 56,
          height: 56,
          borderRadius: "50%",
          padding: 0,
          cursor: "pointer",
          border: `2px solid ${accent}`,
          background: "rgba(15,23,42,0.85)",
          boxShadow: `0 0 16px ${accent}aa`,
          overflow: "hidden",
        }}
      >
        <img
          src={emblem}
          alt={book.title}
          draggable={false}
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
        />
      </button>
    </Html>
  );
}

export function Scene({ race, textureUrl, sex = "male" }: { race: RaceConfig; textureUrl: string; sex?: "male" | "female" }) {
  const [webglFailed, setWebglFailed] = useState(false);
  const isRagdoll = useCharacterStore((s) => s.isRagdoll);
  const currentFormId = useCharacterStore((s) => s.currentFormId);
  const transformPhase = useCharacterStore((s) => s.transformPhase);
  const morphing = transformPhase === "morphing";

  if (webglFailed) {
    return (
      <div className="flex-1 flex items-center justify-center bg-slate-900 text-slate-400 flex-col gap-3 p-8">
        <div className="flex justify-center text-slate-400"><MonitorX size={48} /></div>
        <div className="text-lg font-semibold text-slate-300">WebGL not available</div>
        <p className="text-sm text-center max-w-sm">
          Your browser's WebGL context could not be created. Try opening in a new tab.
        </p>
      </div>
    );
  }

  return (
    <Canvas
      shadows="soft"
      camera={{ position: [0, 1.5, 4], fov: 50 }}
      style={{ background: "transparent" }}
      gl={{ antialias: true, alpha: true, toneMapping: THREE.ACESFilmicToneMapping, failIfMajorPerformanceCaveat: false }}
      onCreated={({ gl }) => {
        if (!gl) setWebglFailed(true);
      }}
    >
      <Suspense fallback={null}>
        <ambientLight intensity={0.5} />
        <directionalLight
          castShadow
          position={[5, 8, 5]}
          intensity={1.5}
          shadow-mapSize={[2048, 2048]}
        />
        <directionalLight position={[-5, 3, -5]} intensity={0.5} color="#a0b4ff" />
        <pointLight position={[0, 3, 0]} intensity={0.3} color="#ff9060" />

        {/* The rigged body (humanoid or animal). While a transform morph is
            running, both are hidden and the point cloud stands in for them. */}
        <group visible={!morphing}>
          {currentFormId && !FORM_CATALOG[currentFormId]?.humanoid ? (
            <AnimalForm formId={currentFormId} />
          ) : (
            <Physics paused={!isRagdoll} gravity={[0, -9.81, 0]}>
              <CharacterInner race={race} textureUrl={textureUrl} sex={sex} />
            </Physics>
          )}
        </group>

        <TransformMorph />

        <WorgeEmblemButton />

        <Grid
          args={[20, 20]}
          position={[0, -0.01, 0]}
          cellSize={0.5}
          cellThickness={0.5}
          cellColor="#3a3a5c"
          sectionSize={2}
          sectionThickness={1}
          sectionColor="#6060aa"
          fadeDistance={15}
          fadeStrength={1}
        />

        <OrbitControls
          makeDefault
          target={[0, 1, 0]}
          minDistance={1}
          maxDistance={10}
          enablePan={true}
        />
        <Environment preset="city" />
      </Suspense>
    </Canvas>
  );
}
