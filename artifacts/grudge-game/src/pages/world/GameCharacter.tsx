import { useCallback, useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  CapsuleCollider,
  RigidBody,
  useRapier,
  type RapierRigidBody,
} from "@react-three/rapier";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import {
  asAnimPack,
  clipFromBakedPrefab,
  getPreset,
  loadBakedClip,
  loadBakedPrefab,
  loadBodyTexture,
  loadCharacterModel,
  applyBodyTexture,
  applyGearPreset,
  RACE_ASSETS,
  type PresetId,
  type RaceId,
} from "@workspace/character-kit";
import {
  ANIM_BY_KEY,
  asAnimPackId,
  CHARGE_SKILL_STARTER,
  CHARGE_SKILL_STRIKE,
  SHIELD_SMASH_CLIP,
  SHIELD_SMASH_DASH_MULT,
  SHIELD_SMASH_DASH_S,
  SHIELD_SMASH_KNOCK,
  SHIELD_SMASH_RADIUS,
  isShieldSmashSkill,
  COVER_LOCO_BAKED,
  COVER_WALL_DIST,
  COVER_PROBE_LEN,
  classifyOmniDir,
  forwardMotionBandsForWeapon,
  isChargeDashSkill,
  isMageApiWeapon,
  QUICKCAST_ATTACK_TIME_SCALE,
  DASH_SLASH_POSE,
  weaponAttackPoseForApi,
  weaponPoseActive,
  weaponHitDelayS,
  tipAxisForMeshName,
  writeTipAxisVector,
  type WeaponAttackPoseProfile,
  locoProfileForApiWeapon,
  PASSIVE_DODGE_CLIP,
  resolveJumpMotionForWeapon,
  PREFAB_BY_ID,
  prefabBakedAsset,
  prefabLoadout,
  classifyOmniDir,
  locoProfileForApiWeapon,
  resolveOmniLocoBaked,
  resolveOmniLocoForWeapon,
  ROLL_BAKED_DEFAULTS,
  DODGE_CLIP_DURATION,
  terrainBandBaked,
  terrainOverlayBaked,
  TRAVERSAL_DEFAULTS,
  WALL_RUN_BAKED,
  type AnimPackId,
  type LocoBand,
  type OmniLocoDir,
  type TerrainLocoMode,
  gradientsFromSamples,
  projectOntoGround,
  slopeBodyTilt,
  slopeSpeedMult,
  idleVarietyBakedForPack,
  atlasEntryForKey,
  UNIVERSAL_LOCO_PRELOAD_PATHS,
  isOneHandMeleeApi,
  isRangedApiWeapon,
  finisherBaked,
  AERIAL_EVADE_KEY,
  AERIAL_EVADE_TAIL_S,
  aerialEvadeIsInvulnerable,
  aerialEvadeAvoidBlend,
  LAND_HARD_CLIP_KEY,
  landKindFromFallSpeed,
  SIMPLE_1H_ATTACK_KEY,
} from "@workspace/game-content";
import {
  beginSpearGrabThrow,
  isGrabThrowActive,
  tickSpearGrabThrow,
} from "./grabThrowStore";
import {
  DEFAULT_SWIM_PHYSICS,
  SWIM_CLIP,
  classifySwimPhase,
  computeSwimVelocity,
  detectSwimEdge,
  swimBandForPhase,
} from "@workspace/game-content";
import {
  aim,
  attack,
  blockHold,
  camState,
  dodge,
  passiveDodge,
  aerialEvadeReq,
  setPlayerAvoid,
  coverState,
  setCoverActive,
  isInCover,
  footIkTune,
  forceBlast,
  getPropBodies,
  hat,
  heavyAttack,
  getLadderVolumeAt,
  isInsideLadder,
  isPlayerInWater,
  jump,
  ladderFaceYaw,
  waterSurfaceAt,
  modifier,
  findLadderVolume,
  findSwimVolume,
  isInsideSwim,
  jump,
  moveInput,
  parkour,
  physicsTune,
  playerImpulse,
  playerImpulseReq,
  playerPos,
  preview,
  slide,
  skillCast,
  softLock,
  softLockTargetPos,
  resolveAimPoint,
  charAnchors,
  setCharBones,
  clearCharBones,
  groundSurface,
  setGroundSurface,
  type DodgeDir,
  type ForceMode,
} from "./worldStore";
import { FOOT_IK } from "./footIkMath";
import { FootIkRig, type GroundRay } from "./footIk";
import { HandIkRig } from "./handIk";
import { dodgeFaceYaw, dodgeImpulseDir } from "./inputMath";
import { ShieldLBracket } from "./shieldLBracket";
import {
  animBindings,
  animBindingsRev,
  resolveRollClip,
  type LocoState,
} from "./animBindings";
import { AnimationDirector, OverlayPriority, type LocoClips } from "./animDirector";
import {
  beginMotionDash,
  cancelMotionDash,
  createMotionDash,
  tickMotionDash,
  type MotionDashState,
} from "./MotionDash";
import {
  computeSlideMotion,
  SLIDE_HOLD_TIME,
  tickSlideVelocity,
} from "./slideMath";
import {
  cancelRootMotion,
  createRootMotionSession,
  startRootMotion,
  tickRootMotion,
  type RootMotionSession,
} from "./rootMotionDriver";
import { AnimationDirector, type LocoClips } from "./animDirector";
import {
  PARKOUR,
  canWallRun,
  climbVelocity,
  flipJumpVelocity,
  intoWallAmount,
  mantleVelocity,
  resolveJumpKind,
  resolveWallNormal,
  shouldGrabWall,
  wallGrabVelocity,
  wallJumpFaceYaw,
  wallJumpVelocity,
  wallRunVelocity,
} from "./parkourMath";
import {
  LEDGE,
  buildShortLedge,
  handIkWeightForVault,
  shortVaultVelocity,
  shouldAttemptShortVault,
  type LedgeHit,
} from "./ledgeMath";
import { inferWeaponTypeId } from "@/lib/equipmentSlots";
import { usePanelStore } from "@/state/panelStore";
import { parryClipForStyle, parryTimeScale } from "@workspace/game-content";
import { clashBlinkPulse, fireParryVfx, isPlayerClashBlink, parry } from "./parryStore";
import { queueEarthquake } from "./vfx/EarthquakeBurst";
import { queueDodgeSmoke } from "./vfx/DodgeSmokeVfx";
import { attackChainMaxIndex, attackComboForWeapon } from "./worldSkills";
import { isStunnedEnemyNearby } from "./parryStore";
import { attackComboForWeapon } from "./worldSkills";
import { useFormStore } from "./formStore";
import { AnimalFormLayer } from "./AnimalFormLayer";
import { useAppearanceStore, type LiveMesh } from "./appearanceStore";

const MOVE_SPEED = 3.4; // units/s (run)
const SPRINT_MULT = 1.75; // Shift-held sprint multiplier
const LADDER_SPEED = 3.0; // units/s vertical climb on a ladder volume
const SWIM_CFG = DEFAULT_SWIM_PHYSICS;
const CRAWL_SPEED = 1.6; // units/s low crawl (parkour.climb + move on ground)
const WALL_HANG_CLIP = TRAVERSAL_DEFAULTS.wall_hang;
const CRAWL_CLIP = TRAVERSAL_DEFAULTS.crawl;
const FACE_TURN_RATE = 10; // body turn smoothing (1/s); frame-rate independent
// Max angular velocity (rad/s) for the body's facing turn. Exponential smoothing
// alone makes the turn rate scale with the heading error, so a near-180° reversal
// whips around at ~30 rad/s. We cap the per-frame step (framerate-independent) so
// large heading changes blend over a readable arc. Speed-aware: walk/run stays
// snappy (high cap), sprint pivots smoothly (low cap).
const FACE_TURN_MAX_BASE = 16; // rad/s at walk/run — responsive, no tank feel
const FACE_TURN_MAX_SPRINT = 7; // rad/s at sprint — smooth ~180° pivot (~0.5s)
const FADE = 0.18;
// Light-attack combo: a click within this window after the last swing advances to
// the next clip in the chain; idling past it resets to the first swing.
const COMBO_RESET_MS = 1100;




// Directional dodges (locomotion, all characters): dodge_fwd / dodge_back /
// dodge_l / dodge_r. Physics impulse travels the body; clip is rotation-only.
// Burst speed = MOVE_SPEED × physicsTune.agilityMult. Impulse window is a
// fraction of the clip duration so the anim can finish after the dash.
const DODGE_IMPULSE_FRAC = 0.42;
const DODGE_CLIPS: Record<DodgeDir, string> = {
  f: ROLL_BAKED_DEFAULTS.f,
  b: ROLL_BAKED_DEFAULTS.b,
  l: ROLL_BAKED_DEFAULTS.l,
  r: ROLL_BAKED_DEFAULTS.r,
};

// ── Vertical physics ─────────────────────────────────────────────────────────
// Jump is an upward velocity kick (gravity owns the arc) gated on a grounded
// ray-cast straight down from the capsule centre. The capsule half-extent is
// halfHeight(0.6)+radius(0.4)=1.0, so a grounded hit lands at ~1.0; allow a small
// skin. The ray excludes the player's own body. The kick magnitude is derived
// live from MOVE_SPEED × physicsTune.agilityMult (editable in the world physics
// editor); gravity is driven from physicsTune.gravity each frame.
const GROUND_RAY_LEN = 2.0;
const GROUND_DIST = 1.12; // timeOfImpact <= this ⇒ grounded
const RAY_DOWN = { x: 0, y: -1, z: 0 };

// Force-blast: shove (push) or drag (pull) nearby dynamic props. Impulse scales
// by each body's mass so light and heavy props get a comparable velocity change,
// and by a linear distance falloff. Push adds lift so crates pop off the ground.
const FORCE_RADIUS = 9; // metres
const FORCE_PUSH_SPEED = 7;
const FORCE_PUSH_LIFT = 2.5;
const FORCE_PULL_SPEED = 8;
const FORCE_PULL_LIFT = 1;

// ── Parkour (training pass) ──────────────────────────────────────────────────
// Wall interaction is detected with a short horizontal ray cast in the facing
// direction (the model faces its travel heading, so "forward into a wall" reads
// as a hit). Only acts while `parkour.enabled`. WebGL/physics are unverifiable
// in the headless sandbox, so the magnitudes below are sensible, tunable seeds.
// The pure math (normal flatten, wall-run/climb/jump velocity, gating) lives in
// `parkourMath.ts` so the headless harness can assert it without a GPU.
const {
  WALL_RAY_LEN,
  WALL_DIST,
  CLIMB_SPEED,
  CLIMB_STICK,
  WALL_RUN_TIME,
  WALL_RUN_LIFT,
  WALL_JUMP_OUT,
  WALL_JUMP_UP,
  MAX_AIR_JUMPS,
  FLIP_FORWARD_BOOST,
  GRAB_INTO_WALL_MIN,
} = PARKOUR;

// Double-jump (not near wall): front_flip from t=0, then blend into jump_air/fall loop.
// Wall climb/latch/mantle use separate clips. Physics lives in parkourMath.ts.
const FLIP_CLIP_DEFAULT =
  ANIM_BY_KEY.front_flip?.baked ??
  ANIM_BY_KEY.double_jump?.baked ??
  "locomotion/front flip";
const AIR_LOOP_DEFAULT =
  ANIM_BY_KEY.jump_air?.baked ??
  ANIM_BY_KEY.venom_jump_fall?.baked ??
  ANIM_BY_KEY.fall?.baked ??
  "locomotion/jump";
const CLIMB_LOOP_DEFAULT = TRAVERSAL_DEFAULTS.ladder;
// climb_ladder: intro ~180° mount turn, last 0.5s = actual climb. Loop only that tail.
const LADDER_CLIMB_GOOD_TAIL = 0.5;
// Top-out / water exit — climbup_1m (haul onto ledge or shore).
const MANTLE_CLIP_DEFAULT =
  ANIM_BY_KEY.climbup_1m?.baked ?? TRAVERSAL_DEFAULTS.mantle;
// Parkour wall latch uses hang/climb clips — wall_grab is the combat spear-throw skill.
const WALL_LATCH_CLIP =
  ANIM_BY_KEY.wall_hang_idle?.baked ?? TRAVERSAL_DEFAULTS.wall_hang;
// Complete slide clip (`slide_start`); pose held at SLIDE_HOLD_TIME (~1s) for
// the whole physics window. Speed/duration from entry speed, slope, gravity.
const SLIDE_CLIP =
  ANIM_BY_KEY.slide_start?.baked ?? TRAVERSAL_DEFAULTS.slide;
const WALL_RUN_CLIP_DEFAULT = WALL_RUN_BAKED;
// Double-jump front flip + wall-grab/climb (Conan-style) baked clips. The flip is
// a one-shot overlay; the climb plays a held loop while latched; topping out a wall
// mantles with a brief climb-to-top one-shot. All three exist as baked rotation-only
// Bip001 clips; the physics (velocity solves) live in parkourMath.ts.
const FLIP_CLIP =
  ANIM_BY_KEY.front_flip?.baked ??
  ANIM_BY_KEY.wall_jump_start?.baked ??
  "uploads/locomotion/Jump_From_Wall";
const LADDER_LOOP_CLIP = TRAVERSAL_DEFAULTS.ladder;
const WALL_CLIMB_LOOP_CLIP =
  terrainOverlayBaked("wall_climb") ?? ANIM_BY_KEY.wall_climb_loop?.baked ?? TRAVERSAL_DEFAULTS.ladder;
const MANTLE_CLIP = TRAVERSAL_DEFAULTS.mantle;
const SLIDE_CLIP = TRAVERSAL_DEFAULTS.slide;
const WALL_RUN_CLIP = WALL_RUN_BAKED;
const SLIDE_TIME = 0.85;
const SLIDE_SPEED = 5.4;
const SOFT_LOCK_YAW_RATE = 14;
const BLOCK_CLIP = ANIM_BY_KEY.sword_block?.baked ?? "sword_shield/sword and shield block";
// Mantle pop applied once when a climb tops out (wall ray clears while ascending).
const MANTLE_OUT = 4.0; // into-wall horizontal pop to clear the ledge
const MANTLE_UP = 5.5; // upward pop to crest the ledge
// Short vault (≤2m): wall_climb one-shot + edge hand latch.
const WALL_CLIMB_VAULT_CLIP =
  ANIM_BY_KEY.wall_climb?.baked ??
  ANIM_BY_KEY.climb_short_ledge?.baked ??
  "uploads_2026_06/traversal/sprint to wall climb";
// Air dodge (Key G) — last 1.8s of aerial_evade + 1.5s invuln.
const AERIAL_EVADE_CLIP =
  ANIM_BY_KEY[AERIAL_EVADE_KEY]?.baked ??
  ANIM_BY_KEY.aerial_evade?.baked ??
  "locomotion/aerial_evade";
// Default dash hold when profile not supplied (matches DASH_SLASH_POSE.holdS).
const DASH_WEAPON_HOLD_S = DASH_SLASH_POSE.holdS;

const LOCO_STATES: LocoState[] = ["idle", "walk", "run", "sprint"];

// ── Hat trial (modular-gear proof) ───────────────────────────────────────────
// The optimized Meshy hat GLB (3.1M tris -> 156k, four 2K JPEGs -> 512 WebP,
// 107MB -> 6.8MB) served from grudge-game's own /public so it loads regardless
// of the R2 asset host. Attached to the unified Bip001_Head bone, auto-scaled so
// its width matches the live head mesh (validated headlessly — base sits exactly
// on the crown). Native bbox width below feeds the auto-fit.
const HAT_URL = `${import.meta.env.BASE_URL}assets/gear-trial/hat_racalvin.glb`;
const HAT_NATIVE_WIDTH = 0.194; // native bbox X extent (meters) of the optimized GLB
const HAT_TARGET_WIDTH_FRAC = 0.9; // default hat width as a fraction of head-mesh width

// Module-cached hat scene (loaded once, cloned per attach). Clones share geometry
// + materials with the cache, so attached clones are NEVER disposed.
let hatScenePromise: Promise<THREE.Group> | null = null;
function loadHatScene(): Promise<THREE.Group> {
  if (!hatScenePromise) {
    hatScenePromise = new Promise<THREE.Group>((resolve, reject) => {
      new GLTFLoader().load(HAT_URL, (gltf) => resolve(gltf.scene), undefined, reject);
    }).catch((err) => {
      hatScenePromise = null; // allow a later retry instead of caching the failure
      throw err;
    });
  }
  return hatScenePromise;
}
// The race FBX is normalized with an intrinsic `rotation.y = PI/2` (in
// character-kit normalizeCharacterGroup) so the nested model group's true
// forward is rotated a quarter-turn from the +Z our heading math assumes.
// Without correcting it the body travels correctly but the mesh points 90° off
// (W reads as facing "left", D as "forward", etc.). Add this offset only when we
// WRITE rotation.y so all the heading/smoothing math stays in clean heading space.
const MODEL_FORWARD_OFFSET = -Math.PI / 2;
// The climb loop clip (`action/climbing ladder`, a Mixamo upload from the
// misoriented 2026-06 batch) is baked facing ~180° opposite the locomotion
// clips, so at full climb weight the body faced away from the wall. faceYawRef
// stays semantically "into the wall"; we counter the clip's baked flip with this
// extra yaw applied ONLY while the climb overlay drives the body. Tune if a
// re-baked climb clip ever lands with a different baked facing.
//
// Sprint used to share that bad batch (`uploads_2026_06/locomotion/running`) —
// it moonwalked / spun when the body faced travel. Sprint now resolves to
// `mixamo/locomotion/running` (see SPRINT_CLIP / ANIM_LIBRARY) and is forced to
// the forward omni sector while sprinting so face-lag mid-turn can't flip the
// gait onto backpedal/strafe clips.
const CLIMB_FACE_OFFSET = Math.PI;

/** Signed shortest angular distance from `a` to `b`, in (-PI, PI]. */
function shortestAngle(a: number, b: number): number {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function disposeGroup(group: THREE.Object3D): void {
  group.traverse((node) => {
    if (node instanceof THREE.Mesh || node instanceof THREE.SkinnedMesh) {
      node.geometry?.dispose?.();
      const mat = node.material;
      const mats = Array.isArray(mat) ? mat : [mat];
      mats.forEach((m) => {
        (m as THREE.MeshLambertMaterial)?.map?.dispose?.();
        m?.dispose?.();
      });
    }
  });
}

// The REAL equipment-driven character: race FBX -> unified skeleton -> gear
// preset (armour + weapon meshes) -> body atlas -> animPack clips. All animation
// is delegated to an AnimationDirector (a tick-driven blend-tree + overlay state
// machine) so movement blends smoothly (idle→walk→run→sprint) and one-shots
// (attack / dodge / weapon skill / HUD preview) buffer and hand back to
// locomotion cleanly. Driven each frame by the worldStore input as a dynamic
// Rapier capsule (locked rotations; we steer via linear velocity and face the
// model toward movement). Reloads whenever race or class preset changes.
export function GameCharacter({
  race,
  presetId,
  prefabId,
  apiWeaponId: apiWeaponIdProp,
}: {
  race: RaceId;
  presetId: PresetId;
  /** Roster prefab — pre-baked GLB with canonical meshes + clips. */
  prefabId?: string | null;
  apiWeaponId?: string | null;
}) {
  const { rapier, world } = useRapier();
  const equippedWeaponId = inferWeaponTypeId(usePanelStore((s) => s.gear.equipped.mainhand));
  const prefabApiWeapon =
    prefabId && PREFAB_BY_ID[prefabId] ? prefabLoadout(PREFAB_BY_ID[prefabId]).apiWeapon : null;
  const apiWeaponId = apiWeaponIdProp ?? prefabApiWeapon ?? equippedWeaponId;
  const apiWeaponIdRef = useRef(apiWeaponId);
  apiWeaponIdRef.current = apiWeaponId;

  const bodyRef = useRef<RapierRigidBody>(null);
  const facingRef = useRef<THREE.Group>(null);
  // The loaded humanoid mesh group (added imperatively to facingRef). Held so the
  // worge animal-form layer can hide it while transformed and restore it on revert.
  const humanoidGroupRef = useRef<THREE.Group | null>(null);

  // Active animal form (null = humanoid). Subscribed so the form layer mounts /
  // unmounts and the humanoid visibility toggles when the grimoire transforms.
  const currentFormId = useFormStore((s) => s.currentFormId);

  // Per-mesh visibility default captured from the gear preset at load time, so a
  // cleared appearance override can restore it without reloading the character.
  const presetVisibleRef = useRef<Map<string, boolean>>(new Map());
  // Watched so a change in the appearance panel re-applies overrides to the live
  // character (see applyAppearance + the effect below).
  const appearanceRev = useAppearanceStore((s) => s.appearanceRev);

  // Apply the player's per-mesh visibility overrides (on top of the gear preset
  // baseline) to the live character, then publish the resulting mesh list so the
  // appearance panel can render accurate toggles. Reads the store via getState so
  // it never closes over a stale override map. Stable (refs + getState only).
  const applyAppearance = useCallback((group?: THREE.Group | null) => {
    const g = group ?? humanoidGroupRef.current;
    if (!g) return;
    const overrides = useAppearanceStore.getState().meshOverrides;
    const base = presetVisibleRef.current;
    const live: LiveMesh[] = [];
    g.traverse((n) => {
      const m = n as THREE.Mesh;
      if (!((m.isMesh || (n as THREE.SkinnedMesh).isSkinnedMesh) && n.name)) return;
      const def = base.get(n.name) ?? n.visible;
      const vis = n.name in overrides ? overrides[n.name] : def;
      n.visible = vis;
      live.push({ name: n.name, visible: vis });
    });
    useAppearanceStore.getState().publishLiveMeshes(live);
  }, []);

  const dirRef = useRef<AnimationDirector | null>(null);
  const attackClipRef = useRef<THREE.AnimationClip | null>(null);
  // Light-attack combo chain (melee packs): ordered baked clips + the live step
  // index and the timestamp past which the chain resets to the first swing.
  const attackComboRef = useRef<THREE.AnimationClip[]>([]);
  const comboIdxRef = useRef(0);
  const comboResetRef = useRef(0);
  // Foot-IK rig: planted feet on the ground / kit stairs. Built per character load
  // (it captures that skeleton's leg bones), nulled on unload. Purely cosmetic — it
  // poses the skeleton after the mixer and never touches the Rapier capsule.
  const footIkRigRef = useRef<FootIkRig | null>(null);
  // Hand-IK for short ledge vaults: places palms on the top lip of ≤2m obstacles.
  const handIkRigRef = useRef<HandIkRig | null>(null);
  /** Off-hand L-bracket: aims shield face toward target while following L_Hand. */
  const shieldBracketRef = useRef<ShieldLBracket | null>(null);
  const _shieldAim = useRef(new THREE.Vector3());
  /** Active short vault (wall_climb onto edge-detected lip). */
  const shortVaultRef = useRef<{
    active: boolean;
    elapsed: number;
    duration: number;
    ledge: LedgeHit;
  } | null>(null);

  // Default loco clips for this character (so a cleared binding can revert), and
  // edge-trigger tokens for the physics + binding channels.
  const locoDefaultsRef = useRef<LocoClips | null>(null);
  const bindRevRef = useRef(-1);
  const impulseTokenRef = useRef(0);
  const forceTokenRef = useRef(0);
  const faceYawRef = useRef(0);
  const faceInitRef = useRef(false); // snap facing to camera-forward on first frame / after reload
  const sprintWasRef = useRef(false);
  const wasGroundedRef = useRef(true);
  /** Peak downward speed while airborne (for hard/soft land selection). */
  const peakFallSpeedRef = useRef(0);
  /** Edge-detect Left Alt for wall-kick-off-climb (not slide). */
  const altWasRef = useRef(false);

  // Parkour: wall-run lift budget (refills when grounded) + scratch wall normal.
  const wallRunBudgetRef = useRef(WALL_RUN_TIME);
  const wallNormalRef = useRef(new THREE.Vector3());
  // Double-jump: mid-air jumps used since last grounding (reset on land / wall touch).
  const airJumpsUsedRef = useRef(0);
  // Wall grab (Conan-style): latched flag + a monotonic guard so a slow flip/mantle
  // clip load can't fire after the move that requested it was superseded.
  const wallGrabRef = useRef(false);
  // Seconds left during which a wall must NOT re-latch — armed on a wall jump so the
  // kick-out (which takes several frames to clear the probe) can't instantly re-grab.
  const grabLockoutRef = useRef(0);
  const climbLoopRef = useRef(false); // is the climbing loop overlay currently held
  const ladderClimbLoopRef = useRef(false);
  const airLoopRef = useRef(false); // jump_air / fall loop after double-jump flip
  const climbLoopRef = useRef(false); // wall-climb loop overlay while latched
  const ladderLoopRef = useRef(false); // ladder climb loop overlay
  const ladderTopLatchRef = useRef(false);
  const wallRunLoopRef = useRef(false); // wall-run loop overlay while gliding on a wall
  const wallHangLoopRef = useRef(false);
  const crawlLoopRef = useRef(false);
  const slideLoopRef = useRef(false);
  const blockLoopRef = useRef(false);
  const coverIdleLoopRef = useRef(false);
  const coverPeekLoopRef = useRef<"l" | "r" | null>(null);
  const coverTokenRef = useRef(0);
  const parkourReqRef = useRef(0);
  const swimEdgeWasRef = useRef(false);
  /** Previous-frame in-water flag for dive/fall-in entry one-shots. */
  const wasInSwimRef = useRef(false);
  const onLadderWasRef = useRef(false);
  const rootMotionRef = useRef<RootMotionSession>(createRootMotionSession());
  const motionDashRef = useRef<MotionDashState>(createMotionDash());
  const swimEdgeLatchRef = useRef(false);
  const slideTimerRef = useRef(0);
  const slideVelRef = useRef({ x: 0, z: 0 });
  const slideDecelRef = useRef(6);
  const slideTokenRef = useRef(0);
  const prevPlayerYRef = useRef(0);
  const stairTrendRef = useRef(0);
  const animPackRef = useRef<AnimPackId>("unarmed");
  const omniDirRef = useRef<OmniLocoDir>("forward");
  const omniKeysRef = useRef<Record<LocoState, string>>({
    idle: "",
    walk: "",
    run: "",
    sprint: "",
  });
  const terrainDriveRef = useRef({
    useOmni: false,
    inSwim: false,
    swimPhase: null as ReturnType<typeof classifySwimPhase>,
    terrainMode: "ground" as TerrainLocoMode,
    dx: 0,
    dz: 0,
    gaitMoving: false,
  });

  // Runtime-loaded baked clips shared across the preview / skill / dodge channels.
  const clipCacheRef = useRef<Map<string, THREE.AnimationClip>>(new Map());

  // Edge-trigger tokens (last consumed) + monotonic async-load guards per channel.
  const previewTokenRef = useRef(0);
  const previewReqRef = useRef(0);
  const skillTokenRef = useRef(0);
  const skillReqRef = useRef(0);
  const dodgeTokenRef = useRef(0);
  const passiveDodgeTokenRef = useRef(0);
  const parryTokenRef = useRef(0);
  const parryReqRef = useRef(0);
  const dodgeReqRef = useRef(0);

  // Active roll (button) movement burst.
  const dodgeTimerRef = useRef(0);
  /** Allows late clip load for the full dodge anim after impulse ends. */
  const dodgePlayGateRef = useRef(0);
  const aerialEvadeTokenRef = useRef(0);
  /** Active air-dodge session (elapsed inside the played 1.8s tail). */
  const aerialEvadeRef = useRef<{
    active: boolean;
    elapsed: number;
    duration: number;
  } | null>(null);
  /** Capsule collider sensor while intangible so projectiles pass through. */
  const capsuleSensorRef = useRef(false);
  const dodgeVelRef = useRef(new THREE.Vector3());

  // Weapon mesh pose override (slash / thrust / staff) after the mixer.
  // Charge-dash uses DASH_SLASH_POSE; light attacks use weaponAttackPoseForApi.
  const dashWeaponTimerRef = useRef(0);
  const weaponPoseProfileRef = useRef<WeaponAttackPoseProfile | null>(null);
  /** Light-attack hit window: fire knock when tip is extended (not on click). */
  const lightHitTimerRef = useRef(0);
  const lightHitArmedRef = useRef(false);
  const dashAoeArmedRef = useRef(false);
  const shieldSmashAoeRef = useRef(false);
  const weaponDashRestRef = useRef<
    Map<THREE.Object3D, { pos: THREE.Vector3; quat: THREE.Quaternion }>
  >(new Map());
  // Scratch for weapon pose world math (no per-frame alloc).
  const _dashHandW = useRef(new THREE.Vector3());
  const _dashOut = useRef(new THREE.Vector3());
  const _dashUp = useRef(new THREE.Vector3(0, 1, 0));
  const _dashFwdAxis = useRef(new THREE.Vector3(0, 0, 1));
  const _dashTargetPos = useRef(new THREE.Vector3());
  const _dashQuat = useRef(new THREE.Quaternion());
  const _dashParentQ = useRef(new THREE.Quaternion());
  const _dashLocalPos = useRef(new THREE.Vector3());
  const _weaponAim = useRef(new THREE.Vector3());

  // ── Hat-trial state ─────────────────────────────────────────────────────────
  // Resolved once per character load (in the load effect, with facing neutralized
  // so the measurement is yaw-robust): the head bone, the bone-local anchor at the
  // crown, the local quat that stands the hat upright relative to the body, the
  // head-relative base scale (auto-fit), and the bone's world scale (to convert
  // the world-unit tunables into bone-local units).
  const headBoneRef = useRef<THREE.Object3D | null>(null);
  // Live right-hand bone — published to charAnchors so VFX (blade trail, hand
  // aura) can track the real casting hand instead of a static offset.
  const handRBoneRef = useRef<THREE.Object3D | null>(null);
  const hatAnchorLocalRef = useRef(new THREE.Vector3());
  const hatRestQuatRef = useRef(new THREE.Quaternion());
  const hatBaseScaleRef = useRef(1);
  const hatBoneScaleRef = useRef(1);
  // Live attached nodes: A (anchor on bone) -> tuner (world-unit nudges) -> scaler.
  const hatAnchorRef = useRef<THREE.Group | null>(null);
  const hatTunerRef = useRef<THREE.Group | null>(null);
  const hatScalerRef = useRef<THREE.Group | null>(null);
  const hatTokenRef = useRef(-1); // last consumed worldStore.hat.token
  const hatReqRef = useRef(0); // strands in-flight hat loads on detach / reload

  // Push the current hat tunables onto the live nodes. Offsets are world units, so
  // divide by the bone's world scale to express them in the anchor's (bone-local)
  // frame. The anchor's frame matches the body (Y up, Z forward), so height/forward
  // and a Y-yaw are intuitive.
  const updateHatTransform = (): void => {
    const tuner = hatTunerRef.current;
    const scaler = hatScalerRef.current;
    if (!tuner || !scaler) return;
    const inv = 1 / (hatBoneScaleRef.current || 1);
    tuner.position.set(0, hat.height * inv, hat.forward * inv);
    tuner.rotation.set(0, hat.yaw, 0);
    scaler.scale.setScalar(hatBaseScaleRef.current * hat.scale);
  };

  // Attach / detach / retune the hat in response to worldStore.hat changes.
  const applyHat = (): void => {
    const bone = headBoneRef.current;
    if (hat.on && bone && !hatAnchorRef.current) {
      const reqId = ++hatReqRef.current;
      loadHatScene()
        .then((scene) => {
          // Superseded (toggled off / character reloaded) while loading.
          if (reqId !== hatReqRef.current || !headBoneRef.current) return;
          const anchor = new THREE.Group();
          anchor.position.copy(hatAnchorLocalRef.current);
          anchor.quaternion.copy(hatRestQuatRef.current);
          const tuner = new THREE.Group();
          const scaler = new THREE.Group();
          scaler.add(scene.clone(true));
          tuner.add(scaler);
          anchor.add(tuner);
          headBoneRef.current.add(anchor);
          hatAnchorRef.current = anchor;
          hatTunerRef.current = tuner;
          hatScalerRef.current = scaler;
          updateHatTransform();
        })
        .catch((err) => console.error("[world] hat load failed", err));
    } else if (!hat.on && hatAnchorRef.current) {
      hatReqRef.current++; // strand any pending load
      hatAnchorRef.current.parent?.remove(hatAnchorRef.current);
      hatAnchorRef.current = hatTunerRef.current = hatScalerRef.current = null;
    } else if (hat.on && hatAnchorRef.current) {
      updateHatTransform();
    }
  };

  // ── Animation channels (all routed through the director) ─────────────────────

  // HUD anim preview: loops hold until the player moves; one-shots return to
  // locomotion when they finish. Async-loaded + cached, guarded by previewReqRef.
  const startPreview = (rel: string, loop: boolean, blend = 1): void => {
    const reqId = ++previewReqRef.current;
    // Crossfade time comes from the preview singleton (the AI panel's blend
    // slider); fall back to the standard FADE when unset.
    const fade = Number.isFinite(preview.fade) ? preview.fade : FADE;
    const go = (clip: THREE.AnimationClip): void => {
      if (reqId !== previewReqRef.current) return; // superseded by a newer request
      const d = dirRef.current;
      if (!d) return;
      if (loop) d.playLoop(clip, fade, blend);
      else d.playOneShot(clip, { fade, blend });
    };
    const cached = clipCacheRef.current.get(rel);
    if (cached) {
      go(cached);
      return;
    }
    loadBakedClip(rel)
      .then((clip) => {
        clipCacheRef.current.set(rel, clip);
        go(clip);
      })
      .catch((err) => console.error("[world] preview clip load failed", rel, err));
  };

  const stopPreview = (): void => {
    previewReqRef.current++; // strand any in-flight preview load
    dirRef.current?.clearOverlay(FADE);
  };

  /**
   * Collect right-hand weapon meshes for dash pose override.
   * Includes anything under Bip001_R_Hand OR named like a melee weapon.
   */
  const collectRightWeapons = (): THREE.Object3D[] => {
    const hand = handRBoneRef.current;
    const out: THREE.Object3D[] = [];
    const root = humanoidGroupRef.current ?? hand;
    if (!root) return out;
    root.traverse((n) => {
      if (!(n instanceof THREE.Mesh || n instanceof THREE.SkinnedMesh)) return;
      if (!n.visible) return;
      if (!/weapon|sword|axe|spear|hammer|mace|dagger|scythe|blade|great/i.test(n.name))
        return;
      let p: THREE.Object3D | null = n;
      let underRight = !hand;
      while (p) {
        if (hand && p === hand) {
          underRight = true;
          break;
        }
        if (/R_Hand|R_hand|RightHand|r_hand/i.test(p.name)) {
          underRight = true;
          break;
        }
        p = p.parent;
      }
      if (underRight) out.push(n);
    });
    // Fallback: any visible melee mesh if hand hierarchy search missed (skinned attach).
    if (out.length === 0) {
      root.traverse((n) => {
        if (!(n instanceof THREE.Mesh || n instanceof THREE.SkinnedMesh)) return;
        if (!n.visible) return;
        if (/weapon|sword|axe|spear|hammer|mace|dagger/i.test(n.name)) out.push(n);
      });
    }
    return out;
  };

  /**
   * Pin right-hand weapon mesh(es) to an optimal hit direction after the mixer.
   * Profiles (slash / thrust / overhead / staff) come from weaponAttackPose.
   * Soft-lock target is blended in when aimLock > 0 for tip-on-target hits.
   */
  const beginWeaponAttackPose = (
    profile: WeaponAttackPoseProfile,
    opts?: { aoe?: boolean; duration?: number; scheduleHit?: boolean },
  ): void => {
    if (!weaponPoseActive(profile) && !opts?.aoe) return;
    restoreWeaponAttackPose();
    const weapons = collectRightWeapons();
    // Mesh-name tip axis (staff/spear often +Y) overrides profile default.
    const meshTip = weapons[0] ? tipAxisForMeshName(weapons[0].name, profile.tipAxis) : profile.tipAxis;
    const resolved: WeaponAttackPoseProfile = { ...profile, tipAxis: meshTip };
    for (const w of weapons) {
      weaponDashRestRef.current.set(w, {
        pos: w.position.clone(),
        quat: w.quaternion.clone(),
      });
    }
    weaponPoseProfileRef.current = resolved;
    dashWeaponTimerRef.current = opts?.duration ?? resolved.holdS;
    if (opts?.aoe) dashAoeArmedRef.current = true;
    if (opts?.scheduleHit !== false && resolved.hitRadius > 0) {
      lightHitArmedRef.current = true;
      lightHitTimerRef.current = weaponHitDelayS(resolved);
    }
    if (weapons.length > 0) applyWeaponAttackPoseFrame();
  };

  /** Charge-dash: long horizontal slash extend + arrival AoE (no light-hit window). */
  const beginDashWeaponPose = (duration: number = DASH_WEAPON_HOLD_S): void => {
    beginWeaponAttackPose(DASH_SLASH_POSE, { aoe: true, duration, scheduleHit: false });
  };

  const restoreWeaponAttackPose = (): void => {
    for (const [w, rest] of weaponDashRestRef.current) {
      w.position.copy(rest.pos);
      w.quaternion.copy(rest.quat);
    }
    weaponDashRestRef.current.clear();
    dashWeaponTimerRef.current = 0;
    weaponPoseProfileRef.current = null;
  };

  /** @deprecated alias — prefer restoreWeaponAttackPose */
  const restoreDashWeaponPose = restoreWeaponAttackPose;

  /**
   * Extend + angle weapon from R_Hand toward face / soft-lock / profile plane.
   * Re-applied every frame while the timer runs (after the mixer).
   */
  const applyWeaponAttackPoseFrame = (): void => {
    if (weaponDashRestRef.current.size === 0) return;
    const profile = weaponPoseProfileRef.current ?? DASH_SLASH_POSE;
    const hand = handRBoneRef.current;
    if (!hand) return;
    hand.updateWorldMatrix(true, false);
    hand.getWorldPosition(_dashHandW.current);

    const yaw = faceYawRef.current;
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);

    // Base direction: face-forward mixed with right-side (slash arc).
    const side = Math.max(0, Math.min(1, profile.sideBias));
    const fwdW = 1 - side;
    _dashOut.current.set(fx * fwdW + rx * side, 0, fz * fwdW + rz * side).normalize();

    // Soft-lock / aim: blend tip direction toward the target for better hit location.
    if (profile.aimLock > 0) {
      const lock = softLockTargetPos();
      if (lock) {
        _weaponAim.current.set(lock.x, lock.y + 1.05, lock.z).sub(_dashHandW.current);
      } else {
        resolveAimPoint(_weaponAim.current);
        _weaponAim.current.sub(_dashHandW.current);
      }
      if (_weaponAim.current.lengthSq() > 1e-4) {
        _weaponAim.current.normalize();
        // For slash, keep aim mostly horizontal; thrust/staff keep vertical component.
        if (profile.mode === "slash") _weaponAim.current.y = 0;
        if (_weaponAim.current.lengthSq() > 1e-6) {
          _weaponAim.current.normalize();
          _dashOut.current.lerp(_weaponAim.current, profile.aimLock).normalize();
        }
      }
    }

    // Mode-specific tip lift (overhead / staff bolt channel).
    if (profile.mode === "thrust") {
      _dashOut.current.y = Math.max(_dashOut.current.y, 0.05);
      _dashOut.current.normalize();
    } else if (profile.mode === "overhead") {
      _dashOut.current.y = Math.max(_dashOut.current.y, 0.35);
      _dashOut.current.normalize();
    } else if (profile.mode === "staff") {
      _dashOut.current.y = Math.max(_dashOut.current.y, 0.55);
      _dashOut.current.normalize();
    } else if (profile.mode === "slash") {
      _dashOut.current.y = 0;
      if (_dashOut.current.lengthSq() < 1e-6) _dashOut.current.set(fx, 0, fz);
      _dashOut.current.normalize();
    }

    if (_dashOut.current.lengthSq() < 1e-6) _dashOut.current.set(0, 0, 1);

    _dashTargetPos.current
      .copy(_dashHandW.current)
      .addScaledVector(_dashOut.current, profile.extendM);
    if (profile.mode === "slash") {
      // Level slash plane: keep tip Y at hand height.
      _dashTargetPos.current.y = _dashHandW.current.y;
    } else {
      _dashTargetPos.current.y += profile.tipLiftM;
    }

    // Orientation: mesh tipAxis → out direction (z default; y for staffs/spears).
    writeTipAxisVector(profile.tipAxis, _dashFwdAxis.current);
    if (_dashOut.current.distanceToSquared(_dashFwdAxis.current) > 1e-8) {
      _dashQuat.current.setFromUnitVectors(_dashFwdAxis.current, _dashOut.current);
    } else {
      _dashQuat.current.identity();
    }

    for (const [w] of weaponDashRestRef.current) {
      if (!w.parent) continue;
      w.parent.updateWorldMatrix(true, false);
      _dashLocalPos.current.copy(_dashTargetPos.current);
      w.parent.worldToLocal(_dashLocalPos.current);
      w.position.copy(_dashLocalPos.current);
      w.parent.getWorldQuaternion(_dashParentQ.current);
      w.quaternion.copy(_dashParentQ.current.invert().multiply(_dashQuat.current));
      w.updateMatrix();
    }
  };

  /** @deprecated alias */
  const applyDashWeaponPoseFrame = applyWeaponAttackPoseFrame;

  /**
   * Light-attack contact when the tip is extended (hit window).
   * Knocks nearby props; soft-lock facing already set by movement.
   */
  const fireLightAttackHit = (profile: WeaponAttackPoseProfile | null): void => {
    lightHitArmedRef.current = false;
    lightHitTimerRef.current = 0;
    const p = profile ?? weaponPoseProfileRef.current;
    if (!p || p.hitRadius <= 0) {
      pulseHitMarker();
      return;
    }
    pulseHitMarker();
    const yaw = faceYawRef.current;
    const fwdX = Math.sin(yaw);
    const fwdZ = Math.cos(yaw);
    // Hit origin near extended tip (hand + forward * extend).
    const ox = playerPos.x + fwdX * (0.55 + p.extendM * 0.65);
    const oz = playerPos.z + fwdZ * (0.55 + p.extendM * 0.65);
    const radius = p.hitRadius;
    const knock = p.hitKnock;
    for (const b of getPropBodies()) {
      try {
        const t = b.translation();
        const dx = t.x - ox;
        const dz = t.z - oz;
        const dist = Math.hypot(dx, dz);
        if (dist > radius || dist < 0.04) continue;
        const mass = b.mass() || 1;
        const fall = 1 - dist / radius;
        const len = dist || 0.0001;
        b.applyImpulse(
          {
            x: (dx / len) * knock * fall * mass + fwdX * 3.2 * fall * mass,
            y: 0.35 * knock * fall * mass,
            z: (dz / len) * knock * fall * mass + fwdZ * 3.2 * fall * mass,
          },
          true,
        );
        b.wakeUp();
      } catch {
        /* removed */
      }
    }
  };

  /**
   * Arrival AoE from charge-dash or shield smash.
   * Sword dash: horizontal slash (default radius/knock).
   * Shield smash (torch_run): high MM — wider radius + stronger knock.
   */
  const fireDashArrivalAoe = (highMm = false): void => {
    dashAoeArmedRef.current = false;
    const wasShield = highMm || shieldSmashAoeRef.current;
    shieldSmashAoeRef.current = false;
    const yaw = faceYawRef.current;
    const cx = playerPos.x;
    const cy = playerPos.y;
    const cz = playerPos.z;
    const radius = wasShield ? SHIELD_SMASH_RADIUS : 3.6;
    const knock = wasShield ? SHIELD_SMASH_KNOCK : 9.0;
    const fwdX = Math.sin(yaw);
    const fwdZ = Math.cos(yaw);
    // Slightly ahead of the body — blade reach or shield boss.
    const ox = cx + fwdX * (wasShield ? 1.05 : 0.85);
    const oz = cz + fwdZ * (wasShield ? 1.05 : 0.85);
    const crescentBoost = wasShield ? 11 : 7.5;
    const upBoost = wasShield ? 0.85 : 0.55;

    for (const b of getPropBodies()) {
      try {
        const t = b.translation();
        const dx = t.x - ox;
        const dz = t.z - oz;
        const dist = Math.hypot(dx, dz);
        if (dist > radius || dist < 0.04) continue;
        const mass = b.mass() || 1;
        const fall = 1 - dist / radius;
        const len = dist || 0.0001;
        // Radial blast from the impact origin.
        b.applyImpulse(
          {
            x: (dx / len) * knock * fall * mass,
            y: 0.45 * knock * fall * mass,
            z: (dz / len) * knock * fall * mass,
          },
          true,
        );
        // Forward cone — shield smash is a wider high-MM shove.
        const fromBodyX = t.x - cx;
        const fromBodyZ = t.z - cz;
        const bodyDist = Math.hypot(fromBodyX, fromBodyZ) || 1;
        const cone = wasShield ? Math.cos(Math.PI / 2.2) : Math.cos((Math.PI * 2) / 3);
        const dot = (fromBodyX * fwdX + fromBodyZ * fwdZ) / bodyDist;
        if (dot >= cone) {
          b.applyImpulse(
            {
              x: fwdX * crescentBoost * fall * mass + (dx / len) * 3.5 * mass,
              y: upBoost * 6 * fall * mass,
              z: fwdZ * crescentBoost * fall * mass + (dz / len) * 3.5 * mass,
            },
            true,
          );
        }
        b.wakeUp();
      } catch {
        /* body may have been removed */
      }
    }
    queueDodgeSmoke(ox, cy, oz, yaw);
    queueEarthquake(ox, wasShield ? 0.12 : 0.07, oz, wasShield ? 0.72 : 0.55);
  };

  /** Commit shield smash (torch_run): strong dash + high-MM arrival, no blade extend. */
  const beginShieldSmashDash = (): void => {
    shieldSmashAoeRef.current = true;
    dashAoeArmedRef.current = true;
    dashWeaponTimerRef.current = Math.max(dashWeaponTimerRef.current, SHIELD_SMASH_DASH_S + 0.2);
    beginMotionDash(
      motionDashRef.current,
      camState.yaw,
      MOVE_SPEED * SHIELD_SMASH_DASH_MULT * physicsTune.agilityMult,
      SHIELD_SMASH_DASH_S,
    );
  };

  // Weapon-skill cast: buffered one-shot (predictive chaining) on the live mixer.
  // Multi-phase casts (ported from the lab's hover-cast timing) play the windup clip
  // slowed by `extend` (timeScale 1/extend) and optionally chain a `followRel` strike
  // clip — buffered through the director so it fires at the windup's blend-out window
  // for a seamless cast→strike, then settles to locomotion. `extend === 1` and no
  // follow = the original instant one-shot.
  //
  // Charge / dash skills:
  //  • sword_dash_attack — blade level/extended + motion dash + slash AoE
  //  • torch_run shield smash — high-MM dash shove (no blade extend)
  const castSkill = (
    rel: string,
    blend = 1,
    extend = 1,
    followRel: string | null = null,
  ): void => {
    const reqId = ++skillReqRef.current;
    const slow = Math.max(0.1, extend);
    const shieldSmash =
      isShieldSmashSkill(skillCast.skillId, null, rel) ||
      isShieldSmashSkill(skillCast.skillId, null, followRel) ||
      rel === SHIELD_SMASH_CLIP ||
      followRel === SHIELD_SMASH_CLIP ||
      rel.includes("torch_run") ||
      (followRel?.includes("torch_run") ?? false);
    const isDashStrike =
      !shieldSmash &&
      (rel === CHARGE_SKILL_STRIKE ||
        followRel === CHARGE_SKILL_STRIKE ||
        isChargeDashSkill(skillCast.skillId));
    const chainFollow = (): void => {
      if (!followRel) return;
      const playFollow = (fc: THREE.AnimationClip): void => {
        if (reqId !== skillReqRef.current) return; // superseded by a newer cast / reload
        skillCast.followToken++;
        if (shieldSmash) beginShieldSmashDash();
        else if (followRel === CHARGE_SKILL_STRIKE || isDashStrike) {
          // Commit the lunge + level/extended weapon when the strike phase starts.
          beginMotionDash(motionDashRef.current, camState.yaw, MOVE_SPEED * 2.4, 0.48);
          beginDashWeaponPose(DASH_WEAPON_HOLD_S);
        }
        dirRef.current?.requestOneShot(fc, { fade: FADE, blend }, OverlayPriority.Skill);
        dirRef.current?.requestOneShot(fc, { fade: FADE, blend });
      };
      const fcached = clipCacheRef.current.get(followRel);
      if (fcached) {
        playFollow(fcached);
        return;
      }
      loadBakedClip(followRel)
        .then((fc) => {
          clipCacheRef.current.set(followRel, fc);
          playFollow(fc);
        })
        .catch((err) => console.error("[world] skill follow clip load failed", followRel, err));
    };
    const go = (clip: THREE.AnimationClip): void => {
      if (reqId !== skillReqRef.current) return;
      // Instant dash / smash (no windup).
      if (!followRel && shieldSmash) beginShieldSmashDash();
      else if (!followRel && (rel === CHARGE_SKILL_STRIKE || isDashStrike)) {
        beginMotionDash(motionDashRef.current, camState.yaw, MOVE_SPEED * 2.4, 0.48);
        beginDashWeaponPose(DASH_WEAPON_HOLD_S);
      }
      dirRef.current?.requestOneShot(
        clip,
        { fade: FADE, blend: shieldSmash ? Math.max(blend, 0.95) : blend, timeScale: 1 / slow },
        OverlayPriority.Skill,
      );
      dirRef.current?.requestOneShot(clip, { fade: FADE, blend, timeScale: 1 / slow });
      chainFollow();
    };
    const cached = clipCacheRef.current.get(rel);
    if (cached) {
      go(cached);
      return;
    }
    loadBakedClip(rel)
      .then((clip) => {
        clipCacheRef.current.set(rel, clip);
        go(clip);
      })
      .catch((err) => console.error("[world] skill clip load failed", rel, err));
  };

  /** Quick parry raise — shield lift, weapon hand, or arcane ward (sped-up one-shot). */
  const beginParry = (style: typeof parry.style): void => {
    setBlockLoop(false);
    cancelMotionDash(motionDashRef.current);
    cancelRootMotion(rootMotionRef.current);
    const rel = parryClipForStyle(style);
    const ts = parryTimeScale(style);
    const reqId = ++parryReqRef.current;
    fireParryVfx(style, false, playerPos);
    const go = (clip: THREE.AnimationClip): void => {
      if (reqId !== parryReqRef.current) return;
      dirRef.current?.requestOneShot(
        clip,
        { fade: 0.06, timeScale: ts, blend: 1 },
        OverlayPriority.Skill,
      );
    };
    const cached = clipCacheRef.current.get(rel);
    if (cached) {
      go(cached);
      return;
    }
    loadBakedClip(rel)
      .then((clip) => {
        clipCacheRef.current.set(rel, clip);
        go(clip);
      })
      .catch((err) => console.error("[world] parry clip load failed", rel, err));
  };

  /**
   * Air dodge (Key G): play last 1.8s of aerial_evade.
   * Avoid timeline: 0.1s enter → 1.5s invuln (pass-through) → 0.1s exit.
   * Airborne preferred; if grounded, hops into the air dodge.
   */
  const beginAerialEvade = (): void => {
    if (aerialEvadeRef.current?.active) return;
    if (shortVaultRef.current?.active) return;
    const body = bodyRef.current;
    if (!body) return;
    const lin = body.linvel();
    // Leave the ground so the evade always reads as an air dodge.
    if (wasGroundedRef.current || lin.y < 0.5) {
      body.setLinvel(
        {
          x: lin.x * 0.9,
          y: Math.max(lin.y, MOVE_SPEED * physicsTune.agilityMult * 0.55),
          z: lin.z * 0.9,
        },
        true,
      );
    }
    aerialEvadeRef.current = {
      active: true,
      elapsed: 0,
      duration: AERIAL_EVADE_TAIL_S,
    };
    setPlayerAvoid(false, 0);
    wallGrabRef.current = false;
    setClimbLoop(false);
    const rel = resolveLocoBehavior("aerial_evade") ?? AERIAL_EVADE_CLIP;
    const reqId = ++parkourReqRef.current;
    const go = (clip: THREE.AnimationClip): void => {
      if (reqId !== parkourReqRef.current) return;
      if (!aerialEvadeRef.current?.active) return;
      const startTime = Math.max(0, clip.duration - AERIAL_EVADE_TAIL_S);
      dirRef.current?.playOneShot(clip, {
        fade: 0.1,
        startTime,
        blend: 1,
      });
    };
    const cached = clipCacheRef.current.get(rel);
    if (cached) go(cached);
    else
      loadBakedClip(rel)
        .then((clip) => {
          clipCacheRef.current.set(rel, clip);
          go(clip);
        })
        .catch((err) => console.error("[world] aerial evade load failed", rel, err));
  };

  /** Advance air-dodge invuln + sensor collider (projectiles pass through). */
  const tickAerialEvade = (delta: number, body: RapierRigidBody | null): void => {
    const ae = aerialEvadeRef.current;
    if (!ae?.active) {
      if (capsuleSensorRef.current && body) {
        try {
          // Restore solid capsule when avoid ends.
          const col = body.collider(0);
          if (col) col.setSensor(false);
        } catch {
          /* collider may be gone on unload */
        }
        capsuleSensorRef.current = false;
      }
      setPlayerAvoid(false, 0);
      return;
  // Dodge: apply the movement burst + facing immediately (responsive), play the
  // directional clip when it loads. Reads camState.yaw for the world-space basis.
  const beginDodge = (dir: DodgeDir): void => {
    const yaw = camState.yaw;
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);
    let vx = 0;
    let vz = 0;
    if (dir === "f") {
      vx = fx;
      vz = fz;
    } else if (dir === "b") {
      vx = -fx;
      vz = -fz;
    } else if (dir === "l") {
      vx = -rx;
      vz = -rz;
    } else {
      vx = rx;
      vz = rz;
    }
    ae.elapsed += delta;
    const invuln = aerialEvadeIsInvulnerable(ae.elapsed);
    const blend = aerialEvadeAvoidBlend(ae.elapsed);
    setPlayerAvoid(invuln, blend);
    if (body) {
      try {
        const col = body.collider(0);
        if (col && col.isSensor() !== invuln) {
          col.setSensor(invuln);
          capsuleSensorRef.current = invuln;
        }
      } catch {
        /* ignore */
      }
    }
    if (ae.elapsed >= ae.duration) {
      aerialEvadeRef.current = null;
      setPlayerAvoid(false, 0);
      if (body && capsuleSensorRef.current) {
        try {
          const col = body.collider(0);
          if (col) col.setSensor(false);
        } catch {
          /* ignore */
        }
        capsuleSensorRef.current = false;
      }
    }
  };

  // Dodge: impulse along camera move axes (same as WASD) + directional clip.
  // Facing: ONLY snap for forward rolls. L/R/back KEEP faceYaw so left-roll stays
  // left of the body (turning into a side roll reverses L/R relative to the clip).
  // Clips: dodge_fwd 1.0s / dodge_back 1.6s / dodge_l 1.0s / dodge_r 1.0s.
  const beginDodge = (dir: DodgeDir): void => {
    if (isInCover()) exitCover(false);
    const { x: ix, z: iz } = dodgeImpulseDir(dir, camState.yaw);
    const clipDur = DODGE_CLIP_DURATION[dir] ?? 1.0;
    // Impulse window shorter than the full anim so the body settles while the
    // dodge pose finishes (back = longer travel / longer clip).
    const impulseT = Math.max(0.35, clipDur * DODGE_IMPULSE_FRAC);
    const dodgeSpeed = MOVE_SPEED * physicsTune.agilityMult;
    dodgeVelRef.current.set(ix * dodgeSpeed, 0, iz * dodgeSpeed);
    dodgeTimerRef.current = impulseT;
    dodgePlayGateRef.current = clipDur + 0.25;
    queueDodgeSmoke(playerPos.x, playerPos.y, playerPos.z, Math.atan2(ix, iz));
    cancelMotionDash(motionDashRef.current);
    cancelRootMotion(rootMotionRef.current);
    // Facing policy — see dodgeFaceYaw (no L/R/back reverse).
    faceYawRef.current = dodgeFaceYaw(dir, ix, iz, faceYawRef.current);
    faceInitRef.current = true;
    dodgeVelRef.current.set(vx * dodgeSpeed, 0, vz * dodgeSpeed);
    dodgeTimerRef.current = DODGE_TIME;
    // Face the dodge direction, except a pure backstep keeps the current facing.
    if (dir !== "b") {
      faceYawRef.current = Math.atan2(vx, vz);
      faceInitRef.current = true;
    }
    const rel = resolveRollClip(dir, DODGE_CLIPS[dir]);
    const reqId = ++dodgeReqRef.current;
    const go = (clip: THREE.AnimationClip): void => {
      if (reqId !== dodgeReqRef.current) return; // superseded by a newer dodge / reload
      // Drop only if the play gate elapsed (not the short impulse window).
      if (dodgePlayGateRef.current <= 0) return;
      dirRef.current?.playOneShot(clip, { fade: 0.08 });
    };
    const cached = clipCacheRef.current.get(rel);
    if (cached) {
      go(cached);
      return;
    }
    loadBakedClip(rel)
      .then((clip) => {
        clipCacheRef.current.set(rel, clip);
        go(clip);
      })
      .catch((err) => console.error("[world] dodge clip load failed", rel, err));
  };

  /**
   * Sprint slide (sprint + Left Alt). Entry speed from planar linvel / sprint
   * gait; slope + gravity shape duration and decel. Pose = slide_start frozen at 1s.
   */
  const beginSlide = (dx: number, dz: number, body: RapierRigidBody | null): void => {
    const lv = body?.linvel();
    const planar = lv ? Math.hypot(lv.x, lv.z) : 0;
    const sprintBase = MOVE_SPEED * SPRINT_MULT;
    const entrySpeed = Math.max(planar, moveInput.sprint ? sprintBase : MOVE_SPEED * 1.1);
    const motion = computeSlideMotion({
      entrySpeed,
      forwardGradient: groundSurface.forwardGradient,
      gravity: physicsTune.gravity,
      dirX: dx,
      dirZ: dz,
    });
    if (!motion) return;
    slideVelRef.current = { x: motion.vx, z: motion.vz };
    slideDecelRef.current = motion.decel;
    slideTimerRef.current = motion.duration;
    setSlideHeldPose(true);
  };

  /**
   * Edge-detect a short climbable lip (≤2m):
   *  1) Find vertical face at chest height
   *  2) March up the face until the wall ray clears → outer edge height
   *  3) Top-down probe inset onto the solid for walkable top + hand placement
   * Rejects faces taller than LEDGE.MAX_HEIGHT (those use wall-grab climb).
   */
  const probeShortLedge = (
    body: RapierRigidBody,
    headingYaw: number,
  ): LedgeHit | null => {
    const t = body.translation();
    const feetY = t.y - LEDGE.CAPSULE_HALF;
    const hx = Math.sin(headingYaw);
    const hz = Math.cos(headingYaw);

    const castWall = (y: number) => {
      const ray = new rapier.Ray({ x: t.x, y, z: t.z }, { x: hx, y: 0, z: hz });
      return world.castRayAndGetNormal(
        ray,
        LEDGE.WALL_RAY_LEN,
        true,
        undefined,
        undefined,
        undefined,
        body,
      );
    };

    // Base face sample near mid-torso.
    const baseY = feetY + 0.85;
    const baseHit = castWall(baseY);
    if (!baseHit || baseHit.timeOfImpact > LEDGE.WALL_DIST) return null;
    if (Math.abs(baseHit.normal.y) > LEDGE.MAX_FACE_NY) return null;
    const n = resolveWallNormal(baseHit.normal.x, baseHit.normal.z, headingYaw);
    const into = hx * -n.x + hz * -n.z;
    if (into < 0.15) return null;

    const hitX = t.x + hx * baseHit.timeOfImpact;
    const hitZ = t.z + hz * baseHit.timeOfImpact;

    // March up the face in steps until the wall disappears → lip band.
    const step = 0.12;
    let lastSolidY = baseY;
    let y = baseY + step;
    const maxY = feetY + LEDGE.MAX_HEIGHT + 0.15;
    while (y <= maxY) {
      const h = castWall(y);
      const solid =
        h &&
        h.timeOfImpact <= LEDGE.WALL_DIST + 0.12 &&
        Math.abs(h.normal.y) <= LEDGE.MAX_FACE_NY + 0.1;
      if (!solid) break;
      lastSolidY = y;
      y += step;
    }
    // Still solid at/above max → too tall for short vault (use wall-grab).
    if (y > maxY && castWall(maxY)) {
      const still = castWall(maxY);
      if (still && still.timeOfImpact <= LEDGE.WALL_DIST + 0.12) return null;
    }
    const lipY = lastSolidY + step * 0.5;
    const height = lipY - feetY;
    if (height < LEDGE.MIN_HEIGHT || height > LEDGE.MAX_HEIGHT) return null;

    // Walkable top: cast down from just above the lip, inset into the solid.
    const insetX = hitX - n.x * LEDGE.TOP_INSET;
    const insetZ = hitZ - n.z * LEDGE.TOP_INSET;
    const topStartY = lipY + LEDGE.TOP_PROBE_OVERSHOOT;
    const topRay = new rapier.Ray(
      { x: insetX, y: topStartY, z: insetZ },
      { x: 0, y: -1, z: 0 },
    );
    const topHit = world.castRayAndGetNormal(
      topRay,
      LEDGE.TOP_PROBE_OVERSHOOT + 0.9,
      true,
      undefined,
      undefined,
      undefined,
      body,
    );
    if (!topHit) return null;
    const topY = topStartY - topHit.timeOfImpact;
    // Top must sit near the marched lip (not a distant roof / floor).
    if (Math.abs(topY - lipY) > 0.55) return null;

    return buildShortLedge(feetY, hitX, hitZ, n.x, n.z, topY, topHit.normal.y);
  };

  /** Start wall_climb short vault: face wall, latch hands, haul onto stand pose. */
  const beginShortVault = (ledge: LedgeHit): void => {
    faceYawRef.current = ledge.faceYaw;
    faceInitRef.current = true;
    shortVaultRef.current = {
      active: true,
      elapsed: 0,
      duration: LEDGE.VAULT_DURATION,
      ledge,
    };
    wallGrabRef.current = false;
    setClimbLoop(false);
    setWallHangLoop(false);
    playParkourOneShot(
      resolveLocoBehavior("climb_short_ledge") ?? WALL_CLIMB_VAULT_CLIP,
      0.1,
      "wall_climb",
    );
  };

  // Play a one-shot parkour clip (front flip / mantle) immediately when cached, or
  // when it loads — but ONLY if this request is still the latest (a newer parkour
  // move bumps parkourReqRef so a slow load can't fire a stray flip later).
  const playParkourOneShot = (
    rel: string,
    fade: number,
    rootAnimKey?: string,
    onEnd?: () => void,
  ): void => {
    const reqId = ++parkourReqRef.current;
    const go = (clip: THREE.AnimationClip): void => {
      if (reqId !== parkourReqRef.current) return;
      if (rootAnimKey) {
        const entry = atlasEntryForKey(rootAnimKey);
        startRootMotion(
          rootMotionRef.current,
          entry?.rootMotion,
          faceYawRef.current,
          camState.yaw,
        );
      }
      // Always start from the beginning of the clip (e.g. front flip intro).
      dirRef.current?.playOneShot(clip, {
        fade,
        timeScale: 1,
        onEnd: () => {
          if (reqId !== parkourReqRef.current) return;
          onEnd?.();
        },
      });
  const playParkourOneShot = (rel: string, fade: number): void => {
    const reqId = ++parkourReqRef.current;
    const go = (clip: THREE.AnimationClip): void => {
      if (reqId !== parkourReqRef.current) return;
      dirRef.current?.playOneShot(clip, { fade });
    };
    const cached = clipCacheRef.current.get(rel);
    if (cached) {
      go(cached);
      return;
    }
    loadBakedClip(rel)
      .then((clip) => {
        clipCacheRef.current.set(rel, clip);
        go(clip);
      })
      .catch((err) => console.error("[world] parkour clip load failed", rel, err));
  };

  /** Airborne pose loop after double-jump flip (or free fall). Cleared on land. */
  const setAirLoop = (on: boolean): void => {
    const d = dirRef.current;
    if (!d || on === airLoopRef.current) return;
    if (on) {
      // Don't fight climb/ladder overlays.
      if (climbLoopRef.current || ladderClimbLoopRef.current || wallRunLoopRef.current) return;
      const reqId = ++parkourReqRef.current;
      const airRel =
        resolveLocoBehavior("jump_air") ??
        resolveLocoBehavior("fall") ??
        AIR_LOOP_DEFAULT;
      const go = (clip: THREE.AnimationClip): void => {
        if (reqId !== parkourReqRef.current) return;
        // Soft blend from flip into air pose.
        d.playLoop(clip, 0.18, 0.72);
        airLoopRef.current = true;
      };
      const cached = clipCacheRef.current.get(airRel);
      if (cached) go(cached);
      else
        loadBakedClip(airRel)
          .then((clip) => {
            clipCacheRef.current.set(airRel, clip);
            go(clip);
          })
          .catch((err) => console.error("[world] air loop load failed", err));
    } else {
      if (d.loopActive && airLoopRef.current) d.clearOverlay(0.12);
      airLoopRef.current = false;
    }
  };

  /**
   * Double jump (not near wall): front_flip from t=0, then blend into jump_air/fall.
   */
  const playDoubleJumpFlip = (): void => {
    setAirLoop(false);
    const flipRel =
      resolveLocoBehavior("double_jump") ??
      ANIM_BY_KEY.front_flip?.baked ??
      FLIP_CLIP_DEFAULT;
    playParkourOneShot(flipRel, 0.12, undefined, () => {
      // Still airborne after flip → hold air/fall pose until land.
      if (!wasGroundedRef.current) setAirLoop(true);
    });
  };

  // Hold a looping climb overlay while latched to a wall; cleared on release.
  const setClimbLoop = (on: boolean): void => {
  const setTerrainLoop = (
    ref: { current: boolean },
    clip: string,
    on: boolean,
    blend = 1,
  ): void => {
    const d = dirRef.current;
    if (!d || on === ref.current) return;
    if (on) {
      setWallRunLoop(false);
      setLadderClimbLoop(false);
      clearTerrainLoops(ref);
      const reqId = ++parkourReqRef.current;
      const go = (c: THREE.AnimationClip): void => {
        if (reqId !== parkourReqRef.current) return;
        d.playLoop(c, 0.12, blend);
        ref.current = true;
      };
      const cached = clipCacheRef.current.get(clip);
      if (cached) go(cached);
      else
        loadBakedClip(clip)
          .then((c) => {
            clipCacheRef.current.set(clip, c);
            go(c);
          })
          .catch((err) => console.error("[world] terrain clip load failed", clip, err));
    } else {
      parkourReqRef.current++;
      if (d.loopActive && ref.current) d.clearOverlay(0.12);
      ref.current = false;
    }
  };

  /**
   * Ladder climb: loop only the last ~0.5s of climb_ladder (good climb motion).
   * Intro 180° turn is skipped unless we mount facing the wrong way — then we
   * explicitly face the ladder (known snap) before looping the clean segment.
   */
  const setLadderClimbLoop = (on: boolean, faceWrong = false): void => {
    const d = dirRef.current;
    if (!d || on === ladderClimbLoopRef.current) return;
    if (on) {
      clearTerrainLoops(ladderClimbLoopRef as { current: boolean });
      const reqId = ++parkourReqRef.current;
      const climbRel =
        resolveLocoBehavior("climb_ladder") ??
        ANIM_BY_KEY.climb_ladder?.baked ??
        CLIMB_LOOP_DEFAULT;
      const go = (clip: THREE.AnimationClip): void => {
        if (reqId !== parkourReqRef.current) return;
        const dur = Math.max(0.2, clip.duration);
        const loopStart = Math.max(0, dur - LADDER_CLIMB_GOOD_TAIL);
        // Facing wrong: intentional face snap toward ladder, then climb loop only —
        // never play the hidden intro 180 inside the clip while mid-climb.
        void faceWrong;
        d.playLoopRange(clip, loopStart, dur, 0.12, 0.95);
        ladderClimbLoopRef.current = true;
      };
      const cached = clipCacheRef.current.get(climbRel);
      if (cached) go(cached);
      else
        loadBakedClip(climbRel)
          .then((clip) => {
            clipCacheRef.current.set(climbRel, clip);
            go(clip);
          })
          .catch((err) => console.error("[world] ladder climb clip load failed", err));
    } else {
      if (d.loopActive && ladderClimbLoopRef.current) d.clearOverlay(0.12);
      ladderClimbLoopRef.current = false;
    }
  const setClimbLoop = (on: boolean): void => {
    setTerrainLoop(climbLoopRef, WALL_CLIMB_LOOP_CLIP, on, 1);
  };

  const setLadderLoop = (on: boolean): void => {
    setTerrainLoop(ladderLoopRef, LADDER_LOOP_CLIP, on, 1);
  };

  const setWallHangLoop = (on: boolean): void =>
    setTerrainLoop(wallHangLoopRef, WALL_HANG_CLIP, on, 1);

  const setCrawlLoop = (on: boolean): void =>
    setTerrainLoop(crawlLoopRef, CRAWL_CLIP, on, 0.9);

  const setSlideLoop = (on: boolean): void =>
    setTerrainLoop(slideLoopRef, SLIDE_CLIP, on, 0.88);

  const setBlockLoop = (on: boolean): void =>
    setTerrainLoop(blockLoopRef, BLOCK_CLIP, on, 0.92);

  const clearTerrainLoops = (except?: { current: boolean }): void => {
    if (climbLoopRef.current && except !== climbLoopRef) setClimbLoop(false);
    if (ladderLoopRef.current && except !== ladderLoopRef) setLadderLoop(false);
    if (wallRunLoopRef.current && except !== wallRunLoopRef) setWallRunLoop(false);
    if (wallHangLoopRef.current && except !== wallHangLoopRef) setWallHangLoop(false);
    if (crawlLoopRef.current && except !== crawlLoopRef) setCrawlLoop(false);
    if (slideLoopRef.current && except !== slideLoopRef) setSlideLoop(false);
    if (blockLoopRef.current && except !== blockLoopRef) setBlockLoop(false);
  };

  // Wall-run loop overlay — Venom wallrun clip while gliding along a wall plane.
  const setWallRunLoop = (on: boolean): void => {
    const d = dirRef.current;
    if (!d || on === wallRunLoopRef.current) return;
    if (on) {
      setClimbLoop(false);
      const reqId = ++parkourReqRef.current;
      const cached = clipCacheRef.current.get(WALL_RUN_CLIP);
      const go = (clip: THREE.AnimationClip): void => {
        if (reqId !== parkourReqRef.current) return;
        d.playLoop(clip, 0.1, 0.85);
        wallRunLoopRef.current = true;
      };
      if (cached) go(cached);
      else
        loadBakedClip(WALL_RUN_CLIP)
          .then((clip) => {
            clipCacheRef.current.set(WALL_RUN_CLIP, clip);
            go(clip);
          })
          .catch((err) => console.error("[world] wall-run clip load failed", err));
    } else {
      parkourReqRef.current++;
      if (d.loopActive && wallRunLoopRef.current) d.clearOverlay(0.1);
      wallRunLoopRef.current = false;
    }
  };

  const bindOmniBands = (
    director: AnimationDirector,
    pack: AnimPackId,
    dir: OmniLocoDir,
    bandPick?: (band: LocoState) => string,
  ): void => {
    for (const st of LOCO_STATES) {
      const rel = bandPick
        ? bandPick(st)
        : resolveOmniLocoForWeapon(apiWeaponIdRef.current, pack, st as LocoBand, dir);
      if (rel === omniKeysRef.current[st]) continue;
      omniKeysRef.current[st] = rel;
      const cached = clipCacheRef.current.get(rel);
      if (cached) {
        director.setOmniBandClip(st, rel, cached);
        continue;
      }
      loadBakedClip(rel)
        .then((clip) => {
          clipCacheRef.current.set(rel, clip);
          if (dirRef.current === director && omniKeysRef.current[st] === rel) {
            director.setOmniBandClip(st, rel, clip);
          }
        })
        .catch((err) => console.error("[world] omni clip load failed", rel, err));
    }
  };

  const clearTerrainLoops = (except?: { current: boolean }): void => {
    if (climbLoopRef.current && except !== climbLoopRef) setClimbLoop(false);
    if (ladderClimbLoopRef.current && except !== ladderClimbLoopRef) setLadderClimbLoop(false);
    if (airLoopRef.current && except !== airLoopRef) setAirLoop(false);
    if (wallRunLoopRef.current && except !== wallRunLoopRef) setWallRunLoop(false);
    if (wallHangLoopRef.current && except !== wallHangLoopRef) setWallHangLoop(false);
    if (crawlLoopRef.current && except !== crawlLoopRef) setCrawlLoop(false);
    if (slideLoopRef.current && except !== slideLoopRef) setSlideHeldPose(false);
    if (blockLoopRef.current && except !== blockLoopRef) setBlockLoop(false);
    if (coverIdleLoopRef.current && except !== coverIdleLoopRef) {
      coverIdleLoopRef.current = false;
      coverPeekLoopRef.current = null;
      if (dirRef.current?.loopActive) dirRef.current.clearOverlay(0.1);
    }
  };

  const setTerrainLoop = (
    ref: { current: boolean },
    clip: string,
    on: boolean,
    blend = 1,
  ): void => {
    const d = dirRef.current;
    if (!d || on === ref.current) return;
    if (on) {
      clearTerrainLoops(ref);
      const reqId = ++parkourReqRef.current;
      const go = (c: THREE.AnimationClip): void => {
        if (reqId !== parkourReqRef.current) return;
        d.playLoop(c, 0.12, blend);
        ref.current = true;
      };
      const cached = clipCacheRef.current.get(clip);
      if (cached) go(cached);
      else
        loadBakedClip(clip)
          .then((c) => {
            clipCacheRef.current.set(clip, c);
            go(c);
          })
          .catch((err) => console.error("[world] terrain clip load failed", clip, err));
    } else {
      parkourReqRef.current++;
      if (d.loopActive && ref.current) d.clearOverlay(0.12);
      ref.current = false;
    }
  };

  const setWallHangLoop = (on: boolean): void =>
    setTerrainLoop(wallHangLoopRef, WALL_HANG_CLIP, on, 1);

  const setCrawlLoop = (on: boolean): void =>
    setTerrainLoop(crawlLoopRef, CRAWL_CLIP, on, 0.9);

  /** Hold complete slide clip at t≈1.0s for the physics window. */
  const setSlideHeldPose = (on: boolean): void => {
    const d = dirRef.current;
    if (!d || on === slideLoopRef.current) return;
    if (on) {
      clearTerrainLoops(slideLoopRef);
      const reqId = ++parkourReqRef.current;
      const go = (c: THREE.AnimationClip): void => {
        if (reqId !== parkourReqRef.current) return;
        d.playHeldPose(c, SLIDE_HOLD_TIME, 0.1, 0.92);
        slideLoopRef.current = true;
      };
      const cached = clipCacheRef.current.get(SLIDE_CLIP);
      if (cached) go(cached);
      else
        loadBakedClip(SLIDE_CLIP)
          .then((c) => {
            clipCacheRef.current.set(SLIDE_CLIP, c);
            go(c);
          })
          .catch((err) => console.error("[world] slide clip load failed", SLIDE_CLIP, err));
    } else {
      parkourReqRef.current++;
      if (d.loopActive && slideLoopRef.current) d.clearOverlay(0.14);
      slideLoopRef.current = false;
    }
  };

  const setBlockLoop = (on: boolean): void =>
    setTerrainLoop(blockLoopRef, BLOCK_CLIP, on, 0.92);

  const COVER_IDLE_CLIP =
    resolveLocoBehavior("crouch_idle") ?? COVER_LOCO_BAKED.crouch_idle;
  const COVER_ENTER_CLIP =
    resolveLocoBehavior("stand_to_cover") ?? COVER_LOCO_BAKED.stand_to_cover;
  const COVER_EXIT_CLIP =
    resolveLocoBehavior("cover_to_stand") ?? COVER_LOCO_BAKED.cover_to_stand;
  const COVER_PEEK_L =
    resolveLocoBehavior("cover_sneak_l") ?? COVER_LOCO_BAKED.cover_sneak_l;
  const COVER_PEEK_R =
    resolveLocoBehavior("cover_sneak_r") ?? COVER_LOCO_BAKED.cover_sneak_r;

  /** Probe nearby vertical faces (wall/fence) for cover latch. */
  const probeCoverWall = (
    body: RapierRigidBody,
  ): { nx: number; nz: number; faceYaw: number; dist: number } | null => {
    const t = body.translation();
    const origin = { x: t.x, y: t.y, z: t.z };
    // Scan 8 directions so you can latch while facing along a fence.
    const dirs = 8;
    let best: { nx: number; nz: number; faceYaw: number; dist: number } | null = null;
    for (let i = 0; i < dirs; i++) {
      const ang = (i / dirs) * Math.PI * 2;
      const dx = Math.sin(ang);
      const dz = Math.cos(ang);
      const ray = new rapier.Ray(origin, { x: dx, y: 0, z: dz });
      const hit = world.castRayAndGetNormal(
        ray,
        COVER_PROBE_LEN,
        true,
        undefined,
        undefined,
        undefined,
        body,
      );
      if (!hit || hit.timeOfImpact > COVER_WALL_DIST) continue;
      // Need a near-vertical face (wall/fence), not floor/ramp.
      if (Math.abs(hit.normal.y) > 0.4) continue;
      const n = resolveWallNormal(hit.normal.x, hit.normal.z, ang);
      // Face away from the wall (outward normal) so the BACK rests on the surface.
      const faceYaw = Math.atan2(n.x, n.z);
      if (!best || hit.timeOfImpact < best.dist) {
        best = { nx: n.x, nz: n.z, faceYaw, dist: hit.timeOfImpact };
      }
    }
    return best;
  };

  const setCoverIdleLoop = (on: boolean): void => {
    setTerrainLoop(coverIdleLoopRef, COVER_IDLE_CLIP, on, 0.95);
    if (!on) coverPeekLoopRef.current = null;
  };

  const setCoverPeek = (side: "l" | "r" | null): void => {
    const d = dirRef.current;
    if (!d) return;
    if (side === coverPeekLoopRef.current) return;
    if (side === null) {
      // Force rebind crouch_idle (may still be "looping" from a peek clip).
      coverPeekLoopRef.current = null;
      if (!isInCover()) return;
      coverIdleLoopRef.current = false;
      setCoverIdleLoop(true);
      return;
    }
    const clip = side === "l" ? COVER_PEEK_L : COVER_PEEK_R;
    coverIdleLoopRef.current = false;
    coverPeekLoopRef.current = null;
    const reqId = ++parkourReqRef.current;
    const go = (c: THREE.AnimationClip): void => {
      if (reqId !== parkourReqRef.current) return;
      if (!isInCover()) return;
      d.playLoop(c, 0.1, 0.95);
      coverPeekLoopRef.current = side;
      coverIdleLoopRef.current = true;
    };
    const cached = clipCacheRef.current.get(clip);
    if (cached) go(cached);
    else
      loadBakedClip(clip)
        .then((c) => {
          clipCacheRef.current.set(clip, c);
          go(c);
        })
        .catch((err) => console.error("[world] cover peek load failed", clip, err));
  };

  const exitCover = (playExitAnim = true): void => {
    if (!isInCover() && !coverIdleLoopRef.current) return;
    setCoverActive(false);
    setCoverPeek(null);
    setCoverIdleLoop(false);
    if (playExitAnim) {
      playParkourOneShot(
        COVER_EXIT_CLIP,
        0.1,
        "cover_to_stand",
      );
    }
  };

  const enterCover = (wall: {
    nx: number;
    nz: number;
    faceYaw: number;
    dist: number;
  }): void => {
    const body = bodyRef.current;
    setCoverActive(true, {
      nx: wall.nx,
      nz: wall.nz,
      faceYaw: wall.faceYaw,
      hasWall: true,
    });
    faceYawRef.current = wall.faceYaw;
    faceInitRef.current = true;
    // Nudge capsule gently into the wall so the back sits against the face.
    if (body) {
      const t = body.translation();
      const stick = Math.max(0, wall.dist - 0.32);
      body.setTranslation(
        {
          x: t.x - wall.nx * stick * 0.55,
          y: t.y,
          z: t.z - wall.nz * stick * 0.55,
        },
        true,
      );
      body.setLinvel({ x: 0, y: body.linvel().y, z: 0 }, true);
    }
    // Enter one-shot then hold crouch_idle (back on wall).
    playParkourOneShot(COVER_ENTER_CLIP, 0.1, "stand_to_cover", () => {
      if (isInCover()) setCoverIdleLoop(true);
    });
    setCoverIdleLoop(true);
  };

  // Force-blast: walk the registered dynamic props and push/pull those in range.
  const applyForceBlast = (mode: ForceMode): void => {
    const px = playerPos.x;
    const pz = playerPos.z;
    for (const pb of getPropBodies()) {
      const t = pb.translation();
      let dx = t.x - px;
      let dz = t.z - pz;
      const dist = Math.hypot(dx, dz);
      if (dist > FORCE_RADIUS) continue;
      const inv = dist > 1e-3 ? 1 / dist : 0;
      dx *= inv;
      dz *= inv;
      const fall = 1 - dist / FORCE_RADIUS; // linear 0..1 falloff
      const m = pb.mass() || 1; // impulse = mass * Δv ⇒ scale by mass for even feel
      if (mode === "push") {
        pb.applyImpulse(
          { x: dx * FORCE_PUSH_SPEED * fall * m, y: FORCE_PUSH_LIFT * fall * m, z: dz * FORCE_PUSH_SPEED * fall * m },
          true,
        );
      } else {
        pb.applyImpulse(
          { x: -dx * FORCE_PULL_SPEED * fall * m, y: FORCE_PULL_LIFT * fall * m, z: -dz * FORCE_PULL_SPEED * fall * m },
          true,
        );
      }
      pb.wakeUp();
    }
  };

  // Apply the anim-test loco bindings to the director: an override loads + swaps
  // that band's clip; a cleared (null) override reverts to the character default.
  // Async loads re-check the override + director identity so a stale load (binding
  // changed again, or character reloaded) can't apply the wrong clip.
  const applyLocoBindings = (): void => {
    const d = dirRef.current;
    const defs = locoDefaultsRef.current;
    if (!d || !defs) return;
    for (const st of LOCO_STATES) {
      const override = animBindings.loco[st];
      if (!override) {
        d.setLocoClip(st, defs[st]);
        continue;
      }
      const cached = clipCacheRef.current.get(override);
      if (cached) {
        d.setLocoClip(st, cached);
        continue;
      }
      loadBakedClip(override)
        .then((clip) => {
          clipCacheRef.current.set(override, clip);
          if (dirRef.current === d && animBindings.loco[st] === override) d.setLocoClip(st, clip);
        })
        .catch((err) => console.error("[world] loco bind load failed", override, err));
    }
  };

  useEffect(() => {
    let cancelled = false;
    faceInitRef.current = false; // re-snap facing (back to camera) for the reloaded character
    let localMixer: THREE.AnimationMixer | null = null;
    let localGroup: THREE.Object3D | null = null;

    (async () => {
      const asset = RACE_ASSETS[race];
      const preset = getPreset(race, presetId);
      const fallbackPack = asAnimPackId(asAnimPack(preset.animPack));
      const locoProf = locoProfileForApiWeapon(apiWeaponId, fallbackPack);
      const packId = locoProf.omniPack;
      const attackBaked =
        ANIM_BY_KEY[locoProf.attackKey]?.baked ?? locoProf.bands.idle;

      let loaded: Awaited<ReturnType<typeof loadCharacterModel>>;
      let idleClip: THREE.AnimationClip;
      let walkClip: THREE.AnimationClip;
      let runClip: THREE.AnimationClip;
      let attackClip: THREE.AnimationClip;
      let texture: THREE.Texture | null = null;

      if (prefabId && PREFAB_BY_ID[prefabId]) {
        const bakedAsset = prefabBakedAsset(prefabId);
        try {
          const baked = await loadBakedPrefab(bakedAsset.glbUrl, {
            skinTint: bakedAsset.skinTint,
          });
          loaded = baked;
          idleClip = clipFromBakedPrefab(baked, "idle");
          walkClip = clipFromBakedPrefab(baked, "walk");
          runClip = clipFromBakedPrefab(baked, "run");
          attackClip = clipFromBakedPrefab(baked, "attack");
        } catch (err) {
          console.warn("[world] baked prefab load failed, falling back to FBX", prefabId, err);
          const fb = await Promise.all([
            loadCharacterModel(asset.modelUrl),
            loadBodyTexture(asset.textureUrl),
            loadBakedClip(locoProf.bands.idle),
            loadBakedClip(locoProf.bands.walk),
            loadBakedClip(locoProf.bands.run),
            loadBakedClip(attackBaked),
          ]);
          loaded = fb[0];
          texture = fb[1];
          idleClip = fb[2];
          walkClip = fb[3];
          runClip = fb[4];
          attackClip = fb[5];
          applyGearPreset(loaded.group, preset.visibleMeshes);
          applyBodyTexture(loaded.group, texture);
        }
      } else {
        const fb = await Promise.all([
          loadCharacterModel(asset.modelUrl),
          loadBodyTexture(asset.textureUrl),
          loadBakedClip(locoProf.bands.idle),
          loadBakedClip(locoProf.bands.walk),
          loadBakedClip(locoProf.bands.run),
          loadBakedClip(attackBaked),
        ]);
        loaded = fb[0];
        texture = fb[1];
        idleClip = fb[2];
        walkClip = fb[3];
        runClip = fb[4];
        attackClip = fb[5];
        applyGearPreset(loaded.group, preset.visibleMeshes);
        applyBodyTexture(loaded.group, texture);
      }

      // Sprint shares the loadout's run clip (a distinct clone so it gets its own
      // mixer action and can't fight the run band's weight). The standalone sprint
      // upload (SPRINT_CLIP) is baked facing ~180° opposite the run clips, so at full
      // sprint weight the whole body ran backwards; reusing the run motion sped up to
      // the sprint speed keeps facing correct and cadence in step with ground speed.
      const sprintClip = runClip.clone();

      if (cancelled || !facingRef.current) {
        disposeGroup(loaded.group);
        texture?.dispose();
        return;
      }

      const mixer = loaded.mixer;
      localMixer = mixer;
      const locoDefaults: LocoClips = {
        idle: idleClip,
        walk: walkClip,
        run: runClip,
        sprint: sprintClip,
      };
      const director = new AnimationDirector(mixer, locoDefaults);
      director.setLocoTimeScale("sprint", SPRINT_MULT);
      director.primeLocomotion();
      attackClipRef.current = attackClip;
      attackComboRef.current = [];
      comboIdxRef.current = 0;
      locoDefaultsRef.current = locoDefaults;
      animPackRef.current = packId;
      omniKeysRef.current = { idle: "", walk: "", run: "", sprint: "" };
      dirRef.current = director;

      // Universal locomotion for ALL characters — navigation + adventure set
      // (climb, swim, jump, dodge, slide, harvest, dash, aerial evade, …).
      // Weapon packs only tint idle/walk/run/sprint; never replace this list.
      for (const rel of UNIVERSAL_LOCO_PRELOAD_PATHS) {
        loadBakedClip(rel)
          .then((clip) => {
            clipCacheRef.current.set(rel, clip);
          })
          .catch((err) => console.warn("[world] universal loco preload miss", rel, err));
      }
      // Finisher / jump / air attack (~2.33s race `attack`).
      {
        const fin = finisherBaked();
        loadBakedClip(fin)
          .then((clip) => {
            clipCacheRef.current.set(fin, clip);
          })
          .catch((err) => console.warn("[world] finisher preload miss", fin, err));
      }

      const primaryIdleRel = locoProf.bands.idle;
      const altRels = idleVarietyBakedForPack(packId, primaryIdleRel);
      if (altRels.length > 0) {
        Promise.all(altRels.map((rel) => loadBakedClip(rel)))
          .then((clips) => {
            if (cancelled || dirRef.current !== director) return;
            director.setIdleAlternates(clips);
          })
          .catch((err) => console.warn("[world] idle variety load failed", err));
      }

      facingRef.current.add(loaded.group);
      localGroup = loaded.group;
      humanoidGroupRef.current = loaded.group;
      // If a form is already active when this character (re)loads, keep the
      // humanoid hidden so the animal form remains the visible body.
      loaded.group.visible = useFormStore.getState().currentFormId === null;
      // Snapshot the gear preset's per-mesh visibility (the appearance baseline)
      // and apply any persisted player overrides on top of it.
      {
        const base = new Map<string, boolean>();
        loaded.group.traverse((n) => {
          const m = n as THREE.Mesh;
          if ((m.isMesh || (n as THREE.SkinnedMesh).isSkinnedMesh) && n.name)
            base.set(n.name, n.visible);
        });
        presetVisibleRef.current = base;
        applyAppearance(loaded.group);
      }
      footIkRigRef.current = new FootIkRig(loaded.group);
      handIkRigRef.current = new HandIkRig(loaded.group);

      // ── Resolve hat-trial anchor for this character (yaw-neutralized) ────────
      // Measure the head bone + mesh with body facing reset to 0 so the head
      // width (used for auto-fit scale) isn't a rotated bbox. Anchor + upright
      // quat are stored relative to the bone/body, so they stay correct once the
      // body yaws at runtime. Recompute per load since scale/head vary by race.
      {
        const fref = facingRef.current;
        const savedYaw = fref.rotation.y;
        fref.rotation.y = 0;
        fref.updateWorldMatrix(true, true);

        let headBone: THREE.Object3D | null = null;
        loaded.group.traverse((n) => {
          if ((n as THREE.Bone).isBone && n.name === "Bip001_Head") headBone = n;
        });
        if (headBone) {
          const hb = headBone as THREE.Object3D;
          const groupQuatInv = loaded.group.getWorldQuaternion(new THREE.Quaternion()).invert();
          const boneWorldQuat = hb.getWorldQuaternion(new THREE.Quaternion());
          const boneQuatInGroup = groupQuatInv.multiply(boneWorldQuat);
          const boneWorldScale = hb.getWorldScale(new THREE.Vector3()).x || 1;

          const hbox = new THREE.Box3();
          loaded.group.traverse((n) => {
            if (n instanceof THREE.SkinnedMesh && n.visible && /head/i.test(n.name)) {
              hbox.expandByObject(n);
            }
          });
          if (!hbox.isEmpty()) {
            const size = hbox.getSize(new THREE.Vector3());
            const center = hbox.getCenter(new THREE.Vector3());
            const topWorld = new THREE.Vector3(center.x, hbox.max.y, center.z);
            hatBaseScaleRef.current =
              (size.x * HAT_TARGET_WIDTH_FRAC) / (HAT_NATIVE_WIDTH * boneWorldScale);
            hatAnchorLocalRef.current.copy(hb.worldToLocal(topWorld));
            hatRestQuatRef.current.copy(boneQuatInGroup.invert());
            hatBoneScaleRef.current = boneWorldScale;
            headBoneRef.current = hb;
          }
        }

        fref.rotation.y = savedYaw;
        fref.updateWorldMatrix(true, true);
        hatTokenRef.current = -1; // force the frame loop to (re)attach against this character
      }

      // ── Publish the live hand bones for the VFX layer (charAnchors) ──────────
      // The unified Bip001 skeleton names hands identically across races, so a
      // simple name match is enough. HotHands re-parents an aura under these; the
      // frame loop writes the right-hand world position as the weapon tip.
      {
        let handR: THREE.Object3D | null = null;
        let handL: THREE.Object3D | null = null;
        let spine: THREE.Object3D | null = null;
        loaded.group.traverse((n) => {
          if (!(n as THREE.Bone).isBone) return;
          if (n.name === "Bip001_R_Hand") handR = n;
          else if (n.name === "Bip001_L_Hand") handL = n;
          else if (
            !spine &&
            (n.name === "Bip001_Spine1" ||
              n.name === "Bip001_Spine" ||
              n.name === "Bip001_Pelvis")
          ) {
            spine = n;
          }
        });
        handRBoneRef.current = handR;
        setCharBones(handL, handR, spine);
      }

      // Invisible L-bracket on off-hand: reparents shield meshes and aims face at target.
      {
        const bracket = new ShieldLBracket();
        if (bracket.bind(loaded.group)) {
          shieldBracketRef.current = bracket;
        } else {
          bracket.dispose();
          shieldBracketRef.current = null;
        }
      }

      // Honor any persisted loco bindings for this freshly-loaded character.
      applyLocoBindings();

      // Snapshot the trigger tokens so a request issued before this character
      // finished loading (or a stale token after a reload) doesn't fire spuriously.
      previewTokenRef.current = preview.token;
      dodgeTokenRef.current = dodge.token;
      skillTokenRef.current = skillCast.token;
      impulseTokenRef.current = playerImpulseReq.token;
      forceTokenRef.current = forceBlast.token;
      bindRevRef.current = animBindingsRev.token;
      dodgeTimerRef.current = 0;
      dodgePlayGateRef.current = 0;
    })().catch((err) => {
      console.error("[world] character load failed", err);
    });

    return () => {
      cancelled = true;
      // Strand all in-flight async clip loads against the old mixer.
      previewReqRef.current++;
      skillReqRef.current++;
      dodgeReqRef.current++;
      // Strand any in-flight hat load, then pull the hat OUT of the character
      // hierarchy BEFORE disposeGroup runs. The hat clone shares geometry/materials
      // with the module cache, so it must never be reached by disposeGroup's
      // traversal (that would dispose the shared GPU resources and break future
      // attaches). Removed-but-not-disposed is correct: the cache stays alive.
      hatReqRef.current++;
      hatAnchorRef.current?.parent?.remove(hatAnchorRef.current);
      headBoneRef.current = null;
      handRBoneRef.current = null;
      clearCharBones();
      hatAnchorRef.current = hatTunerRef.current = hatScalerRef.current = null;
      dirRef.current?.dispose();
      dirRef.current = null;
      footIkRigRef.current = null;
      handIkRigRef.current = null;
      shieldBracketRef.current?.dispose();
      shieldBracketRef.current = null;
      shortVaultRef.current = null;
      attackClipRef.current = null;
      attackComboRef.current = [];
      comboIdxRef.current = 0;
      localMixer?.stopAllAction();
      if (localGroup) {
        localGroup.parent?.remove(localGroup);
        disposeGroup(localGroup);
      }
      // Drop the appearance baseline + published mesh list for the old character
      // so the panel doesn't show stale parts during a race / preset swap (the
      // next load republishes against the new character).
      humanoidGroupRef.current = null;
      presetVisibleRef.current = new Map();
      useAppearanceStore.getState().publishLiveMeshes([]);
      faceInitRef.current = false;
      dodgeTimerRef.current = 0;
      dodgePlayGateRef.current = 0;
    };
  }, [race, presetId, prefabId]);

  // Hot-swap locomotion clips when the equipped API weapon changes (MM stance).
  useEffect(() => {
    const director = dirRef.current;
    const defs = locoDefaultsRef.current;
    if (!director || !defs) return;
    const preset = getPreset(race, presetId);
    const fallbackPack = asAnimPackId(asAnimPack(preset.animPack));
    const locoProf = locoProfileForApiWeapon(apiWeaponId, fallbackPack);
    animPackRef.current = locoProf.omniPack;
    let cancelled = false;
    Promise.all([
      loadBakedClip(locoProf.bands.idle),
      loadBakedClip(locoProf.bands.walk),
      loadBakedClip(locoProf.bands.run),
    ])
      .then(([idle, walk, run]) => {
        if (cancelled) return;
        const sprint = run.clone();
        const next: LocoClips = { idle, walk, run, sprint };
        locoDefaultsRef.current = next;
        director.setLocoClip("idle", idle);
        director.setLocoClip("walk", walk);
        director.setLocoClip("run", run);
        director.setLocoClip("sprint", sprint);
        attackClipRef.current = idle;
        applyLocoBindings();
        omniKeysRef.current = { idle: "", walk: "", run: "", sprint: "" };
      })
      .catch((err) => console.error("[world] weapon loco swap failed", err));
    const attackBaked = ANIM_BY_KEY[locoProf.attackKey]?.baked;
    if (attackBaked) {
      loadBakedClip(attackBaked)
        .then((clip) => {
          if (!cancelled) attackClipRef.current = clip;
        })
        .catch(() => {});
    }
    return () => {
      cancelled = true;
    };
  }, [apiWeaponId, race, presetId]);

  // Reload light-attack combo when the equipped API weapon type changes.
  useEffect(() => {
    const preset = getPreset(race, presetId);
    const comboRels = attackComboForWeapon(apiWeaponId, asAnimPack(preset.animPack));
    attackComboRef.current = [];
    comboIdxRef.current = 0;
    if (comboRels.length === 0) return;
    let cancelled = false;
    Promise.all(comboRels.map((r) => loadBakedClip(r)))
      .then((clips) => {
        if (!cancelled) attackComboRef.current = clips;
      })
      .catch((err) => console.error("[world] attack combo load failed", err));
    return () => {
      cancelled = true;
    };
  }, [apiWeaponId, race, presetId]);

  useFrame((_, delta) => {
    const d = dirRef.current;
    const body = bodyRef.current;

    // ── Hat trial: attach / detach / retune in response to HUD changes ─────────
    if (hat.token !== hatTokenRef.current) {
      hatTokenRef.current = hat.token;
      applyHat();
    }

    // ── Consume one-shot triggers (edge-detected by token) ─────────────────────
    if (d) {
      if (dodge.token !== dodgeTokenRef.current) {
        dodgeTokenRef.current = dodge.token;
        if (dodge.dir) beginDodge(dodge.dir);
      }
      if (aerialEvadeReq.token !== aerialEvadeTokenRef.current) {
        aerialEvadeTokenRef.current = aerialEvadeReq.token;
        if (isInCover()) exitCover(false);
        beginAerialEvade();
      }
      // Cover / sneak toggle (Left Ctrl) — enter near wall, exit if already covered.
      // RMB focus does not touch this channel (corner peeks with focus stay in cover).
      if (coverState.token !== coverTokenRef.current) {
        coverTokenRef.current = coverState.token;
        if (isInCover()) {
          exitCover(true);
        } else if (bodyRef.current && wasGroundedRef.current) {
          const wall = probeCoverWall(bodyRef.current);
          // Only latch when a wall/fence is in range (back-to-wall sneak).
          if (wall) enterCover(wall);
        }
      }
      // Passive dodge proc (combat miss) — play clip only, no button / impulse.
      if (passiveDodge.token !== passiveDodgeTokenRef.current) {
        passiveDodgeTokenRef.current = passiveDodge.token;
        const rel = PASSIVE_DODGE_CLIP;
        const reqId = ++dodgeReqRef.current;
        const go = (clip: THREE.AnimationClip): void => {
          if (reqId !== dodgeReqRef.current) return;
          dirRef.current?.playOneShot(clip, { fade: 0.1, blend: 0.85 });
        };
        const cached = clipCacheRef.current.get(rel);
        if (cached) go(cached);
        else
          loadBakedClip(rel)
            .then((clip) => {
              clipCacheRef.current.set(rel, clip);
              go(clip);
            })
            .catch((err) => console.error("[world] passive dodge load failed", rel, err));
      }
      if (parry.token !== parryTokenRef.current) {
        parryTokenRef.current = parry.token;
        beginParry(parry.style);
      }
      if (skillCast.token !== skillTokenRef.current) {
        skillTokenRef.current = skillCast.token;
        // Casting any skill exits cover (RMB focus does NOT).
        if (skillCast.rel && isInCover()) exitCover(true);
        if (skillCast.rel) {
          // Charge / dash skills: crouch starter → dash strike (weapon extended + AoE).
          const dashStrike = CHARGE_SKILL_STRIKE;
          const chargeStart = CHARGE_SKILL_STARTER;
          const isDash =
            skillCast.rel === dashStrike ||
            isChargeDashSkill(skillCast.skillId) ||
            skillCast.followRel === dashStrike;
          const spearGrabBaked =
            ANIM_BY_KEY.wall_grab?.baked ?? ANIM_BY_KEY.spear_grab?.baked;
          const isSpearGrab =
            skillCast.skillId?.includes("spear_grab") ||
            skillCast.skillId?.includes("wall_grab") ||
            skillCast.rel === spearGrabBaked ||
            skillCast.rel?.includes("wall_grab") ||
            skillCast.rel?.includes("Jump_From_Wall");

          if (isSpearGrab) {
            // Scorpion/Link grab-throw: anim + projectile → pull (stun) → shoulder toss.
            const hand = handRBoneRef.current;
            let hx = playerPos.x;
            let hy = playerPos.y + 1.15;
            let hz = playerPos.z;
            if (hand) {
              const wp = new THREE.Vector3();
              hand.getWorldPosition(wp);
              hx = wp.x;
              hy = wp.y;
              hz = wp.z;
            }
            beginSpearGrabThrow({
              handX: hx,
              handY: hy,
              handZ: hz,
              faceYaw: faceYawRef.current,
            });
            castSkill(skillCast.rel, skillCast.blend, skillCast.extend, skillCast.followRel);
          } else if (isDash && skillCast.rel === dashStrike && !skillCast.followRel) {
            castSkill(chargeStart, skillCast.blend, 1.12, dashStrike);
          } else if (isDash && skillCast.rel !== chargeStart && !skillCast.followRel) {
            castSkill(chargeStart, skillCast.blend, 1.12, skillCast.rel);
          } else {
            castSkill(skillCast.rel, skillCast.blend, skillCast.extend, skillCast.followRel);
          }
        }
      }
      if (heavyAttack.requested) {
        // MMB uppercut knock-up — always the uppercut clip (not a heavy combo finisher).
        heavyAttack.requested = false;
        pulseHitMarker();
        const upperKey =
          apiWeaponIdRef.current === "GUN" ? "rifle_melee" : "unarmed_uppercut";
        const upperBaked = ANIM_BY_KEY[upperKey]?.baked ?? ANIM_BY_KEY.unarmed_uppercut?.baked;
        if (upperBaked) {
          const go = (clip: THREE.AnimationClip): void => {
            d.requestOneShot(clip, { fade: FADE });
            // Launch nearby dynamic props upward (knock-up).
            for (const pb of getPropBodies()) {
              try {
                const t = pb.translation();
                const dx = t.x - playerPos.x;
                const dz = t.z - playerPos.z;
                if (Math.hypot(dx, dz) > 2.4) continue;
                const m = pb.mass() || 1;
                pb.applyImpulse({ x: dx * 0.8 * m, y: 9.5 * m, z: dz * 0.8 * m }, true);
              } catch {
                /* removed body */
              }
            }
            // Self-assist hop so the launch reads even without nearby props.
            if (body) {
              const lv = body.linvel();
              body.setLinvel({ x: lv.x, y: Math.max(lv.y, 5.2), z: lv.z }, true);
            }
          };
          const cached = clipCacheRef.current.get(upperBaked);
          if (cached) go(cached);
          else
            loadBakedClip(upperBaked)
              .then((clip) => {
                clipCacheRef.current.set(upperBaked, clip);
                if (dirRef.current === d) go(clip);
              })
              .catch((err) => console.error("[world] uppercut load failed", err));
        }
      }
      if (attack.requested) {
        attack.requested = false;
        // Hit feedback fires in the weapon hit window (tip extended), not on click.
        const combo = attackComboRef.current;
        const finisherRel = finisherBaked();
        // ~2.33s race `attack` — finisher, stunned hit, jump/air attack (blend-friendly).
        const playFinisher = (
          opts: { fade?: number; blend?: number; dive?: boolean } = {},
        ): void => {
          const fade = opts.fade ?? 0.1;
          // Soft blend lets this layer over other air poses when airborne.
          const blend = opts.blend ?? 1;
          const go = (clip: THREE.AnimationClip): void => {
            d.playOneShot(clip, { fade, blend });
            setAirLoop(false);
            if (opts.dive && bodyRef.current) {
              const lin = bodyRef.current.linvel();
              const fy = faceYawRef.current;
              bodyRef.current.setLinvel(
                {
                  x: lin.x + Math.sin(fy) * 1.8,
                  y: Math.min(lin.y, -1.2),
                  z: lin.z + Math.cos(fy) * 1.8,
                },
                true,
              );
            } else if (!isRangedApiWeapon(apiWeaponIdRef.current)) {
              beginMotionDash(motionDashRef.current, camState.yaw, MOVE_SPEED * 1.05, 0.32);
            }
          };
          const cached = clipCacheRef.current.get(finisherRel);
          if (cached) go(cached);
          else
            loadBakedClip(finisherRel)
              .then((clip) => {
                clipCacheRef.current.set(finisherRel, clip);
                if (dirRef.current === d) go(clip);
              })
              .catch((err) => console.error("[world] finisher load failed", err));
        };

        // Airborne → jump / air attack (2.33s finisher body, blends with other air atks).
        const airborne = !wasGroundedRef.current;
        if (airborne && !isRangedApiWeapon(apiWeaponIdRef.current)) {
          const lock = softLockTargetPos();
          if (lock) {
            faceYawRef.current = Math.atan2(lock.x - playerPos.x, lock.z - playerPos.z);
            faceInitRef.current = true;
          }
          // Blend under full takeover so chained air attacks crossfade cleanly.
          playFinisher({ fade: 0.12, blend: 0.92, dive: true });
        } else {
          // Grounded: stunned enemy nearby → always finisher.
          const stunFinisher =
            !isRangedApiWeapon(apiWeaponIdRef.current) &&
            isStunnedEnemyNearby(playerPos.x, playerPos.z, 3.8);
          if (stunFinisher) {
            playFinisher({ fade: 0.1, blend: 1 });
          } else {
            // Focused 1H melee: simple slash set.
            // Mage (staff/wand/tome): LMB quickcast — sped-up staffattack, no plant_seed.
            const focused1h =
              isStrafeLock() && isOneHandMeleeApi(apiWeaponIdRef.current);
            const mageQuick = isMageApiWeapon(apiWeaponIdRef.current);
            const atkOpts = mageQuick
              ? { fade: FADE, timeScale: QUICKCAST_ATTACK_TIME_SCALE }
              : { fade: FADE };
            // Pin weapon mesh tip + schedule hit when tip is extended.
            const armWeaponPose = (): void => {
              const pose = weaponAttackPoseForApi(apiWeaponIdRef.current);
              if (weaponPoseActive(pose)) {
                beginWeaponAttackPose(pose, { scheduleHit: true });
              } else if (isRangedApiWeapon(apiWeaponIdRef.current)) {
                // Ranged: hit feedback is immediate (projectile/hitscan).
                pulseHitMarker();
              } else {
                // Unarmed / no mesh: short delayed punch window.
                lightHitArmedRef.current = true;
                lightHitTimerRef.current = 0.14;
                weaponPoseProfileRef.current = {
                  ...weaponAttackPoseForApi(null),
                  hitRadius: 2.0,
                  hitKnock: 5.5,
                  hitAt: 1,
                  holdS: 0.14,
                };
              }
            };
            if (focused1h && combo.length > 0) {
              const simple = combo[0]!;
              if (d.playAttackOneShot(simple, { fade: FADE })) {
                armWeaponPose();
                beginMotionDash(motionDashRef.current, camState.yaw, MOVE_SPEED * 0.82, 0.26);
              }
            } else if (combo.length > 0) {
              // One click = one swing. Last step is the ~2.33s finisher.
              const now = performance.now();
              if (now > comboResetRef.current) comboIdxRef.current = 0;
              const maxIdx = attackChainMaxIndex(
                apiWeaponIdRef.current,
                animPackRef.current,
              );
              const idx = Math.min(comboIdxRef.current, maxIdx);
              // Prefer loaded finisher clip when on the last step.
              const isFinisherStep = idx >= maxIdx;
              if (isFinisherStep) {
                playFinisher({ fade: FADE, blend: 1 });
                armWeaponPose();
                comboIdxRef.current = 0;
                comboResetRef.current = now + COMBO_RESET_MS + 800;
              } else {
                const clip = combo[idx];
                if (clip && d.playAttackOneShot(clip, atkOpts)) {
                  comboIdxRef.current += 1;
                  comboResetRef.current = now + COMBO_RESET_MS;
                  armWeaponPose();
                  // Mage bolts stay planted; melee still gets a short lunge.
                  if (!isRangedApiWeapon(apiWeaponIdRef.current) && !mageQuick) {
                    beginMotionDash(
                      motionDashRef.current,
                      camState.yaw,
                      MOVE_SPEED * 0.82,
                      0.26,
                    );
                  }
                }
              }
            } else {
              const fallbackKey = isOneHandMeleeApi(apiWeaponIdRef.current)
                ? SIMPLE_1H_ATTACK_KEY
                : null;
              const fallbackBaked = fallbackKey
                ? ANIM_BY_KEY[fallbackKey]?.baked
                : null;
              const clip = attackClipRef.current;
              if (fallbackBaked) {
                const cached = clipCacheRef.current.get(fallbackBaked);
                const go = (c: THREE.AnimationClip): void => {
                  if (d.playAttackOneShot(c, { fade: FADE })) {
                    armWeaponPose();
                    beginMotionDash(
                      motionDashRef.current,
                      camState.yaw,
                      MOVE_SPEED * 0.82,
                      0.26,
                    );
                  }
                };
                if (cached) go(cached);
                else
                  loadBakedClip(fallbackBaked)
                    .then((c) => {
                      clipCacheRef.current.set(fallbackBaked, c);
                      if (dirRef.current === d) go(c);
                    })
                    .catch(() => {
                      if (clip && d.playAttackOneShot(clip, atkOpts)) armWeaponPose();
                    });
              } else if (clip && d.playAttackOneShot(clip, atkOpts)) {
                armWeaponPose();
                if (!isRangedApiWeapon(apiWeaponIdRef.current) && !mageQuick) {
                  beginMotionDash(
                    motionDashRef.current,
                    camState.yaw,
                    MOVE_SPEED * 0.82,
                    0.26,
                  );
                }
              }
            }
          }
        const combo = attackComboRef.current;
        if (combo.length > 0) {
          // One click = the next swing in the chain. The director buffers each so
          // rapid clicks crossfade into a real combo; pausing past the reset
          // window starts the chain over at the first swing.
          const now = performance.now();
          if (now > comboResetRef.current) comboIdxRef.current = 0;
          const clip = combo[comboIdxRef.current % combo.length];
          comboIdxRef.current = (comboIdxRef.current + 1) % combo.length;
          comboResetRef.current = now + COMBO_RESET_MS;
          d.requestOneShot(clip, { fade: FADE });
        } else {
          const clip = attackClipRef.current;
          if (clip) d.requestOneShot(clip, { fade: FADE });
        }
      }
      if (preview.token !== previewTokenRef.current) {
        previewTokenRef.current = preview.token;
        if (preview.rel) startPreview(preview.rel, preview.loop, preview.blend);
        else stopPreview();
      }
      // Anim-test loco bindings changed → re-resolve the locomotion clips.
      if (animBindingsRev.token !== bindRevRef.current) {
        bindRevRef.current = animBindingsRev.token;
        applyLocoBindings();
      }
    }

    // ── Spear grab-throw (wall_grab skill) ─────────────────────────────────────
    if (isGrabThrowActive()) {
      tickSpearGrabThrow(delta, faceYawRef.current);
    }

    // ── Vertical physics: grounded ray, jump, self-impulse, force-blast ─────────
    // Drive the Rapier world gravity from the live tunable (default "normal"
    // 9.81 m/s²) so the editor's gravity slider takes effect immediately.
    if (world.gravity.y !== -physicsTune.gravity) world.gravity.y = -physicsTune.gravity;
    let grounded = false;
    let onWall = false; // parkour: touching a climbable/runnable wall this frame
    let footIkActive = false; // plant feet only in normal grounded locomotion
    // Air dodge invuln + pass-through collider (1.5s avoid, 0.1s enter/exit).
    tickAerialEvade(delta, body);
    if (body) {
      const t0 = body.translation();
      const ray = new rapier.Ray(t0, RAY_DOWN);
      const hit = world.castRay(ray, GROUND_RAY_LEN, true, undefined, undefined, undefined, body);
      grounded = hit !== null && hit.timeOfImpact <= GROUND_DIST;
      const linY = body.linvel().y;
      if (!grounded) {
        // Track peak fall speed (downward) for land clip selection on touchdown.
        if (linY < 0) {
          peakFallSpeedRef.current = Math.max(peakFallSpeedRef.current, -linY);
        }
      }
      if (grounded) {
        wallRunBudgetRef.current = WALL_RUN_TIME;
        airJumpsUsedRef.current = 0; // refill the double-jump on landing
        if (airLoopRef.current) setAirLoop(false);
        // Air → ground: soft / hard (no damage) / hurt land one-shot.
        if (!wasGroundedRef.current) {
          const kind = landKindFromFallSpeed(peakFallSpeedRef.current);
          if (kind === "hard") {
            // Medium fall / firm impact — wall_jump_land (no fall damage).
            playParkourOneShot(
              resolveLocoBehavior("land_hard") ??
                ANIM_BY_KEY[LAND_HARD_CLIP_KEY]?.baked ??
                ANIM_BY_KEY.wall_jump_land?.baked ??
                "locomotion/jump",
              0.08,
            );
          } else if (kind === "soft") {
            playParkourOneShot(
              resolveLocoBehavior("land_normal") ??
                ANIM_BY_KEY.land_normal?.baked ??
                "uploads/locomotion/stop_walking",
              0.1,
            );
          } else if (kind === "hurt") {
            playParkourOneShot(
              resolveLocoBehavior("land_hurt") ??
                ANIM_BY_KEY.land_hurt?.baked ??
                "uploads/locomotion/Jumping_Down_1",
              0.08,
            );
          }
          peakFallSpeedRef.current = 0;
        }
      }
      wasGroundedRef.current = grounded;

      // Wall probe: cast a short horizontal ray along the facing heading. The model
      // faces its travel direction, so pressing into a wall reads as a hit; capture
      // the (flattened) surface normal for wall-grab / wall-jump / wall-run. Runs
      // whenever airborne — wall-grab/climb is core movement, not gated on the
      // parkour training toggle (which still gates the timed horizontal wall-RUN).
      if (!grounded) {
        const h = faceYawRef.current;
        const wallRay = new rapier.Ray(t0, { x: Math.sin(h), y: 0, z: Math.cos(h) });
        const wHit = world.castRayAndGetNormal(
          wallRay,
          WALL_RAY_LEN,
          true,
          undefined,
          undefined,
          undefined,
          body,
        );
        if (wHit && wHit.timeOfImpact <= WALL_DIST) {
          onWall = true;
          const n = resolveWallNormal(wHit.normal.x, wHit.normal.z, h);
          wallNormalRef.current.set(n.x, 0, n.z);
        }
      }

      // Short-vault advance only here (body chase). Start attempt runs after move
      // intent is known (needs dx/dz) so edge probe faces the approach heading.
      if (shortVaultRef.current?.active) {
        const sv = shortVaultRef.current;
        sv.elapsed += delta;
        const progress = sv.elapsed / sv.duration;
        if (progress >= 1) {
          body.setTranslation(
            { x: sv.ledge.standX, y: sv.ledge.standY, z: sv.ledge.standZ },
            true,
          );
          body.setLinvel({ x: 0, y: 0, z: 0 }, true);
          shortVaultRef.current = null;
        } else {
          const from = body.translation();
          const vel = shortVaultVelocity(
            { x: from.x, y: from.y, z: from.z },
            {
              x: sv.ledge.standX,
              y: sv.ledge.standY,
              z: sv.ledge.standZ,
            },
            progress,
            sv.duration,
          );
          body.setLinvel(vel, true);
          faceYawRef.current = sv.ledge.faceYaw;
          faceInitRef.current = true;
      if (jump.requested) {
        jump.requested = false;
        const lin = body.linvel();
        const kind = resolveJumpKind(
          grounded,
          onWall,
          airJumpsUsedRef.current,
          MAX_AIR_JUMPS,
        );
        if (kind === "ground") {
          // Jump kick = normal run speed × the live agility multiplier (default 1.5×).
          body.setLinvel({ x: lin.x, y: MOVE_SPEED * physicsTune.agilityMult, z: lin.z }, true);
        } else if (kind === "wall") {
          // Wall jump: kick away from the wall along its normal, plus a lift, and
          // turn to face the launch direction so the next wall is reachable. Releases
          // any active grab and refills the air jump so you can flip off the kick.
          const n = wallNormalRef.current;
          body.setLinvel(wallJumpVelocity(n.x, n.z, WALL_JUMP_OUT, WALL_JUMP_UP), true);
          faceYawRef.current = wallJumpFaceYaw(n.x, n.z);
          faceInitRef.current = true;
          wallGrabRef.current = false;
          setClimbLoop(false);
          setWallRunLoop(false);
          airJumpsUsedRef.current = 0;
          grabLockoutRef.current = 0.35; // don't let the kick-out instantly re-grab
        } else if (kind === "flip") {
          // Double-jump FRONT FLIP: keep horizontal momentum, add a forward kick
          // along the facing heading, set a fresh upward velocity, and play the flip.
          const flipUp = MOVE_SPEED * physicsTune.agilityMult;
          body.setLinvel(
            flipJumpVelocity(lin.x, lin.z, faceYawRef.current, FLIP_FORWARD_BOOST, flipUp),
            true,
          );
          airJumpsUsedRef.current += 1;
          playParkourOneShot(FLIP_CLIP, 0.1);
        }
      }

      if (playerImpulseReq.token !== impulseTokenRef.current) {
        impulseTokenRef.current = playerImpulseReq.token;
        body.applyImpulse({ x: playerImpulse.x, y: playerImpulse.y, z: playerImpulse.z }, true);
      }

      if (forceBlast.token !== forceTokenRef.current) {
        forceTokenRef.current = forceBlast.token;
        applyForceBlast(forceBlast.mode);
      }
    }

    // ── Movement (relative to camera yaw) ──────────────────────────────────────
    let gaitMoving = false;
    if (body) {
      const yaw = camState.yaw;
      const fx = -Math.sin(yaw);
      const fz = -Math.cos(yaw);
      const rx = Math.cos(yaw);
      const rz = -Math.sin(yaw);
      let dx = 0;
      let dz = 0;
      if (moveInput.fwd) {
        dx += fx;
        dz += fz;
      }
      if (moveInput.back) {
        dx -= fx;
        dz -= fz;
      }
      if (moveInput.right) {
        dx += rx;
        dz += rz;
      }
      if (moveInput.left) {
        dx -= rx;
        dz -= rz;
      }
      const len = Math.hypot(dx, dz);
      const moving = len > 0.0001;
      if (moving) {
        dx /= len;
        dz /= len;
      }

      // ── Short vault start (wall_climb ≤2m) — edge-detect + hand on lip ──────
      // After move intent so the wall probe faces the approach heading.
      {
        const vaulting = shortVaultRef.current?.active === true;
        const vaultHeading =
          moving
            ? Math.atan2(dx, dz)
            : faceInitRef.current
              ? faceYawRef.current
              : Math.atan2(-Math.sin(camState.yaw), -Math.cos(camState.yaw));
        if (
          !vaulting &&
          !wallGrabRef.current &&
          !getLadderVolumeAt(body.translation().x, body.translation().y, body.translation().z) &&
          shouldAttemptShortVault(
            grounded,
            moving && moveInput.fwd,
            jump.requested,
            false,
            dodgeTimerRef.current > 0 || slideTimerRef.current > 0,
          )
        ) {
          const ledge = probeShortLedge(body, vaultHeading);
          if (ledge) {
            if (jump.requested) jump.requested = false;
            beginShortVault(ledge);
          }
        }
      }

      if (jump.requested) {
        jump.requested = false;
        const jLin = body.linvel();
        if (!shortVaultRef.current?.active) {
          const kind = resolveJumpKind(
            grounded,
            onWall,
            airJumpsUsedRef.current,
            MAX_AIR_JUMPS,
          );
          if (kind === "ground") {
            body.setLinvel(
              { x: jLin.x, y: MOVE_SPEED * physicsTune.agilityMult, z: jLin.z },
              true,
            );
            playParkourOneShot(
              resolveLocoBehavior("jump_start") ??
                resolveJumpMotionForWeapon(apiWeaponIdRef.current, "start"),
              0.08,
            );
            queueEarthquake(playerPos.x, 0.03, playerPos.z, 0.42);
          } else if (kind === "wall") {
            const wn = wallNormalRef.current;
            body.setLinvel(wallJumpVelocity(wn.x, wn.z, WALL_JUMP_OUT, WALL_JUMP_UP), true);
            faceYawRef.current = wallJumpFaceYaw(wn.x, wn.z);
            faceInitRef.current = true;
            wallGrabRef.current = false;
            setClimbLoop(false);
            setWallRunLoop(false);
            airJumpsUsedRef.current = 0;
            grabLockoutRef.current = 0.35;
            playParkourOneShot(
              resolveLocoBehavior("wall_jump") ??
                ANIM_BY_KEY.wall_jump_start?.baked ??
                "uploads/locomotion/Jump_From_Wall",
              0.08,
              "wall_jump_start",
            );
          } else if (kind === "flip") {
            const flipUp = MOVE_SPEED * physicsTune.agilityMult;
            body.setLinvel(
              flipJumpVelocity(jLin.x, jLin.z, faceYawRef.current, FLIP_FORWARD_BOOST, flipUp),
              true,
            );
            airJumpsUsedRef.current += 1;
            playDoubleJumpFlip();
            queueEarthquake(playerPos.x, 0.03, playerPos.z, 0.55);
          }
        }
      }

      const dodging = dodgeTimerRef.current > 0;
      // Play-gate continues after impulse so a slow clip load can still fire once.
      if (!dodging && dodgePlayGateRef.current > 0) dodgePlayGateRef.current -= delta;
      const lin = body.linvel();
      const n = wallNormalRef.current;

      // ── Ladder climb ─────────────────────────────────────────────────────────
      // Inside a registered ladder volume the player climbs: forward ascends, back
      // descends, neither holds in place. Takes precedence over wall-grab so the
      // ladder doesn't fight the parkour latch. Walk off the top (volume ends) and
      // normal locomotion resumes.
      const tpos = body.translation();

      if (grounded) {
        const probeY = tpos.y + 0.15;
        const sampleDist = 0.75;
        const rayH = probeY + 0.55;
        const rayLen = 1.6;

        const sampleY = (ox: number, oz: number): number | null => {
          const ray = new rapier.Ray({ x: tpos.x + ox, y: rayH, z: tpos.z + oz }, RAY_DOWN);
          const hit = world.castRay(
            ray,
            rayLen,
            true,
            undefined,
            undefined,
            undefined,
            body,
          );
          return hit ? rayH - hit.timeOfImpact : null;
        };

        const gRay = new rapier.Ray({ x: tpos.x, y: probeY + 0.35, z: tpos.z }, RAY_DOWN);
        const gHit = world.castRayAndGetNormal(
          gRay,
          1.4,
          true,
          undefined,
          undefined,
          undefined,
          body,
        );
        if (gHit) {
          const curY = probeY + 0.35 - gHit.timeOfImpact;
          const fwdDx = moving ? dx : -Math.sin(camState.yaw);
          const fwdDz = moving ? dz : -Math.cos(camState.yaw);
          const rightX = fwdDz;
          const rightZ = -fwdDx;
          const aheadY = sampleY(fwdDx * sampleDist, fwdDz * sampleDist) ?? curY;
          const leftY = sampleY(-rightX * sampleDist, -rightZ * sampleDist) ?? curY;
          const rightY = sampleY(rightX * sampleDist, rightZ * sampleDist) ?? curY;
          const grads = gradientsFromSamples(curY, aheadY, leftY, rightY, sampleDist);
          setGroundSurface(
            new THREE.Vector3(gHit.normal.x, gHit.normal.y, gHit.normal.z),
            grads.forward,
            grads.lateral,
            curY,
          );
        }
      }

      const ladderVol = getLadderVolumeAt(tpos.x, tpos.y, tpos.z);
      const onLadder = ladderVol !== null;
      if (onLadderWasRef.current && !onLadder && moveInput.fwd) {
        setLadderClimbLoop(false);
        playParkourOneShot(
          resolveLocoBehavior("mantle") ?? MANTLE_CLIP_DEFAULT,
          0.12,
          "climbup_1m",
        );
      }
      // Mount ladder: if facing away, intentionally snap face toward the ladder
      // (known turn) — never let the clip's intro 180 surprise-rotate the body.
      if (onLadder && !onLadderWasRef.current && ladderVol) {
        const wantYaw = ladderFaceYaw(ladderVol, tpos.x, tpos.z);
        const faceDot =
          Math.sin(faceYawRef.current) * Math.sin(wantYaw) +
          Math.cos(faceYawRef.current) * Math.cos(wantYaw);
        const facingWrong = faceDot < 0.25;
        if (facingWrong) {
          faceYawRef.current = wantYaw;
          faceInitRef.current = true;
        }
        setLadderClimbLoop(true, facingWrong);
      } else if (!onLadder && onLadderWasRef.current) {
        setLadderClimbLoop(false);
      }
      onLadderWasRef.current = onLadder;
      const ladderVol = findLadderVolume(tpos.x, tpos.y, tpos.z);
      const onLadder = ladderVol !== null;
      if (!onLadder) ladderTopLatchRef.current = false;
      if (onLadder) wallGrabRef.current = false;

      // ── Wall grab / climb (Conan-style) ──────────────────────────────────────
      // Latch a wall in mid-air while pressing into it; once latched, W/S (or the
      // climb key) ascend/descend and no input clings. Top out → mantle over the
      // ledge. Released by a wall jump (Space) or by reaching the ground.
      const intoWall = onWall ? intoWallAmount(dx, dz, n.x, n.z) : -1;
      const climbDir = moveInput.fwd || parkour.climb ? 1 : moveInput.back ? -1 : 0;
      if (grabLockoutRef.current > 0) grabLockoutRef.current -= delta;
      const wasGrabbing = wallGrabRef.current;
      let mantled = false;
      if (grounded) {
        wallGrabRef.current = false;
      } else if (wasGrabbing) {
        if (!onWall) {
          // Wall ended: mantle over the top if we were climbing up, else just drop.
          wallGrabRef.current = false;
          if (climbDir > 0) {
            body.setLinvel(mantleVelocity(n.x, n.z, MANTLE_OUT, MANTLE_UP), true);
            playParkourOneShot(
              resolveLocoBehavior("mantle") ?? MANTLE_CLIP_DEFAULT,
              0.12,
              "climbup_1m",
            );
            playParkourOneShot(MANTLE_CLIP, 0.12);
            mantled = true;
          }
        }
      } else if (
        !onLadder &&
        !shortVaultRef.current?.active &&
        grabLockoutRef.current <= 0 &&
        parkour.climb &&
        shouldGrabWall(grounded, onWall, intoWall, GRAB_INTO_WALL_MIN)
      ) {
        // Don't re-latch during the post-wall-jump lockout, or the kick-out would be
        // overwritten by the climb velocity below (architect-flagged same-frame bug).
        // Short vaults (≤2m) own the lip; only tall faces use wall-grab.
        wallGrabRef.current = true;
        airJumpsUsedRef.current = 0; // touching a wall refills the double-jump flip
        faceYawRef.current = Math.atan2(-n.x, -n.z); // face INTO the wall
        faceInitRef.current = true;
        playParkourOneShot(WALL_LATCH_CLIP, 0.08);
      }
      const climbingWall = wallGrabRef.current;
      setClimbLoop(climbingWall);
      setLadderLoop(onLadder);

      // Left Alt while climbing / wall-hanging → kick off with wall_jump_start.
      // (Sprint+Alt on ground remains slide; Alt is not slide while latched to a wall.)
      const altEdge = modifier.alt && !altWasRef.current;
      altWasRef.current = modifier.alt;
      if (altEdge && (climbingWall || wallGrabRef.current) && !grounded) {
        const n = wallNormalRef.current;
        const lin = body.linvel();
        body.setLinvel(wallJumpVelocity(n.x, n.z, WALL_JUMP_OUT, WALL_JUMP_UP), true);
        // Keep a bit of prior vertical so the kick feels continuous.
        const kick = body.linvel();
        body.setLinvel(
          { x: kick.x, y: Math.max(kick.y, lin.y * 0.25 + WALL_JUMP_UP * 0.35), z: kick.z },
          true,
        );
        faceYawRef.current = wallJumpFaceYaw(n.x, n.z);
        faceInitRef.current = true;
        wallGrabRef.current = false;
        setClimbLoop(false);
        setWallRunLoop(false);
        setWallHangLoop(false);
        airJumpsUsedRef.current = 0;
        grabLockoutRef.current = 0.4;
        playParkourOneShot(
          resolveLocoBehavior("wall_jump") ??
            ANIM_BY_KEY.wall_jump_start?.baked ??
            "uploads/locomotion/Jump_From_Wall",
          0.08,
          "wall_jump_start",
        );
      }

      const inSwim = isPlayerInWater(tpos.x, tpos.y, tpos.z);
      const surfaceY = waterSurfaceAt(tpos.x, tpos.y + 0.35, tpos.z);
      // Entering water: dive (from move / edge) vs fall-in (from height / freefall).
      if (inSwim && !wasInSwimRef.current) {
        const fallingHard = !wasGroundedRef.current && lin.y < -2.5;
        const runEntry = moving && (moveInput.sprint || Math.hypot(lin.x, lin.z) > MOVE_SPEED * 0.85);
        if (fallingHard) {
          playParkourOneShot(
            resolveLocoBehavior("fall_in") ??
              ANIM_BY_KEY.fall_in?.baked ??
              "locomotion/fall_in",
            0.1,
            "fall_in",
          );
        } else if (runEntry) {
          playParkourOneShot(
            resolveLocoBehavior("run_to_dive_in") ??
              ANIM_BY_KEY.run_to_dive_in?.baked ??
              ANIM_BY_KEY.dive_in?.baked ??
              "locomotion/run_to_dive_in",
            0.1,
            "run_to_dive_in",
          );
        } else {
          playParkourOneShot(
            resolveLocoBehavior("dive_in") ??
              ANIM_BY_KEY.dive_in?.baked ??
              "locomotion/dive_in",
            0.1,
            "dive_in",
          );
        }
      }
      wasInSwimRef.current = inSwim;

      const swimEdge =
        inSwim &&
        grounded &&
        moving &&
        moveInput.fwd &&
        surfaceY !== null &&
        tpos.y + 0.35 >= surfaceY - 0.15;
      if (swimEdge && !swimEdgeWasRef.current) {
        playParkourOneShot(
          resolveLocoBehavior("swim_to_edge") ??
            ANIM_BY_KEY.swim_to_edge?.baked ??
            ANIM_BY_KEY.climbup_1m?.baked ??
            atlasEntryForKey("swim_to_edge")?.baked ??
            "locomotion/swim_to_edge",
          0.14,
          "swim_to_edge",
      const swimVol = findSwimVolume(tpos.x, tpos.y, tpos.z);
      const inSwim = swimVol !== null;
      const swimEdge =
        swimVol !== null &&
        detectSwimEdge(
          swimVol,
          tpos.x,
          tpos.y,
          tpos.z,
          dx,
          dz,
          grounded,
          moving,
          moveInput.fwd,
        );
      const swimPhase = classifySwimPhase(inSwim, swimEdge, moving);
      if (!inSwim) swimEdgeLatchRef.current = false;
      const sliding = slideTimerRef.current > 0;
      const wallHanging =
        parkour.enabled &&
        onWall &&
        !grounded &&
        !climbingWall &&
        !onLadder &&
        intoWall > 0.1 &&
        !parkour.climb;
      setWallHangLoop(wallHanging);

      const crawling =
        parkour.climb && grounded && moving && !onLadder && !inSwim && !climbingWall;
      setCrawlLoop(crawling);

      const wallRunning =
        parkour.enabled &&
        canWallRun(onWall, climbingWall, moving, wallRunBudgetRef.current) &&
        !inSwim;
      setWallRunLoop(wallRunning);

      const blocking =
        blockHold.active &&
        !dodging &&
        !onLadder &&
        !inSwim &&
        !climbingWall &&
        !wallRunning &&
        !wallHanging &&
        !crawling &&
        !sliding &&
        !isInCover();
      setBlockLoop(blocking);

      // ── Cover: hold back-to-wall; A/D = peek (RMB focus stays on for corners) ─
      const inCover = isInCover();
      if (inCover) {
        // Face into open space (back on wall). Focus/RMB does NOT exit cover.
        faceYawRef.current = coverState.faceYaw;
        faceInitRef.current = true;
        // Peek left/right along the wall (cover_sneak_*), or hold crouch_idle.
        const peekL = moveInput.left && !moveInput.right;
        const peekR = moveInput.right && !moveInput.left;
        if (peekL) setCoverPeek("l");
        else if (peekR) setCoverPeek("r");
        else setCoverPeek(null);
        if (body) {
          const tx = -coverState.nz;
          const tz = coverState.nx;
          const side = peekL ? -1 : peekR ? 1 : 0;
          const sneak = 1.15;
          const stick = coverState.hasWall ? 0.45 : 0;
          body.setLinvel(
            {
              x: (side !== 0 ? tx * side * sneak : 0) - coverState.nx * stick,
              y: body.linvel().y,
              z: (side !== 0 ? tz * side * sneak : 0) - coverState.nz * stick,
            },
            true,
          );
        }
      }

      const sprintBurst = grounded && moving && moveInput.sprint && !sprintWasRef.current;
      sprintWasRef.current = grounded && moving && moveInput.sprint;
      if (sprintBurst && !dodging && !sliding) {
        queueEarthquake(playerPos.x, 0.03, playerPos.z, 0.38);
      }

      if (slide.token !== slideTokenRef.current) {
        slideTokenRef.current = slide.token;
        // Sprint + Left Alt (or release request) while grounded & moving.
        if (grounded && moving && moveInput.sprint && !onLadder && !inSwim && !dodging) {
          beginSlide(dx, dz, body);
        }
      }

      if (isInCover()) {
        // Velocity applied in cover block above; no free locomotion.
        gaitMoving = false;
      } else if (shortVaultRef.current?.active) {
        // Velocity already applied in the vault advance block above.
        gaitMoving = false;
      } else if (dodging) {
        dodgeTimerRef.current -= delta;
        if (dodgePlayGateRef.current > 0) dodgePlayGateRef.current -= delta;
        body.setLinvel({ x: dodgeVelRef.current.x, y: lin.y, z: dodgeVelRef.current.z }, true);
        // Loco target idles beneath the dodge overlay; the overlay covers visuals.
        gaitMoving = false;
      } else if (onLadder) {
        // Vertical climb; small horizontal nudge lets you steer onto/off the rungs.
        // Keep facing the ladder (no silent 180 from the climb clip).
        const vol = getLadderVolumeAt(tpos.x, tpos.y, tpos.z);
        if (vol) {
          faceYawRef.current = ladderFaceYaw(vol, tpos.x, tpos.z);
          faceInitRef.current = true;
        }
        const climb = moveInput.fwd ? 1 : moveInput.back ? -1 : 0;
        body.setLinvel({ x: dx * MOVE_SPEED * 0.3, y: climb * LADDER_SPEED, z: dz * MOVE_SPEED * 0.3 }, true);
        gaitMoving = false;
        if (!ladderClimbLoopRef.current) setLadderClimbLoop(true, false);
      } else if (swimEdge) {
        body.setLinvel(
          { x: dx * MOVE_SPEED * 0.55, y: MOVE_SPEED * 0.9, z: dz * MOVE_SPEED * 0.55 },
          true,
        );
        gaitMoving = false;
      } else if (inSwim) {
        const swimSpeed = moveInput.sprint ? SWIM_SPEED * 1.35 : SWIM_SPEED;
        const buoyY = moveInput.crouch ? Math.min(lin.y, -0.8) : moving ? lin.y : Math.max(lin.y, 0.35);
        body.setLinvel({ x: dx * swimSpeed, y: buoyY, z: dz * swimSpeed }, true);
        gaitMoving = moving;
      } else if (onLadder && ladderVol) {
        const nearLadderTop = tpos.y >= ladderVol.maxY - 0.45;
        if (nearLadderTop && moveInput.fwd && !ladderTopLatchRef.current) {
          ladderTopLatchRef.current = true;
          playParkourOneShot(MANTLE_CLIP, 0.12);
          body.setLinvel(
            { x: dx * MANTLE_OUT * 0.45, y: MANTLE_UP * 0.55, z: dz * MANTLE_OUT * 0.45 },
            true,
          );
          gaitMoving = false;
        } else {
          if (!nearLadderTop) ladderTopLatchRef.current = false;
          const climb = moveInput.fwd ? 1 : moveInput.back ? -1 : 0;
          body.setLinvel(
            { x: dx * MOVE_SPEED * 0.3, y: climb * LADDER_SPEED, z: dz * MOVE_SPEED * 0.3 },
            true,
          );
          gaitMoving = false;
        }
      } else if (inSwim && swimPhase) {
        if (swimPhase === "edge") {
          const edgeVel = computeSwimVelocity(
            SWIM_CFG,
            "edge",
            {
              fwd: moveInput.fwd,
              back: moveInput.back,
              left: moveInput.left,
              right: moveInput.right,
              sprint: moveInput.sprint,
              crouch: moveInput.crouch,
            },
            dx,
            dz,
            lin.y,
            MOVE_SPEED,
          );
          body.setLinvel(edgeVel, true);
          gaitMoving = false;
          if (!swimEdgeLatchRef.current) {
            swimEdgeLatchRef.current = true;
            playParkourOneShot(SWIM_CLIP.edgeExit, 0.12);
          }
        } else {
          if (swimEdgeLatchRef.current && !swimEdge) swimEdgeLatchRef.current = false;
          const swimVel = computeSwimVelocity(
            SWIM_CFG,
            swimPhase,
            {
              fwd: moveInput.fwd,
              back: moveInput.back,
              left: moveInput.left,
              right: moveInput.right,
              sprint: moveInput.sprint,
              crouch: moveInput.crouch,
            },
            dx,
            dz,
            lin.y,
            MOVE_SPEED,
          );
          body.setLinvel(swimVel, true);
          gaitMoving = swimVel.gaitMoving;
        }
      } else if (sliding) {
        slideTimerRef.current -= delta;
        // Slope-aware friction: recompute decel slightly from live gradient + gravity.
        const slope = groundSurface.forwardGradient;
        const g = physicsTune.gravity;
        slideDecelRef.current = Math.max(
          1.2,
          Math.min(14, g * (0.55 + slope * 0.85)),
        );
        const tick = tickSlideVelocity(
          slideVelRef.current.x,
          slideVelRef.current.z,
          slideDecelRef.current,
          delta,
        );
        slideVelRef.current = { x: tick.vx, z: tick.vz };
        // Keep gravity on Y so hills/drops feel natural during the slide.
        body.setLinvel({ x: tick.vx, y: lin.y, z: tick.vz }, true);
        gaitMoving = true;
        if (tick.done || slideTimerRef.current <= 0) {
          slideTimerRef.current = 0;
          setSlideHeldPose(false);
        }
      } else if (crawling) {
        body.setLinvel({ x: dx * CRAWL_SPEED, y: lin.y, z: dz * CRAWL_SPEED }, true);
        gaitMoving = false;
      } else if (wallHanging) {
        body.setLinvel({ x: 0, y: Math.min(lin.y, -0.15), z: 0 }, true);
        gaitMoving = false;
      } else if (mantled) {
        // Mantle impulse was applied above; let it carry over the ledge this frame.
        gaitMoving = false;
      } else if (climbingWall) {
        // Climb: ascend / descend / cling on the wall while gently pressing into it
        // (along -normal) so the capsule stays attached. Horizontal steering is off.
        body.setLinvel(wallGrabVelocity(n.x, n.z, climbDir, CLIMB_SPEED, CLIMB_STICK), true);
        gaitMoving = false;
      } else if (wallRunning) {
        // Wall run: glide along the wall plane (strip the into-wall component) with
        // a held upward lift that counters gravity for a limited budget.
        wallRunBudgetRef.current -= delta;
        const speed = moveInput.sprint ? MOVE_SPEED * SPRINT_MULT : MOVE_SPEED;
        body.setLinvel(wallRunVelocity(dx, dz, n.x, n.z, speed, lin.y, WALL_RUN_LIFT), true);
        gaitMoving = true;
      } else {
        const speed = moving && moveInput.sprint ? MOVE_SPEED * SPRINT_MULT : MOVE_SPEED;
        const crouchMult = moveInput.crouch && !moveInput.sprint ? 0.55 : 1;
        const slopeMult = moving ? slopeSpeedMult(groundSurface.forwardGradient) : 1;
        const n = groundSurface.normal;
        let mx = dx;
        let mz = dz;
        if (grounded && n.y < 0.995 && moving) {
          const proj = projectOntoGround(dx, dz, n.x, n.y, n.z);
          const plen = Math.hypot(proj.x, proj.z);
          if (plen > 0.001) {
            mx = proj.x / plen;
            mz = proj.z / plen;
          }
        }
        const v = speed * crouchMult * slopeMult;
        body.setLinvel({ x: mx * v, y: lin.y, z: mz * v }, true);
        gaitMoving = moving;
      }

      // Foot planting only in plain grounded locomotion — never mid-jump/dodge/climb/
      // ladder/wall-run/mantle (those drive their own poses and would fight the IK).
      const shortVaultActive = shortVaultRef.current?.active === true;
      footIkActive =
        grounded &&
        !dodging &&
        !onLadder &&
        !inSwim &&
        !crawling &&
        !wallHanging &&
        !mantled &&
        !climbingWall &&
        !wallRunning &&
        !sliding &&
        !shortVaultActive;

      let terrainMode: TerrainLocoMode = "ground";
      if (swimPhase === "edge") terrainMode = "swim_edge";
      else if (inSwim) terrainMode = "swim";
      else if (onLadder) terrainMode = "ladder";
      else if (shortVaultActive || climbingWall) terrainMode = "wall_climb";
      else if (wallHanging) terrainMode = "wall_hang";
      else if (wallRunning) terrainMode = "wall_run";
      else if (sliding) terrainMode = "slide";
      else if (isInCover()) terrainMode = "cover";
      else if (crawling) terrainMode = "crawl";
      else if (moveInput.crouch && grounded) terrainMode = "crouch";
      else if (blockHold.active && grounded) terrainMode = "cover";
      else if (footIkActive && moving) {
        const grad = groundSurface.forwardGradient;
        if (grad > 0.06) terrainMode = "stairs_up";
        else if (grad < -0.06) terrainMode = "stairs_down";
        else {
          const yDelta = tpos.y - prevPlayerYRef.current;
          stairTrendRef.current = stairTrendRef.current * 0.82 + yDelta * 10;
          if (stairTrendRef.current > 0.02) terrainMode = "stairs_up";
          else if (stairTrendRef.current < -0.02) terrainMode = "stairs_down";
        }
      }
      prevPlayerYRef.current = tpos.y;

      terrainDriveRef.current = {
        useOmni:
          !climbingWall &&
          !shortVaultActive &&
          !onLadder &&
          !crawling &&
          !wallHanging &&
          swimPhase !== "edge" &&
          terrainMode !== "slide" &&
          (moving || aim.rmb || inSwim || softLock.active),
        inSwim,
        swimPhase,
        terrainMode,
        dx,
        dz,
        gaitMoving,
      };

      if (facingRef.current) {
        // The model rests facing +Z (toward the default camera — correct for the
        // lab). In the world we want its BACK to the camera at rest: face the
        // movement heading while moving, else camera-forward (away from camera).
        if (dodging || climbingWall || wallHanging || shortVaultActive || isInCover()) {
          // Dodge / climb / cover keep locked facing (cover = back on wall).
          // Climb clip is baked ~180° off — counter while climbing only.
          const climbFix =
            (climbingWall || wallHanging) && !dodging && !shortVaultActive && !isInCover()
              ? CLIMB_FACE_OFFSET
              : 0;
          facingRef.current.rotation.y =
            faceYawRef.current + MODEL_FORWARD_OFFSET + climbFix;
        } else {
          const camFwdYaw = Math.atan2(-Math.sin(yaw), -Math.cos(yaw));
          const lockPos = softLock.active ? softLockTargetPos() : null;
          const strafeLock = isStrafeLock();
          // Camera-relative lateral vs forward (unfocused pure A/D → real strafes).
          const cfx = -Math.sin(yaw);
          const cfz = -Math.cos(yaw);
          const crx = Math.cos(yaw);
          const crz = -Math.sin(yaw);
          const moveFwd = dx * cfx + dz * cfz;
          const moveSide = dx * crx + dz * crz;
          const pureLateral =
            moving &&
            !strafeLock &&
            Math.abs(moveSide) > 0.35 &&
            Math.abs(moveSide) >= Math.abs(moveFwd) * 1.15;
          // Hard focus: body locks to camera/target.
          // Unfocused pure A/D: keep camera-forward so strafe clips play (not face-turn).
          // Unfocused forward/diagonal: face travel heading.
          let targetYaw =
            moving && !strafeLock && !sliding && !pureLateral
              ? Math.atan2(dx, dz)
              : camFwdYaw;
          if (lockPos && !pureLateral) {
          // Strafe/focus (RMB held): keep the body locked to camera-forward even
          // while moving, so A/D read as true strafes and S as a backstep. Free
          // movement otherwise turns the body to face its travel heading.
          let targetYaw = moving && !aim.rmb && !sliding ? Math.atan2(dx, dz) : camFwdYaw;
          if (lockPos) {
            const lockYaw = Math.atan2(lockPos.x - playerPos.x, lockPos.z - playerPos.z);
            const assist = aim.rmb ? 0.92 : moving ? 0.72 : 0.5;
            targetYaw = lockYaw * assist + targetYaw * (1 - assist);
          }
          if (!faceInitRef.current) {
            // Snap on the first frame (and after a reload) so the character starts
            // already facing away from the camera instead of spinning 180° from 0.
            faceYawRef.current = targetYaw;
            faceInitRef.current = true;
          } else {
            // Exponential smoothing gives a clean settle near the target, but on
            // its own its angular velocity scales with the heading error — so a
            // sprint reversal whips around. Cap the per-frame step at a speed-aware
            // max angular velocity (framerate-independent): walk stays snappy, but
            // a large heading change at sprint blends over a readable arc with no
            // overshoot (the step is always clamped toward the target).
            const d = shortestAngle(faceYawRef.current, targetYaw);
            let step = d * (1 - Math.exp(-FACE_TURN_RATE * delta));
            const maxStep =
              (moveInput.sprint ? FACE_TURN_MAX_SPRINT : FACE_TURN_MAX_BASE) * delta;
            if (step > maxStep) step = maxStep;
            else if (step < -maxStep) step = -maxStep;
            faceYawRef.current += step;
          }
          facingRef.current.rotation.y = faceYawRef.current + MODEL_FORWARD_OFFSET;
        }
        if (grounded && !climbingWall && !onLadder && !dodging) {
          const tilt = slopeBodyTilt(
            groundSurface.forwardGradient,
            groundSurface.lateralGradient,
          );
          const lerp = 1 - Math.exp(-10 * delta);
          facingRef.current.rotation.x += (tilt.pitch - facingRef.current.rotation.x) * lerp;
          facingRef.current.rotation.z += (tilt.roll - facingRef.current.rotation.z) * lerp;
        } else {
          const lerp = 1 - Math.exp(-12 * delta);
          facingRef.current.rotation.x *= 1 - lerp;
          facingRef.current.rotation.z *= 1 - lerp;
        }
      }

      const dash = tickMotionDash(motionDashRef.current, delta);
      const root = tickRootMotion(rootMotionRef.current, delta);
      if (dash || root) {
        const lv = body.linvel();
        body.setLinvel(
          {
            x: lv.x + (dash?.x ?? 0) + (root?.x ?? 0),
            y: lv.y + (root?.y ?? 0),
            z: lv.z + (dash?.z ?? 0) + (root?.z ?? 0),
          },
          true,
        );
      }
      // Light-attack hit window — damage when tip is extended, not on click.
      if (lightHitArmedRef.current && lightHitTimerRef.current > 0) {
        lightHitTimerRef.current -= delta;
        if (lightHitTimerRef.current <= 0) {
          fireLightAttackHit(weaponPoseProfileRef.current);
        }
      }
      // Charge-dash / shield-smash hold window + arrival AoE when the lunge ends.
      if (dashWeaponTimerRef.current > 0) {
        dashWeaponTimerRef.current -= delta;
        if (dashWeaponTimerRef.current <= 0) {
          const highMm = shieldSmashAoeRef.current;
          restoreDashWeaponPose();
          if (dashAoeArmedRef.current) fireDashArrivalAoe(highMm);
        }
      } else if (dashAoeArmedRef.current && !motionDashRef.current.active) {
        // Lunge finished before the pose timer — fire AoE on arrival.
        const highMm = shieldSmashAoeRef.current;
        fireDashArrivalAoe(highMm);
        restoreDashWeaponPose();
      }

      const t = body.translation();
      playerPos.set(t.x, t.y, t.z);
    }

    // ── Drive the director ─────────────────────────────────────────────────────
    if (d) {
      const td = terrainDriveRef.current;
      // Walking away from a held looping preview returns to locomotion (intuitive).
      if (d.loopActive && td.gaitMoving) stopPreview();
      d.setOmniEnabled(td.useOmni);
      if (td.useOmni) {
        const face = faceYawRef.current;
        const lx = td.dx * Math.cos(face) - td.dz * Math.sin(face);
        const lz = td.dx * Math.sin(face) + td.dz * Math.cos(face);
        // Sprint always faces the travel heading (body turns via faceYawRef).
        // FACE_TURN_MAX_SPRINT slows that turn, so local move intent lags and
        // classifyOmniDir would briefly pick back/strafe — moonwalk + spin.
        // Keep sprint on the forward-arc clip; swim stays forward as before.
        const omniDir =
          td.inSwim || (moveInput.sprint && td.gaitMoving && !isStrafeLock())
            ? "forward"
            : classifyOmniDir(lx, lz);
        omniDirRef.current = omniDir;

        /** Unfocused L/R: walk (~1s) vs run (~0.7s) strafe clips. */
        const unfocusedStrafe = (side: "left" | "right", band: LocoBand): string => {
          if (band === "walk" || band === "idle") {
            return side === "left"
              ? (ANIM_BY_KEY.strafe_left_walk?.baked ?? "locomotion/left strafe walking")
              : (ANIM_BY_KEY.strafe_right_walk?.baked ?? "locomotion/right strafe walking");
          }
          return side === "left"
            ? (ANIM_BY_KEY.strafe_left?.baked ?? "locomotion/left strafe")
            : (ANIM_BY_KEY.strafe_right?.baked ?? "locomotion/right strafe");
        };

        const terrainPick = (st: LocoState): string => {
          const band = st as LocoBand;
          const modeBand = terrainBandBaked(td.terrainMode, band);
          if (modeBand) return modeBand;
          if (td.inSwim && td.swimPhase) {
            return swimBandForPhase(
              td.swimPhase,
              band,
              td.gaitMoving,
              moveInput.sprint,
            );
          }
          // NOT in focus: left/right use dedicated strafe walk/run clips.
          if (!isStrafeLock() && band !== "sprint") {
            if (omniDir === "left" || omniDir === "forward-left" || omniDir === "backward-left") {
              return unfocusedStrafe("left", band);
            }
            if (omniDir === "right" || omniDir === "forward-right" || omniDir === "backward-right") {
              return unfocusedStrafe("right", band);
            }
          }
          // Focus on: face stays on target.
          // Forward = ascend_stairs (combat advance). Back = gs_run (walk-back).
          if (isStrafeLock() && band !== "sprint") {
            if (omniDir === "backward" || omniDir === "backward-left" || omniDir === "backward-right") {
              const focusBack =
                ANIM_BY_KEY.gs_run?.baked ??
                ANIM_BY_KEY.focus_walk_back?.baked ??
                "sword/great sword run";
              return focusBack;
            }
            if (
              omniDir === "forward" ||
              omniDir === "forward-left" ||
              omniDir === "forward-right"
            ) {
              const focusFwd =
                ANIM_BY_KEY.ascend_stairs?.baked ??
                ANIM_BY_KEY.focus_advance?.baked ??
                "uploads_2026_06/locomotion/descending stairs";
              return focusFwd;
            }
            // Focus L/R still use the same strafe set (walk/run tiers).
            if (omniDir === "left") return unfocusedStrafe("left", band);
            if (omniDir === "right") return unfocusedStrafe("right", band);
          if (aim.rmb && band !== "sprint") {
            const aimKey =
              omniDir === "backward"
                ? "aim_strafe_b"
                : omniDir === "left"
                  ? "aim_strafe_l"
                  : omniDir === "right"
                    ? "aim_strafe_r"
                    : "bow_aim_walk_fwd";
            const aimPath = ANIM_BY_KEY[aimKey]?.baked;
            if (aimPath) return aimPath;
          }
          return resolveOmniLocoForWeapon(
            apiWeaponIdRef.current,
            animPackRef.current,
            band,
            omniDir,
          );
        };
        bindOmniBands(d, animPackRef.current, omniDir, terrainPick);
      }
      d.setGaitTarget(td.gaitMoving, moveInput.sprint);
      d.setIdleVarietyPaused(
        d.busy || d.loopActive || td.gaitMoving || moveInput.sprint,
      );
      d.update(delta);
    }

    // ── Foot IK ────────────────────────────────────────────────────────────────
    // Plant the feet AFTER the mixer poses the skeleton this frame. The ground ray
    // reuses the physics world but excludes the player's own body, and queries the
    // EXACT same colliders movement uses — IK reads collision, never alters it.
    const rig = footIkRigRef.current;
    if (rig && body) {
      const groundRay: GroundRay = (x, y, z) => {
        const oy = y + FOOT_IK.rayUp;
        const ray = new rapier.Ray({ x, y: oy, z }, RAY_DOWN);
        const hit = world.castRay(
          ray,
          FOOT_IK.rayUp + FOOT_IK.rayDown,
          true,
          undefined,
          undefined,
          undefined,
          body,
        );
        return hit ? oy - hit.timeOfImpact : null;
      };
      rig.apply(groundRay, footIkActive, delta, footIkTune);
    }

    // ── Hand IK (short vault): plant palms on the edge-detected top lip ───────
    const handRig = handIkRigRef.current;
    const sv = shortVaultRef.current;
    if (handRig) {
      if (sv?.active) {
        const progress = sv.elapsed / sv.duration;
        const w = handIkWeightForVault(progress);
        handRig.apply(sv.ledge.handL, sv.ledge.handR, w, delta);
      } else {
        handRig.apply(null, null, 0, delta);
      }
    }

    // ── Clash blink + anime squash on the live character ───────────────────────
    const clashNow = performance.now();
    const playerBlink = isPlayerClashBlink(clashNow);
    const clashPulse = clashBlinkPulse("player", clashNow);
    if (facingRef.current) {
      const sq = 1 - clashPulse;
      const st = 1 + clashPulse * 0.55;
      facingRef.current.scale.set(st, sq, st);
    }
    const hg = humanoidGroupRef.current;
    if (hg) {
      hg.traverse((node) => {
        if (!(node instanceof THREE.Mesh)) return;
        const mat = node.material;
        if (!(mat instanceof THREE.MeshStandardMaterial)) return;
        if (playerBlink) {
          const flicker = Math.sin(clashNow * 0.045) > 0 ? 1 : 0.3;
          mat.emissive.setHex(0xffcc66);
          mat.emissiveIntensity = 0.55 * flicker;
        } else if (mat.emissiveIntensity > 0.01) {
          mat.emissive.setHex(0x000000);
          mat.emissiveIntensity = 0;
        }
      });
    }

    // ── Weapon mesh pose (slash / thrust / staff tip) after the mixer ────────
    // Pins right-hand weapons toward face / soft-lock for better hit locations.
    if (dashWeaponTimerRef.current > 0 && weaponDashRestRef.current.size > 0) {
      applyWeaponAttackPoseFrame();
    }

    // ── Shield L-bracket: aim off-hand shield face toward target on the bone ───
    // After mixer + hand pose; bracket follows L_Hand and rotates toward soft-lock
    // / aim point so the shield is held on the bone toward the threat.
    {
      const sb = shieldBracketRef.current;
      if (sb?.valid) {
        const lock = softLockTargetPos();
        if (lock) {
          _shieldAim.current.set(lock.x, lock.y + 1.05, lock.z);
          sb.apply({ target: _shieldAim.current, faceYaw: faceYawRef.current }, delta);
        } else {
          resolveAimPoint(_shieldAim.current);
          sb.apply({ target: _shieldAim.current, faceYaw: faceYawRef.current }, delta);
        }
      }
    }

    // ── Publish the live weapon-tip (casting hand) for the VFX layer ────────────
    // Done AFTER the mixer + foot IK + weapon pose so blade trail tracks the tip.
    const hr = handRBoneRef.current;
    if (hr) {
      hr.updateWorldMatrix(true, false);
      if (dashWeaponTimerRef.current > 0 && weaponPoseProfileRef.current) {
        // Tip ≈ extended end along the active pose direction.
        const prof = weaponPoseProfileRef.current;
        hr.getWorldPosition(charAnchors.tip);
        charAnchors.tip.addScaledVector(_dashOut.current, prof.extendM);
        if (prof.mode !== "slash") charAnchors.tip.y += prof.tipLiftM;
      } else {
        hr.getWorldPosition(charAnchors.tip);
      }
      charAnchors.tipReady = true;
    }
  });

  // Hide the humanoid mesh while an animal form is active; restore it on revert.
  // Visual-only — the Rapier capsule, movement and facing are unchanged, so the
  // animal form moves and turns exactly as the humanoid did.
  useEffect(() => {
    const g = humanoidGroupRef.current;
    if (g) g.visible = currentFormId === null;
  }, [currentFormId]);

  // Re-apply appearance overrides whenever the player edits them in the panel.
  // Re-bind shield L-bracket if shield meshes are shown/hidden.
  useEffect(() => {
    applyAppearance();
    const g = humanoidGroupRef.current;
    if (!g) return;
    shieldBracketRef.current?.dispose();
    const bracket = new ShieldLBracket();
    if (bracket.bind(g)) shieldBracketRef.current = bracket;
    else {
      bracket.dispose();
      shieldBracketRef.current = null;
    }
  }, [appearanceRev, applyAppearance]);

  return (
    <RigidBody
      ref={bodyRef}
      type="dynamic"
      colliders={false}
      lockRotations
      canSleep={false}
      position={[0, 2, 0]}
    >
      <CapsuleCollider args={[0.6, 0.4]} />
      <group position={[0, -1, 0]}>
        <group ref={facingRef}>
          {/* Worge animal form: mounts in place of the humanoid (which is hidden
              above) and follows the same facing group, so it moves identically. */}
          {currentFormId && <AnimalFormLayer formId={currentFormId} />}
        </group>
      </group>
    </RigidBody>
  );
}
