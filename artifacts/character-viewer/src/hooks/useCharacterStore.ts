import { create } from "zustand";
import type { AnimationClip } from "../types/animations";
import { LOCOMOTION_ANIMS, WEAPON_PACKS } from "../types/animations";
import { RACES, type RaceConfig } from "../types/races";
import { WEAPON_REGISTRY, animPackForWeapon } from "../types/weapons";
import type { WeaponDamageRole, WeaponType } from "../types/weapons";
import {
  HARVEST_CYCLE_ORDER,
  BARE_HAND_TOOL,
  gatherClipForTool,
} from "../types/harvestTools";
import type { ToolAssetFormat } from "../utils/toolMesh";
import type { GearPreset } from "../types/meshCatalog";
import type { BoneNode } from "../types/boneTree";
import { DEFAULT_BONE_MAP } from "../types/boneMap";
import type { FormId } from "../types/forms";
import { FORM_IDS, DEFAULT_FORM_SLOTS, FORM_CATALOG } from "../types/forms";
import { CLASS_BOOK, type ClassBookId } from "../types/classBooks";
import { ANIM_BY_KEY } from "@workspace/game-content";
import { bakedClipUrl } from "@workspace/character-kit";
import type { ToonSettings } from "../utils/formToon";
import { DEFAULT_TOON, clampToon } from "../utils/formToon";

interface ClipMeta {
  duration: number;
}

export type FaceExpression = "neutral" | "talk" | "hurt" | "excited";

// ── Mesh edit gizmo ───────────────────────────────────────────────────────────
// Non-destructive per-mesh transform overrides applied to the mesh's Object3D
// node (never to geometry / skin weights), so every edit is reversible and the
// source FBX is untouched. Saved per-race to localStorage.
export type GizmoMode = "translate" | "rotate" | "scale";

// Per-mesh material "look" override applied in edit mode. Each kind maps to a
// specular/shininess profile on the mesh's MeshPhongMaterial (texture map and
// colour are untouched). null/absent = the mesh's loaded default profile.
export type MaterialKind =
  | "metal" | "leather" | "cloth" | "wood" | "hair" | "skin";

export const MATERIAL_KINDS: MaterialKind[] = [
  "metal", "leather", "cloth", "wood", "hair", "skin",
];

export interface MeshTransform {
  position: [number, number, number];
  rotation: [number, number, number]; // euler XYZ, radians
  scale: [number, number, number];
}

const MESH_XFORM_PREFIX = "cv:meshTransforms:";

function readMeshTransforms(raceId: string): Record<string, MeshTransform> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(MESH_XFORM_PREFIX + raceId);
    return raw ? (JSON.parse(raw) as Record<string, MeshTransform>) : {};
  } catch {
    return {};
  }
}

function writeMeshTransforms(raceId: string, t: Record<string, MeshTransform>): void {
  if (typeof window === "undefined") return;
  try {
    if (Object.keys(t).length === 0) window.localStorage.removeItem(MESH_XFORM_PREFIX + raceId);
    else window.localStorage.setItem(MESH_XFORM_PREFIX + raceId, JSON.stringify(t));
  } catch {
    /* storage unavailable — keep in-memory edits only */
  }
}

// ── Weapon attachment offsets ─────────────────────────────────────────────────
// Live, user-tunable position/rotation overrides for how an equipped weapon sits
// in the hand (primary + 2H secondary grip) and when stowed on the quiver socket.
// Keyed by weapon id; persisted globally to localStorage. An empty/absent field
// falls back to the static default baked into WEAPON_REGISTRY (weapons.ts).
export interface WeaponOffset {
  pos?: [number, number, number];     // primary (right) hand position
  rot?: [number, number, number];     // primary (right) hand rotation (deg)
  lhPos?: [number, number, number];   // 2H secondary (left) hand position
  lhRot?: [number, number, number];   // 2H secondary (left) hand rotation (deg)
  stowPos?: [number, number, number]; // stowed (quiver/back) position
  stowRot?: [number, number, number]; // stowed (quiver/back) rotation (deg)
  // ── Combat aim overrides (fall back to weapons.ts `combat` / auto-detect) ──
  role?: WeaponDamageRole;             // damage-role override
  tip?: [number, number, number];     // damage point override (weapon-local)
  edge?: [number, number, number];    // aim axis override (weapon-local)
}

const WEAPON_OFFSET_KEY = "cv:weaponOffsets";
const WEAPON_TYPE_OFFSET_KEY = "cv:weaponTypeOffsets";

function readWeaponOffsets(): Record<string, WeaponOffset> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(WEAPON_OFFSET_KEY);
    return raw ? (JSON.parse(raw) as Record<string, WeaponOffset>) : {};
  } catch {
    return {};
  }
}

// Per-TYPE grip overrides — the "pattern" the user tunes once so every weapon of a
// type inherits it (sits between the per-weapon override and the weapons.ts default).
function readWeaponTypeOffsets(): Partial<Record<WeaponType, WeaponOffset>> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(WEAPON_TYPE_OFFSET_KEY);
    return raw ? (JSON.parse(raw) as Partial<Record<WeaponType, WeaponOffset>>) : {};
  } catch {
    return {};
  }
}

function writeWeaponTypeOffsets(o: Partial<Record<WeaponType, WeaponOffset>>): void {
  if (typeof window === "undefined") return;
  try {
    if (Object.keys(o).length === 0) window.localStorage.removeItem(WEAPON_TYPE_OFFSET_KEY);
    else window.localStorage.setItem(WEAPON_TYPE_OFFSET_KEY, JSON.stringify(o));
  } catch {
    /* ignore quota / serialization errors */
  }
}

function writeWeaponOffsets(o: Record<string, WeaponOffset>): void {
  if (typeof window === "undefined") return;
  try {
    if (Object.keys(o).length === 0) window.localStorage.removeItem(WEAPON_OFFSET_KEY);
    else window.localStorage.setItem(WEAPON_OFFSET_KEY, JSON.stringify(o));
  } catch {
    /* storage unavailable — keep in-memory edits only */
  }
}

// ── Weapon aim config ─────────────────────────────────────────────────────────
// The invisible target the equipped weapon's damage edge (and any projectile it
// fires) aims at during an attack. The target sits in the MODEL's local space
// (forward = +Z, height = +Y, side = +X), so it tracks the character at any
// scale. Because WebGL can't be eyeballed by the agent, every value is live +
// persisted and the debug gizmos visualise the tip / edge / target.
export interface WeaponAimConfig {
  forward: number;       // model-local +Z distance to the aim target
  height: number;        // model-local Y of the aim target
  side: number;          // model-local X of the aim target
  weight: number;        // 0..1 max aim blend during attacks
  attackOnly: boolean;   // only aim during attack clips (shields always present)
  showDebug: boolean;    // render tip / edge / target gizmos
}

export const DEFAULT_WEAPON_AIM: WeaponAimConfig = {
  forward: 0.7,
  height: 1.2,
  side: 0,
  weight: 1,
  attackOnly: true,
  showDebug: false,
};

const WEAPON_AIM_KEY = "cv:weaponAim";

// ── Combat / hit testing ──────────────────────────────────────────────────────
// A frontend-only "training dummy" + hit/block layer that turns the weapon-aim
// seam into actual interaction: the weapon's auto-detected damage tip sweeping
// through the dummy's hit volume fires a HIT, and a raised shield interposed on
// an incoming strike's path BLOCKS it. Every value is opt-in (disabled by
// default) so the asset/animation lab is unchanged until you switch it on.
export interface CombatConfig {
  enabled: boolean;       // show the dummy + run hit / block detection
  hitRadius: number;      // dummy hit-volume radius (world units)
  autoStrike: boolean;    // dummy periodically strikes back (tests shield blocks)
  strikeInterval: number; // seconds between auto incoming strikes
  showImpacts: boolean;   // spark VFX on hits / blocks
}

export const DEFAULT_COMBAT: CombatConfig = {
  enabled: false,
  hitRadius: 0.32,
  autoStrike: true,
  strikeInterval: 2.4,
  showImpacts: true,
};

/** Studio Spar mode — AI opponent from any era using the shared blend/AI bank. */
export interface SparConfig {
  enabled: boolean;
  /** Era roster id, e.g. `nexus:mage` / `warlords:orc`. */
  opponentId: string;
  /** Spar AI profile id. */
  profileId: string;
  difficulty: "easy" | "medium" | "hard" | "elite";
  /** Watch-only (AI vs idle) vs interactive (player can strike). */
  mode: "watch" | "fight";
  /** Simulated opponent HP 0..1. */
  opponentHp: number;
}

export const DEFAULT_SPAR: SparConfig = {
  enabled: false,
  opponentId: "nexus:striker",
  profileId: "sparring",
  difficulty: "medium",
  mode: "watch",
  opponentHp: 1,
};

const SPAR_KEY = "cv:spar";

function readSpar(): SparConfig {
  if (typeof window === "undefined") return { ...DEFAULT_SPAR };
  try {
    const raw = window.localStorage.getItem(SPAR_KEY);
    return raw
      ? { ...DEFAULT_SPAR, ...(JSON.parse(raw) as Partial<SparConfig>) }
      : { ...DEFAULT_SPAR };
  } catch {
    return { ...DEFAULT_SPAR };
  }
}

function writeSpar(c: SparConfig): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SPAR_KEY, JSON.stringify(c));
  } catch {
    /* ignore */
  }
}

/** Studio blend-graph dials (1D/2D preview + crossfade + additive weights). */
export interface BlendStudioConfig {
  crossfadeOverride: number | null;
  gaitPreview: number;
  directionPreview: number;
  upperBodyBlend: number;
  breatheWeight: number;
  flinchWeight: number;
  aimWeight: number;
  forceState: string | null;
  /** Live readout from BlendLayer (not persisted). */
  liveState: string;
  liveRole: string;
}

export const DEFAULT_BLEND_STUDIO: BlendStudioConfig = {
  crossfadeOverride: null,
  gaitPreview: 0,
  directionPreview: 0,
  upperBodyBlend: 0.72,
  breatheWeight: 0.15,
  flinchWeight: 0,
  aimWeight: 0,
  forceState: null,
  liveState: "idle",
  liveRole: "idle",
};

const COMBAT_KEY = "cv:combat";

function readCombat(): CombatConfig {
  if (typeof window === "undefined") return { ...DEFAULT_COMBAT };
  try {
    const raw = window.localStorage.getItem(COMBAT_KEY);
    return raw
      ? { ...DEFAULT_COMBAT, ...(JSON.parse(raw) as Partial<CombatConfig>) }
      : { ...DEFAULT_COMBAT };
  } catch {
    return { ...DEFAULT_COMBAT };
  }
}

function writeCombat(c: CombatConfig): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(COMBAT_KEY, JSON.stringify(c));
  } catch {
    /* storage unavailable — keep in-memory edits only */
  }
}

// Live combat tally (in-memory only — a scratch readout, not persisted).
export interface CombatStats {
  hits: number;   // weapon tips that landed on the dummy
  blocks: number; // incoming strikes the shield intercepted
  taken: number;  // incoming strikes that connected (no/late block)
}

function readWeaponAim(): WeaponAimConfig {
  if (typeof window === "undefined") return { ...DEFAULT_WEAPON_AIM };
  try {
    const raw = window.localStorage.getItem(WEAPON_AIM_KEY);
    return raw
      ? { ...DEFAULT_WEAPON_AIM, ...(JSON.parse(raw) as Partial<WeaponAimConfig>) }
      : { ...DEFAULT_WEAPON_AIM };
  } catch {
    return { ...DEFAULT_WEAPON_AIM };
  }
}

function writeWeaponAim(c: WeaponAimConfig): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(WEAPON_AIM_KEY, JSON.stringify(c));
  } catch {
    /* storage unavailable — keep in-memory edits only */
  }
}

// ── Bow draw IK ───────────────────────────────────────────────────────────────
// Two-bone IK that pulls the DRAW hand (the one not holding the bow) onto the
// bowstring nock while a bow draw/attack clip plays, so the hand actually grips
// the middle of the string instead of the string stretching to wherever the
// baked clip happens to leave the hand. The nock is the bow's string midpoint
// pulled back toward the draw shoulder by the clip's draw fraction; the elbow
// bend is auto-derived from the live arm bone lengths (never hardcoded — WebGL
// is unverifiable by the agent), and every dial is live + persisted with a debug
// gizmo at the nock target.
export interface BowIkConfig {
  enabled: boolean;     // master enable for the draw-hand IK
  drawStrength: number; // how far back the nock pulls, as a fraction of arm length
  anchorRaise: number;  // extra world-Y lift of the nock at full draw (cheek anchor)
  ikWeight: number;     // 0..1 max blend of the IK pose over the baked clip
  showDebug: boolean;   // render a marker at the nock target
}

export const DEFAULT_BOW_IK: BowIkConfig = {
  enabled: true,
  drawStrength: 0.9,
  anchorRaise: 0.12,
  ikWeight: 1,
  showDebug: false,
};

const BOW_IK_KEY = "cv:bowIk";

function readBowIk(): BowIkConfig {
  if (typeof window === "undefined") return { ...DEFAULT_BOW_IK };
  try {
    const raw = window.localStorage.getItem(BOW_IK_KEY);
    return raw
      ? { ...DEFAULT_BOW_IK, ...(JSON.parse(raw) as Partial<BowIkConfig>) }
      : { ...DEFAULT_BOW_IK };
  } catch {
    return { ...DEFAULT_BOW_IK };
  }
}

function writeBowIk(c: BowIkConfig): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(BOW_IK_KEY, JSON.stringify(c));
  } catch {
    /* storage unavailable — keep in-memory edits only */
  }
}

/** What happens when a one-shot (non-looping) clip reaches its end. */
export type EndBehavior = "hold" | "loop" | "idle";

// ── Body / posture tuning ─────────────────────────────────────────────────────
// User-dialable stature + proportion controls layered on top of the loaded rig.
// Every value is NEUTRAL by default (no visual change vs. the raw asset), so
// turning a dial is always opt-in and zero-risk. Posture leans are signed
// fractions of torso height (forward +, back −); size dials are radial thickness
// multipliers (1 = unchanged); hand roll is degrees of outward wrist rotation.
export interface BodyTuning {
  leanSpine: number;
  leanNeck: number;
  leanShoulder: number;
  leanHips: number;
  handRollDeg: number;
  handSize: number;
  bicepSize: number;
  thighSize: number;
  chestSize: number;
}

export const DEFAULT_BODY_TUNING: BodyTuning = {
  leanSpine: 0,
  leanNeck: 0,
  leanShoulder: 0,
  leanHips: 0,
  handRollDeg: 0,
  handSize: 1,
  bicepSize: 1,
  thighSize: 1,
  chestSize: 1,
};

// ── Hover / Levitation ────────────────────────────────────────────────────────
// Visual-only anti-gravity offset applied to the character GROUP (never the clip,
// which stays rotation-only). Lifts the character off y=0 and optionally adds a
// gentle float bob + slow spin so a held mid-air pose reads as levitation. Purely
// presentational: it does not touch physics and is dropped while the ragdoll runs.
export interface HoverConfig {
  enabled: boolean;
  height: number; // world units above the grounded (feet-on-floor) pose
  bob: number;    // vertical float amplitude (world units; 0 = no bob)
  spin: boolean;  // slow yaw spin + gentle tilt while hovering
}

export const DEFAULT_HOVER: HoverConfig = {
  enabled: false,
  height: 1.4,
  bob: 0.08,
  spin: false,
};

const HOVER_KEY = "cv:hover";

function readHover(): HoverConfig {
  if (typeof window === "undefined") return { ...DEFAULT_HOVER };
  try {
    const raw = window.localStorage.getItem(HOVER_KEY);
    return raw
      ? { ...DEFAULT_HOVER, ...(JSON.parse(raw) as Partial<HoverConfig>) }
      : { ...DEFAULT_HOVER };
  } catch {
    return { ...DEFAULT_HOVER };
  }
}

function writeHover(c: HoverConfig): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(HOVER_KEY, JSON.stringify(c));
  } catch {
    /* storage unavailable — keep in-memory edits only */
  }
}

// ── Worge animal-form shapeshifting ───────────────────────────────────────────
// Persisted slot assignment (Shift+1/2/3 -> form) and the set of unlocked forms
// the grimoire can drag into slots. Forms are additive to the humanoid lab.
const FORM_SLOTS_KEY = "cv:formSlots";
const UNLOCKED_FORMS_KEY = "cv:unlockedForms";

function readFormSlots(): Record<1 | 2 | 3, FormId> {
  if (typeof window === "undefined") return { ...DEFAULT_FORM_SLOTS };
  try {
    const raw = window.localStorage.getItem(FORM_SLOTS_KEY);
    if (!raw) return { ...DEFAULT_FORM_SLOTS };
    const parsed = JSON.parse(raw) as Partial<Record<1 | 2 | 3, FormId>>;
    return { ...DEFAULT_FORM_SLOTS, ...parsed };
  } catch {
    return { ...DEFAULT_FORM_SLOTS };
  }
}

function writeFormSlots(s: Record<1 | 2 | 3, FormId>): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(FORM_SLOTS_KEY, JSON.stringify(s));
  } catch {
    /* storage unavailable — keep in-memory edits only */
  }
}

function readUnlockedForms(): FormId[] {
  if (typeof window === "undefined") return [...FORM_IDS];
  try {
    const raw = window.localStorage.getItem(UNLOCKED_FORMS_KEY);
    if (!raw) return [...FORM_IDS];
    const arr = JSON.parse(raw) as FormId[];
    const valid = arr.filter((f) => (FORM_IDS as string[]).includes(f));
    if (!valid.length) return [...FORM_IDS];
    // Union with the current catalog so newly shipped forms always surface for
    // users who persisted an older, smaller unlock set.
    return [...new Set<FormId>([...valid, ...FORM_IDS])];
  } catch {
    return [...FORM_IDS];
  }
}

// ── Worge form cartoon shading + per-form fit overrides (lab-tunable) ─────────
// The animal forms ship realistic PBR materials; applyToonMaterials cel-shades
// them while keeping each model's baked texture. These dials are persisted so the
// user can tune the cartoon look + each animal's size/ground-fit live (the 3D
// result is unverifiable headless, so every knob is exposed in the grimoire).
const FORM_TOON_KEY = "cv:formToon";
const FORM_FIT_KEY = "cv:formFit";

/** Per-form fit override layered on top of the standard fitFormRoot transform. */
export interface FormFit {
  scale: number; // multiplies the auto-fit scale (1 = unchanged)
  offsetY: number; // raises/lowers the model in fitted units (0 = on ground)
}
export const DEFAULT_FORM_FIT: FormFit = { scale: 1, offsetY: 0 };

function readFormToon(): ToonSettings {
  if (typeof window === "undefined") return { ...DEFAULT_TOON };
  try {
    const raw = window.localStorage.getItem(FORM_TOON_KEY);
    if (!raw) return { ...DEFAULT_TOON };
    return clampToon({ ...DEFAULT_TOON, ...(JSON.parse(raw) as Partial<ToonSettings>) });
  } catch {
    return { ...DEFAULT_TOON };
  }
}

function writeFormToon(s: ToonSettings): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(FORM_TOON_KEY, JSON.stringify(s));
  } catch {
    /* storage unavailable — keep in-memory edits only */
  }
}

function readFormFit(): Partial<Record<FormId, FormFit>> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(FORM_FIT_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Partial<Record<FormId, Partial<FormFit>>>;
    const out: Partial<Record<FormId, FormFit>> = {};
    for (const [id, fit] of Object.entries(parsed)) {
      if ((FORM_IDS as string[]).includes(id) && fit) {
        out[id as FormId] = { ...DEFAULT_FORM_FIT, ...fit };
      }
    }
    return out;
  } catch {
    return {};
  }
}

function writeFormFit(t: Partial<Record<FormId, FormFit>>): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(FORM_FIT_KEY, JSON.stringify(t));
  } catch {
    /* storage unavailable — keep in-memory edits only */
  }
}

export type StanceMode = "combat" | "harvest" | "build";

/**
 * A user-supplied 3D mesh override for a harvest tool. `url` is a session
 * object-URL (created from the uploaded file); it is NOT persisted across reloads
 * — the durable artifact is the GLB the user downloads via "Convert". `converted`
 * flags that the user has exported a standards GLB for this tool.
 */
export type HarvestToolAsset = {
  name: string;
  url: string;
  format: ToolAssetFormat;
  converted: boolean;
};

interface CharacterStore {
  selectedRace: RaceConfig;
  setSelectedRace: (race: RaceConfig) => void;

  selectedTextureUrl: string;
  setSelectedTextureUrl: (url: string) => void;

  currentAnim: AnimationClip;
  setCurrentAnim: (anim: AnimationClip) => void;

  endBehavior: EndBehavior;
  setEndBehavior: (b: EndBehavior) => void;

  activeWeapon: string;
  setActiveWeapon: (weapon: string) => void;

  gearPresetId: string | null;
  applyGearPreset: (preset: GearPreset, allMeshNames: string[]) => void;

  // One-shot gear preset handoff from the GRUDGE selector: the preset id the
  // viewer applies once the model's meshes are known (instead of the default
  // "unarmed"), then clears so manual edits aren't clobbered. null = none.
  pendingPresetId: string | null;
  setPendingPreset: (id: string | null) => void;

  /** One-shot canonical hero mesh handoff from the roster (per-prefab loadout). */
  pendingPrefabVisual: {
    visibleMeshes: string[];
    animPack: string;
    skinTint: string;
  } | null;
  setPendingPrefabVisual: (
    visual: { visibleMeshes: string[]; animPack: string; skinTint: string } | null,
  ) => void;

  hiddenMeshes: Set<string>;
  toggleMesh: (meshName: string) => void;
  setMeshVisible: (meshName: string, visible: boolean) => void;
  soloMesh: (meshId: string, groupIds: string[]) => void;
  setVisibleMeshes: (visible: string[]) => void;

  speed: number;
  setSpeed: (s: number) => void;

  showSkeleton: boolean;
  toggleSkeleton: () => void;

  showWireframe: boolean;
  toggleWireframe: () => void;

  meshNames: string[];
  setMeshNames: (names: string[]) => void;

  isLoading: boolean;
  setIsLoading: (v: boolean) => void;

  loadError: string | null;
  setLoadError: (e: string | null) => void;

  pendingExport: string | null;
  isExporting: boolean;
  triggerExport: (fmt: string) => void;
  clearExport: () => void;

  selectedSkinTint: string | null;
  setSkinTint: (hex: string | null) => void;

  activeStandaloneWeapon: string | null;
  setStandaloneWeapon: (weaponId: string | null) => void;

  // ── Harvest tool (active only in the Harvest stance) ──────────────────────
  // Mirrors the standalone-weapon pattern: the active gathering tool id (from
  // @workspace/game-content), with a cycle helper for the "next tool" action.
  // Equipping/selecting a tool picks its (placeholder) gather clip via the seam
  // in harvestTools.ts. null = bare hands.
  activeHarvestTool: string | null;
  setHarvestTool: (toolId: string | null) => void;
  cycleHarvestTool: () => void;
  /** Digit 1–8 harvest action currently selected on the play HUD. */
  harvestActionIndex: number;
  setHarvestActionIndex: (i: number) => void;
  /** Loop gather swing while Auto is on (HUD strip). */
  harvestAuto: boolean;
  setHarvestAuto: (on: boolean) => void;
  toggleHarvestAuto: () => void;

  // ── Harvest-tool mesh overrides (uploaded in the Harvest tab) ─────────────
  // Per-tool user-supplied mesh that replaces the (often missing) pack asset.
  // Session-scoped object URLs; the Scene attaches them in the Harvest stance.
  harvestToolAssets: Record<string, HarvestToolAsset>;
  setHarvestToolAsset: (toolId: string, asset: HarvestToolAsset | null) => void;
  markHarvestToolConverted: (toolId: string) => void;

  stanceMode: StanceMode;
  setStanceMode: (m: StanceMode) => void;

  // Explicit "put weapon away": stows the equipped weapon on the quiver/back
  // socket regardless of stance (harvest/build also force-stow).
  sheathed: boolean;
  setSheathed: (v: boolean) => void;
  toggleSheathed: () => void;

  weaponOffsets: Record<string, WeaponOffset>;
  setWeaponOffset: (weaponId: string, patch: Partial<WeaponOffset>) => void;
  resetWeaponOffset: (weaponId: string) => void;

  // Per-TYPE grip pattern overrides (one set per weapon type → every weapon of
  // that type inherits it). Resolution: per-weapon override ?? per-type override
  // ?? weapons.ts gripForWeapon() default.
  weaponTypeOffsets: Partial<Record<WeaponType, WeaponOffset>>;
  setWeaponTypeOffset: (type: WeaponType, patch: Partial<WeaponOffset>) => void;
  resetWeaponTypeOffset: (type: WeaponType) => void;

  weaponAim: WeaponAimConfig;
  setWeaponAim: (patch: Partial<WeaponAimConfig>) => void;
  resetWeaponAim: () => void;

  // Bow draw IK (pull the draw hand onto the string nock during a bow draw/attack).
  bowIk: BowIkConfig;
  setBowIk: (patch: Partial<BowIkConfig>) => void;
  resetBowIk: () => void;

  // Combat / hit testing (training dummy + shield blocking).
  combat: CombatConfig;
  setCombat: (patch: Partial<CombatConfig>) => void;
  resetCombat: () => void;

  spar: SparConfig;
  setSpar: (patch: Partial<SparConfig>) => void;
  resetSpar: () => void;

  blendStudio: BlendStudioConfig;
  setBlendStudio: (patch: Partial<BlendStudioConfig>) => void;
  resetBlendStudio: () => void;
  combatStats: CombatStats;
  recordHit: () => void;
  recordBlock: () => void;
  recordTaken: () => void;
  resetCombatStats: () => void;
  // Bumped by the UI to fire one manual incoming strike (shield-block test).
  combatStrikeNonce: number;
  triggerIncomingStrike: () => void;

  // ── Worge animal-form shapeshifting ──────────────────────────────────────
  // currentFormId null = humanoid; otherwise the active animal form (replaces
  // the humanoid in the scene). formSlots maps Shift+1/2/3 to a form;
  // unlockedForms gates what the grimoire can drag into a slot. Abilities are a
  // one-shot trigger consumed by AnimalForm (bump nonce + set the pressed key).
  currentFormId: FormId | null;
  formSlots: Record<1 | 2 | 3, FormId>;
  unlockedForms: FormId[];
  formAbilityNonce: number;
  formAbilityKey: number | null;
  setForm: (id: FormId | null) => void;
  applyClassBook: (bookId: ClassBookId) => void;
  activateFormSlot: (slot: 1 | 2 | 3) => void;
  assignFormSlot: (slot: 1 | 2 | 3, id: FormId) => void;
  fireFormAbility: (key: number) => void;
  // Cartoon (cel) shading dials for the animal forms + per-form fit overrides;
  // both persisted, applied live by AnimalForm (the "textures + math" surface).
  formToon: ToonSettings;
  formFit: Partial<Record<FormId, FormFit>>;
  setFormToon: (patch: Partial<ToonSettings>) => void;
  setFormFit: (id: FormId, patch: Partial<FormFit>) => void;
  resetFormFit: (id: FormId) => void;
  // ── Transform morph ──────────────────────────────────────────────────────
  // beginTransform starts a 1.5s point-cloud morph (phase "morphing"); the
  // TransformMorph component drives the timeline and calls finishTransform when
  // it completes, which is the moment currentFormId actually flips and the
  // stable rigged model takes over. transformFrom/To are the morph endpoints
  // (null = humanoid). armorStacks backs the bear's stacking Iron Hide skill.
  transformPhase: "idle" | "morphing";
  transformFrom: FormId | null;
  transformTo: FormId | null;
  transformNonce: number;
  armorStacks: number;
  beginTransform: (to: FormId | null) => void;
  finishTransform: () => void;
  /** Failure-safe abort: cloud build failed, so revert to the FROM body. */
  cancelTransform: () => void;
  grimoireOpen: boolean;
  setGrimoireOpen: (v: boolean) => void;
  toggleGrimoire: () => void;

  boneTree: BoneNode | null;
  setBoneTree: (tree: BoneNode | null) => void;

  animOverdrive: number;
  setAnimOverdrive: (v: number) => void;

  animArmSpace: number;
  setAnimArmSpace: (v: number) => void;

  animTrimStart: number;
  animTrimEnd: number;
  setAnimTrim: (start: number, end: number) => void;

  animMirror: boolean;
  setAnimMirror: (v: boolean) => void;

  // Crossfade duration (seconds) for blending between animation clips
  crossfadeDuration: number;
  setCrossfadeDuration: (v: number) => void;

  // Procedural head-look offset, layered over the active clip.
  // Range -100..100; 0 = neutral. Mapped to clamped yaw/pitch angles in Scene.
  lookYaw: number;
  lookPitch: number;
  setLookYaw: (v: number) => void;
  setLookPitch: (v: number) => void;
  resetLook: () => void;

  // ── Body / posture tuning ────────────────────────────────────────────────
  bodyTuning: BodyTuning;
  setBodyTuning: (patch: Partial<BodyTuning>) => void;
  resetBodyTuning: () => void;

  // ── Hover / Levitation (visual anti-gravity offset) ──────────────────────
  hover: HoverConfig;
  setHover: (patch: Partial<HoverConfig>) => void;
  resetHover: () => void;
  // Runtime (non-persisted) extended-cast session: a skill can lift the
  // character to `castHoverHeight` and stretch its clip via `castTimeScale`.
  // null / 1 mean no cast is in flight (manual hover, if any, takes over).
  castHoverHeight: number | null;
  castTimeScale: number;
  setCastHoverHeight: (h: number | null) => void;
  setCastTimeScale: (n: number) => void;
  endHoverCast: () => void;
  // Monotonic token bumped on death / revive / race change. A scheduled cast
  // timer captures this at fire time and no-ops if it no longer matches, so a
  // stale cast can never revive after a die→reset or race swap.
  castSessionId: number;

  // Ragdoll death state. true = physics drives the bones (mixer paused);
  // false = normal animation playback.
  isRagdoll: boolean;
  triggerDeath: () => void;
  resetRagdoll: () => void;

  // Procedural face expression driven by an overlay parented to the head bone.
  // The Toon_RTS heads have no facial rig or blend shapes, so expressions are
  // rendered onto an overlay rather than deforming the mesh.
  faceExpression: FaceExpression;
  setFaceExpression: (e: FaceExpression) => void;
  // User-tunable alignment of the overlay over the painted face (head-local).
  faceOverlayEnabled: boolean;
  setFaceOverlayEnabled: (v: boolean) => void;
  faceOffsetY: number;   // up/down along the head, in head-height fractions
  faceOffsetZ: number;   // forward toward the face, in head-height fractions
  faceScale: number;     // overlay size as a fraction of head height
  faceYaw: number;       // align patch left/right to the painted face (radians)
  facePitch: number;     // align patch up/down tilt to the painted face (radians)
  setFaceOffsetY: (v: number) => void;
  setFaceOffsetZ: (v: number) => void;
  setFaceScale: (v: number) => void;
  setFaceYaw: (v: number) => void;
  setFacePitch: (v: number) => void;

  animFrameCount: number;
  setAnimFrameCount: (n: number) => void;

  animPaused: boolean;
  setAnimPaused: (v: boolean) => void;

  animProgress: number;        // 0-100, read back from scene each frame
  setAnimProgress: (v: number) => void;

  animScrubTo: number | null;  // 0-100, one-shot scrub target consumed by scene
  setAnimScrubTo: (v: number | null) => void;

  clipMeta: Map<string, ClipMeta>;
  setClipMeta: (file: string, meta: ClipMeta) => void;

  boneMap: Record<string, string>;
  setBoneMap: (map: Record<string, string>) => void;

  showBoneMapEditor: boolean;
  setShowBoneMapEditor: (v: boolean) => void;

  // ── Mesh edit gizmo ──────────────────────────────────────────────────────
  editMode: boolean;
  toggleEditMode: () => void;
  gizmoMode: GizmoMode;
  setGizmoMode: (m: GizmoMode) => void;
  selectedEditMesh: string | null;
  setSelectedEditMesh: (name: string | null) => void;
  meshTransforms: Record<string, MeshTransform>;
  setMeshTransform: (name: string, t: MeshTransform) => void;
  resetMeshTransform: (name: string) => void;
  resetAllMeshTransforms: () => void;
  meshMaterials: Record<string, MaterialKind>;
  setMeshMaterial: (name: string, kind: MaterialKind) => void;
  hasUnsavedEdits: boolean;
  saveMeshTransforms: () => void;
}

export const useCharacterStore = create<CharacterStore>((set, get) => ({
  selectedRace: RACES[0],
  setSelectedRace: (race) =>
    set((s) => ({
      selectedRace: race,
      selectedTextureUrl: race.textureUrl,
      hiddenMeshes: new Set(),
      meshNames: [],
      isLoading: true,
      loadError: null,
      gearPresetId: null,
      currentFormId: null,
      transformPhase: "idle",
      transformFrom: null,
      transformTo: null,
      armorStacks: 0,
      selectedSkinTint: null,
      activeStandaloneWeapon: null,
      activeHarvestTool: "tool.pickaxe",
      harvestActionIndex: 0,
      harvestAuto: false,
      stanceMode: "harvest",
      sheathed: false,
      boneTree: null,
      isRagdoll: false,
      castHoverHeight: null,
      castTimeScale: 1,
      // Invalidate any in-flight cast so its timers can't re-pose the new model.
      castSessionId: s.castSessionId + 1,
      meshTransforms: readMeshTransforms(race.id),
      meshMaterials: {},
      selectedEditMesh: null,
      hasUnsavedEdits: false,
    })),

  selectedTextureUrl: RACES[0].textureUrl,
  setSelectedTextureUrl: (selectedTextureUrl) => set({ selectedTextureUrl }),

  currentAnim: LOCOMOTION_ANIMS[0],
  setCurrentAnim: (anim) => set({ currentAnim: anim, animTrimStart: 0, animTrimEnd: 100, animFrameCount: 0, animPaused: false, animProgress: 0, animScrubTo: null, isRagdoll: false }),

  stanceMode: "harvest",
  setStanceMode: (stanceMode) =>
    set((s) => {
      // Entering Harvest: equip the active tool (or bare hands) and play its
      // placeholder gather clip so the stance change is immediately visible.
      if (stanceMode === "harvest") {
        const id = s.activeHarvestTool ?? "tool.pickaxe";
        return { stanceMode, activeHarvestTool: s.activeHarvestTool || "tool.pickaxe", currentAnim: gatherClipForTool(id) };
      }
      return { stanceMode };
    }),

  sheathed: false,
  setSheathed: (sheathed) => set({ sheathed }),
  toggleSheathed: () => set((s) => ({ sheathed: !s.sheathed })),

  weaponOffsets: readWeaponOffsets(),
  setWeaponOffset: (weaponId, patch) =>
    set((state) => {
      const next: Record<string, WeaponOffset> = {
        ...state.weaponOffsets,
        [weaponId]: { ...state.weaponOffsets[weaponId], ...patch },
      };
      writeWeaponOffsets(next);
      return { weaponOffsets: next };
    }),
  resetWeaponOffset: (weaponId) =>
    set((state) => {
      const next = { ...state.weaponOffsets };
      delete next[weaponId];
      writeWeaponOffsets(next);
      return { weaponOffsets: next };
    }),

  weaponTypeOffsets: readWeaponTypeOffsets(),
  setWeaponTypeOffset: (type, patch) =>
    set((state) => {
      const next: Partial<Record<WeaponType, WeaponOffset>> = {
        ...state.weaponTypeOffsets,
        [type]: { ...state.weaponTypeOffsets[type], ...patch },
      };
      writeWeaponTypeOffsets(next);
      return { weaponTypeOffsets: next };
    }),
  resetWeaponTypeOffset: (type) =>
    set((state) => {
      const next = { ...state.weaponTypeOffsets };
      delete next[type];
      writeWeaponTypeOffsets(next);
      return { weaponTypeOffsets: next };
    }),

  weaponAim: readWeaponAim(),
  setWeaponAim: (patch) =>
    set((state) => {
      const next = { ...state.weaponAim, ...patch };
      writeWeaponAim(next);
      return { weaponAim: next };
    }),
  resetWeaponAim: () => {
    const next = { ...DEFAULT_WEAPON_AIM };
    writeWeaponAim(next);
    set({ weaponAim: next });
  },

  bowIk: readBowIk(),
  setBowIk: (patch) =>
    set((state) => {
      const next = { ...state.bowIk, ...patch };
      writeBowIk(next);
      return { bowIk: next };
    }),
  resetBowIk: () => {
    const next = { ...DEFAULT_BOW_IK };
    writeBowIk(next);
    set({ bowIk: next });
  },

  combat: readCombat(),
  setCombat: (patch) =>
    set((state) => {
      const next = { ...state.combat, ...patch };
      writeCombat(next);
      return { combat: next };
    }),
  resetCombat: () => {
    const next = { ...DEFAULT_COMBAT };
    writeCombat(next);
    set({ combat: next });
  },

  spar: readSpar(),
  setSpar: (patch) =>
    set((state) => {
      const next = { ...state.spar, ...patch };
      writeSpar(next);
      return { spar: next };
    }),
  resetSpar: () => {
    const next = { ...DEFAULT_SPAR };
    writeSpar(next);
    set({ spar: next });
  },

  blendStudio: { ...DEFAULT_BLEND_STUDIO },
  setBlendStudio: (patch) =>
    set((state) => ({
      blendStudio: { ...state.blendStudio, ...patch },
    })),
  resetBlendStudio: () => set({ blendStudio: { ...DEFAULT_BLEND_STUDIO } }),

  combatStats: { hits: 0, blocks: 0, taken: 0 },
  recordHit: () =>
    set((s) => ({ combatStats: { ...s.combatStats, hits: s.combatStats.hits + 1 } })),
  recordBlock: () =>
    set((s) => ({ combatStats: { ...s.combatStats, blocks: s.combatStats.blocks + 1 } })),
  recordTaken: () =>
    set((s) => ({ combatStats: { ...s.combatStats, taken: s.combatStats.taken + 1 } })),
  resetCombatStats: () => set({ combatStats: { hits: 0, blocks: 0, taken: 0 } }),
  combatStrikeNonce: 0,
  triggerIncomingStrike: () =>
    set((s) => ({ combatStrikeNonce: s.combatStrikeNonce + 1 })),

  currentFormId: null,
  formSlots: readFormSlots(),
  unlockedForms: readUnlockedForms(),
  formAbilityNonce: 0,
  formAbilityKey: null,
  formToon: readFormToon(),
  formFit: readFormFit(),
  transformPhase: "idle",
  transformFrom: null,
  transformTo: null,
  transformNonce: 0,
  armorStacks: 0,
  // setForm + activateFormSlot both route through beginTransform so every
  // change of body plays the morph instead of hard-swapping the model.
  setForm: (id) => get().beginTransform(id),
  applyClassBook: (bookId: ClassBookId) =>
    set((s) => {
      const book = CLASS_BOOK[bookId];
      const allowed = new Set(book.forms);
      const slotsOk =
        allowed.has(s.formSlots[1]) &&
        allowed.has(s.formSlots[2]) &&
        allowed.has(s.formSlots[3]);
      const nextSlots = slotsOk ? s.formSlots : { ...book.defaults };
      if (!slotsOk) writeFormSlots(nextSlots);
      const formOk = s.currentFormId && allowed.has(s.currentFormId);
      return {
        formSlots: nextSlots,
        currentFormId: formOk ? s.currentFormId : null,
        transformPhase: "idle",
      };
    }),
  activateFormSlot: (slot) => {
    const s = get();
    const id = s.formSlots[slot];
    // Toggle: pressing the active form's slot again reverts to the humanoid.
    get().beginTransform(s.currentFormId === id ? null : id);
  },
  beginTransform: (to) =>
    set((s) => {
      if (s.transformPhase === "morphing") return {}; // ignore re-entry
      if (to === s.currentFormId) return {}; // already this body
      const destHuman = !to || !!FORM_CATALOG[to]?.humanoid;
      const srcHuman = !s.currentFormId || !!FORM_CATALOG[s.currentFormId]?.humanoid;
      if (destHuman && srcHuman) {
        return {
          currentFormId: to,
          transformPhase: "idle",
          transformFrom: s.currentFormId,
          transformTo: to,
          isRagdoll: false,
          grimoireOpen: false,
          armorStacks: 0,
        };
      }
      return {
        transformPhase: "morphing",
        transformFrom: s.currentFormId,
        transformTo: to,
        transformNonce: s.transformNonce + 1,
        isRagdoll: false,
        grimoireOpen: false,
      };
    }),
  finishTransform: () =>
    set((s) => ({
      currentFormId: s.transformTo,
      transformPhase: "idle",
      isRagdoll: false,
      // Armour stacks belong to the bear; clear them on any other body.
      armorStacks: s.transformTo === "bear" ? s.armorStacks : 0,
    })),
  cancelTransform: () =>
    set((s) => {
      if (s.transformPhase !== "morphing") return {};
      // Stay on the body we started from so the scene is never left bodiless.
      return { transformPhase: "idle", transformTo: s.transformFrom };
    }),
  assignFormSlot: (slot, id) =>
    set((s) => {
      const next = { ...s.formSlots, [slot]: id };
      writeFormSlots(next);
      return { formSlots: next };
    }),
  setFormToon: (patch) =>
    set((s) => {
      const next = clampToon({ ...s.formToon, ...patch });
      writeFormToon(next);
      return { formToon: next };
    }),
  setFormFit: (id, patch) =>
    set((s) => {
      const cur = s.formFit[id] ?? DEFAULT_FORM_FIT;
      const next = { ...s.formFit, [id]: { ...cur, ...patch } };
      writeFormFit(next);
      return { formFit: next };
    }),
  resetFormFit: (id) =>
    set((s) => {
      const next = { ...s.formFit };
      delete next[id];
      writeFormFit(next);
      return { formFit: next };
    }),
  fireFormAbility: (key) =>
    set((s) => {
      if (!s.currentFormId || s.transformPhase === "morphing") return {};
      const ability = FORM_CATALOG[s.currentFormId].abilities.find(
        (a) => a.key === key,
      );
      if (ability?.animKey) {
        const def = ANIM_BY_KEY[ability.animKey];
        if (def?.baked) {
          get().setCurrentAnim({
            name: ability.name,
            file: bakedClipUrl(def.baked),
            pack: "combat",
            category: "combat",
            loop: false,
          });
        }
      }
      const patch: Partial<CharacterStore> = {
        formAbilityNonce: s.formAbilityNonce + 1,
        formAbilityKey: key,
      };
      // Iron Hide (effect "armor") stacks up to 5; recast adds a layer.
      if (ability?.effect === "armor") {
        patch.armorStacks = Math.min(5, s.armorStacks + 1);
      }
      return patch;
    }),
  grimoireOpen: false,
  setGrimoireOpen: (grimoireOpen) => set({ grimoireOpen }),
  toggleGrimoire: () => set((s) => ({ grimoireOpen: !s.grimoireOpen })),

  endBehavior: "hold",
  setEndBehavior: (endBehavior) => set({ endBehavior }),

  activeWeapon: "unarmed",
  setActiveWeapon: (weapon) => set({ activeWeapon: weapon }),

  gearPresetId: null,
  applyGearPreset: (preset, allMeshNames) => {
    const visibleLower = new Set(preset.visibleMeshes.map((n) => n.toLowerCase()));
    const matched = allMeshNames.filter((n) => visibleLower.has(n.toLowerCase()));
    const keep = matched.length
      ? new Set(matched)
      : new Set(allMeshNames.filter((n) => /head|body|arms|legs/i.test(n) && /_[aA]$/.test(n)));
    const hidden = new Set(allMeshNames.filter((n) => !keep.has(n)));

    const pack = WEAPON_PACKS.find((p) => p.weapon === preset.animPack);
    const firstAnim = pack ? pack.anims[0] : LOCOMOTION_ANIMS[0];
    const isSpawn = preset.id === "unarmed";

    set((s) => ({
      gearPresetId: preset.id,
      hiddenMeshes: hidden,
      activeWeapon: preset.animPack,
      currentAnim: firstAnim,
      activeStandaloneWeapon: isSpawn ? null : s.activeStandaloneWeapon,
      stanceMode: isSpawn ? "harvest" : "combat",
      activeHarvestTool: isSpawn ? s.activeHarvestTool || "tool.pickaxe" : s.activeHarvestTool,
    }));
  },

  pendingPresetId: null,
  setPendingPreset: (pendingPresetId) => set({ pendingPresetId }),

  pendingPrefabVisual: null,
  setPendingPrefabVisual: (pendingPrefabVisual) => set({ pendingPrefabVisual }),

  hiddenMeshes: new Set(),
  toggleMesh: (meshName) =>
    set((state) => {
      const next = new Set(state.hiddenMeshes);
      if (next.has(meshName)) next.delete(meshName);
      else next.add(meshName);
      return { hiddenMeshes: next, gearPresetId: null };
    }),
  setMeshVisible: (meshName, visible) =>
    set((state) => {
      const next = new Set(state.hiddenMeshes);
      if (visible) next.delete(meshName);
      else next.add(meshName);
      return { hiddenMeshes: next, gearPresetId: null };
    }),
  soloMesh: (meshId, groupIds) =>
    set((state) => {
      const next = new Set(state.hiddenMeshes);
      groupIds.forEach((id) => {
        if (id === meshId) next.delete(id);
        else next.add(id);
      });
      return { hiddenMeshes: next, gearPresetId: null };
    }),
  setVisibleMeshes: (visible) =>
    set((state) => {
      const visibleSet = new Set(visible);
      const hidden = new Set(state.meshNames.filter((n) => !visibleSet.has(n)));
      return { hiddenMeshes: hidden, gearPresetId: null };
    }),

  speed: 1,
  setSpeed: (speed) => set({ speed }),

  showSkeleton: false,
  toggleSkeleton: () => set((s) => ({ showSkeleton: !s.showSkeleton })),

  showWireframe: false,
  toggleWireframe: () => set((s) => ({ showWireframe: !s.showWireframe })),

  meshNames: [],
  setMeshNames: (meshNames) => set({ meshNames }),

  isLoading: true,
  setIsLoading: (isLoading) => set({ isLoading }),

  loadError: null,
  setLoadError: (loadError) => set({ loadError }),

  pendingExport: null,
  isExporting: false,
  triggerExport: (fmt) => set({ pendingExport: fmt, isExporting: true }),
  clearExport: () => set({ pendingExport: null, isExporting: false }),

  selectedSkinTint: null,
  setSkinTint: (selectedSkinTint) => set({ selectedSkinTint }),

  activeStandaloneWeapon: null,
  setStandaloneWeapon: (weaponId) => {
    if (!weaponId) {
      // Unequip → fall back to unarmed combat anims.
      set({ activeStandaloneWeapon: null, activeWeapon: "unarmed" });
      return;
    }
    // Equip → load the weapon's combat anim pack (available in the Combat tab).
    const def = WEAPON_REGISTRY.find((w) => w.id === weaponId);
    set({
      activeStandaloneWeapon: weaponId,
      activeWeapon: def ? animPackForWeapon(def) : "unarmed",
    });
  },

  activeHarvestTool: "tool.pickaxe",
  harvestActionIndex: 0,
  setHarvestActionIndex: (i) =>
    set({ harvestActionIndex: Math.max(0, Math.min(7, Math.floor(i))) }),
  harvestAuto: false,
  setHarvestAuto: (harvestAuto) => set({ harvestAuto }),
  toggleHarvestAuto: () => set((s) => ({ harvestAuto: !s.harvestAuto })),
  setHarvestTool: (toolId) => {
    // null → bare hands. Either way, select the tool's (placeholder) gather
    // clip so the seam is visible immediately while in the Harvest stance.
    const id = toolId ?? BARE_HAND_TOOL.id;
    const patch: Partial<CharacterStore> = { activeHarvestTool: toolId };
    if (useCharacterStore.getState().stanceMode === "harvest") {
      patch.currentAnim = gatherClipForTool(id);
    }
    set(patch);
  },
  cycleHarvestTool: () =>
    set((s) => {
      const order = HARVEST_CYCLE_ORDER;
      if (order.length === 0) return {};
      const idx = s.activeHarvestTool ? order.indexOf(s.activeHarvestTool) : -1;
      const nextId = order[(idx + 1) % order.length];
      const patch: Partial<CharacterStore> = { activeHarvestTool: nextId };
      if (s.stanceMode === "harvest") patch.currentAnim = gatherClipForTool(nextId);
      return patch;
    }),

  harvestToolAssets: {},
  setHarvestToolAsset: (toolId, asset) =>
    set((s) => {
      const next = { ...s.harvestToolAssets };
      const prev = next[toolId];
      // Release the previous session object URL so uploads don't leak blobs.
      if (prev && prev.url.startsWith("blob:")) URL.revokeObjectURL(prev.url);
      if (asset) next[toolId] = asset;
      else delete next[toolId];
      return { harvestToolAssets: next };
    }),
  markHarvestToolConverted: (toolId) =>
    set((s) => {
      const a = s.harvestToolAssets[toolId];
      if (!a) return {};
      return {
        harvestToolAssets: {
          ...s.harvestToolAssets,
          [toolId]: { ...a, converted: true },
        },
      };
    }),

  boneTree: null,
  setBoneTree: (boneTree) => set({ boneTree }),

  animOverdrive: 50,
  setAnimOverdrive: (animOverdrive) => set({ animOverdrive }),

  animArmSpace: 50,
  setAnimArmSpace: (animArmSpace) => set({ animArmSpace }),

  animTrimStart: 0,
  animTrimEnd: 100,
  setAnimTrim: (animTrimStart, animTrimEnd) => set({ animTrimStart, animTrimEnd }),

  animMirror: false,
  setAnimMirror: (animMirror) => set({ animMirror }),

  crossfadeDuration: 0.25,
  setCrossfadeDuration: (crossfadeDuration) => set({ crossfadeDuration }),

  lookYaw: 0,
  lookPitch: 0,
  setLookYaw: (lookYaw) => set({ lookYaw }),
  setLookPitch: (lookPitch) => set({ lookPitch }),
  resetLook: () => set({ lookYaw: 0, lookPitch: 0 }),

  bodyTuning: { ...DEFAULT_BODY_TUNING },
  setBodyTuning: (patch) =>
    set((s) => ({ bodyTuning: { ...s.bodyTuning, ...patch } })),
  resetBodyTuning: () => set({ bodyTuning: { ...DEFAULT_BODY_TUNING } }),

  hover: readHover(),
  setHover: (patch) =>
    set((state) => {
      const next = { ...state.hover, ...patch };
      writeHover(next);
      return { hover: next };
    }),
  resetHover: () => {
    const next = { ...DEFAULT_HOVER };
    writeHover(next);
    set({ hover: next });
  },
  castHoverHeight: null,
  castTimeScale: 1,
  setCastHoverHeight: (castHoverHeight) => set({ castHoverHeight }),
  setCastTimeScale: (castTimeScale) => set({ castTimeScale }),
  endHoverCast: () => set({ castHoverHeight: null, castTimeScale: 1 }),
  castSessionId: 0,

  isRagdoll: false,
  // Death clears any in-flight extended hover-cast AND bumps the cast session so
  // its scheduled timers are permanently invalidated — even across a later
  // revive — instead of re-floating to a stale cast lift.
  triggerDeath: () =>
    set((s) => ({
      isRagdoll: true,
      castHoverHeight: null,
      castTimeScale: 1,
      castSessionId: s.castSessionId + 1,
    })),
  resetRagdoll: () => set((s) => ({ isRagdoll: false, castSessionId: s.castSessionId + 1 })),

  faceExpression: "neutral",
  setFaceExpression: (faceExpression) => set({ faceExpression }),
  faceOverlayEnabled: false,
  setFaceOverlayEnabled: (faceOverlayEnabled) => set({ faceOverlayEnabled }),
  faceOffsetY: 0.18,
  faceOffsetZ: 0.42,
  faceScale: 0.62,
  faceYaw: 0,
  facePitch: 0,
  setFaceOffsetY: (faceOffsetY) => set({ faceOffsetY }),
  setFaceOffsetZ: (faceOffsetZ) => set({ faceOffsetZ }),
  setFaceScale: (faceScale) => set({ faceScale }),
  setFaceYaw: (faceYaw) => set({ faceYaw }),
  setFacePitch: (facePitch) => set({ facePitch }),

  animFrameCount: 0,
  setAnimFrameCount: (animFrameCount) => set({ animFrameCount }),

  animPaused: false,
  setAnimPaused: (animPaused) => set({ animPaused }),

  animProgress: 0,
  setAnimProgress: (animProgress) => set({ animProgress }),

  animScrubTo: null,
  setAnimScrubTo: (animScrubTo) => set({ animScrubTo }),

  clipMeta: new Map(),
  setClipMeta: (file, meta) =>
    set((state) => {
      const next = new Map(state.clipMeta);
      next.set(file, meta);
      return { clipMeta: next };
    }),

  boneMap: { ...DEFAULT_BONE_MAP },
  setBoneMap: (boneMap) => set({ boneMap }),

  showBoneMapEditor: false,
  setShowBoneMapEditor: (showBoneMapEditor) => set({ showBoneMapEditor }),

  editMode: false,
  toggleEditMode: () =>
    set((s) => ({ editMode: !s.editMode, selectedEditMesh: s.editMode ? null : s.selectedEditMesh })),

  gizmoMode: "translate",
  setGizmoMode: (gizmoMode) => set({ gizmoMode }),

  selectedEditMesh: null,
  setSelectedEditMesh: (selectedEditMesh) => set({ selectedEditMesh }),

  meshTransforms: readMeshTransforms(RACES[0].id),
  setMeshTransform: (name, t) =>
    set((s) => ({ meshTransforms: { ...s.meshTransforms, [name]: t }, hasUnsavedEdits: true })),
  resetMeshTransform: (name) =>
    set((s) => {
      const next = { ...s.meshTransforms };
      delete next[name];
      return { meshTransforms: next, hasUnsavedEdits: true };
    }),
  resetAllMeshTransforms: () => set({ meshTransforms: {}, hasUnsavedEdits: true }),

  meshMaterials: {},
  setMeshMaterial: (name, kind) =>
    set((s) => {
      const next = { ...s.meshMaterials };
      // Clicking the active kind again clears the override (back to default).
      if (next[name] === kind) delete next[name];
      else next[name] = kind;
      return { meshMaterials: next };
    }),

  hasUnsavedEdits: false,
  saveMeshTransforms: () =>
    set((s) => {
      writeMeshTransforms(s.selectedRace.id, s.meshTransforms);
      return { hasUnsavedEdits: false };
    }),
}));
