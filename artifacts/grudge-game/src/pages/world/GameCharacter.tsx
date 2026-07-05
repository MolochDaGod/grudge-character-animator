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
  getPreset,
  loadBakedClip,
  bakedLocoBandRel,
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
  classifyOmniDir,
  forwardMotionBandsForWeapon,
  locoProfileForApiWeapon,
  resolveJumpMotionForWeapon,
  resolveOmniLocoBaked,
  resolveOmniLocoForWeapon,
  ROLL_BAKED_DEFAULTS,
  terrainBandBaked,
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
  TRAVERSAL_PRELOAD_PATHS,
  isRangedApiWeapon,
} from "@workspace/game-content";
import {
  attack,
  isStrafeLock,
  pulseHitMarker,
  blockHold,
  camState,
  dodge,
  footIkTune,
  forceBlast,
  getPropBodies,
  hat,
  heavyAttack,
  isInsideLadder,
  isPlayerInWater,
  jump,
  waterSurfaceAt,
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
import {
  animBindings,
  animBindingsRev,
  resolveLocoBehavior,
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
  cancelRootMotion,
  createRootMotionSession,
  startRootMotion,
  tickRootMotion,
  type RootMotionSession,
} from "./rootMotionDriver";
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
import { inferWeaponTypeId } from "@/lib/equipmentSlots";
import { usePanelStore } from "@/state/panelStore";
import { parryClipForStyle, parryTimeScale } from "@workspace/game-content";
import { clashBlinkPulse, fireParryVfx, isPlayerClashBlink, parry } from "./parryStore";
import { queueEarthquake } from "./vfx/EarthquakeBurst";
import { queueDodgeSmoke } from "./vfx/DodgeSmokeVfx";
import { attackChainMaxIndex, attackComboForWeapon } from "./worldSkills";
import { useFormStore } from "./formStore";
import { AnimalFormLayer } from "./AnimalFormLayer";
import { useAppearanceStore, type LiveMesh } from "./appearanceStore";

const MOVE_SPEED = 3.4; // units/s (run)
const SPRINT_MULT = 1.75; // Shift-held sprint multiplier
const LADDER_SPEED = 3.0; // units/s vertical climb on a ladder volume
const SWIM_SPEED = 2.6; // units/s horizontal swim in water volumes
const CRAWL_SPEED = 1.6; // units/s low crawl (parkour.climb + move on ground)
const WALL_HANG_CLIP = TRAVERSAL_DEFAULTS.wall_hang;
const CRAWL_CLIP = TRAVERSAL_DEFAULTS.crawl;
const FACE_TURN_RATE = 12; // body turn smoothing (1/s); frame-rate independent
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




// Dodge/evade: a brief physics impulse + a directional roll clip. The clips are
// baked rotation-only (no XZ root motion), so the lateral travel comes entirely
// from the impulse below; the clip just sells the move. The burst SPEED is
// derived live from MOVE_SPEED × physicsTune.agilityMult (see beginDodge) so the
// world physics editor can tune jump/dash/roll/dodge force in play mode.
const DODGE_TIME = 0.4; // seconds the burst is applied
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

// Double-jump front flip + wall-grab/climb (Conan-style) baked clips. The flip is
// a one-shot overlay; the climb plays a held loop while latched; topping out a wall
// mantles with a brief climb-to-top one-shot. All three exist as baked rotation-only
// Bip001 clips; the physics (velocity solves) live in parkourMath.ts.
const FLIP_CLIP_DEFAULT =
  ANIM_BY_KEY.front_flip?.baked ?? ANIM_BY_KEY.venom_jump_start?.baked ?? "venom/jump-start";
const CLIMB_LOOP_DEFAULT = TRAVERSAL_DEFAULTS.ladder;
const MANTLE_CLIP_DEFAULT = TRAVERSAL_DEFAULTS.mantle;
const WALL_GRAB_CLIP = ANIM_BY_KEY.wall_grab?.baked ?? TRAVERSAL_DEFAULTS.wall_hang;
const SLIDE_CLIP = TRAVERSAL_DEFAULTS.slide;
const WALL_RUN_CLIP_DEFAULT = WALL_RUN_BAKED;
const SLIDE_TIME = 0.85;
const SLIDE_SPEED = 5.4;
const SOFT_LOCK_YAW_RATE = 14;
const BLOCK_CLIP = ANIM_BY_KEY.sword_block?.baked ?? "sword_shield/sword and shield block";
// Mantle pop applied once when a climb tops out (wall ray clears while ascending).
const MANTLE_OUT = 4.0; // into-wall horizontal pop to clear the ledge
const MANTLE_UP = 5.5; // upward pop to crest the ledge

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
// The climb loop clip (`action/climbing ladder`, a Mixamo upload from the same
// batch as the misoriented sprint clip) is baked facing ~180° opposite the
// locomotion clips, so at full climb weight the body faced away from the wall.
// faceYawRef stays semantically "into the wall"; we counter the clip's baked flip
// with this extra yaw applied ONLY while the climb overlay drives the body. Tune
// if a re-baked climb clip ever lands with a different baked facing.
const CLIMB_FACE_OFFSET = Math.PI;

/** Signed shortest angular distance from `a` to `b`, in (-PI, PI]. */
function shortestAngle(a: number, b: number): number {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** Load a baked clip; on CDN miss fall back to the unarmed gait band clip. */
async function loadBakedClipSafe(rel: string, band: "idle" | "walk" | "run" = "idle"): Promise<THREE.AnimationClip> {
  try {
    return await loadBakedClip(rel);
  } catch (err) {
    const fallback = bakedLocoBandRel(band);
    console.warn("[world] clip load failed, using fallback", rel, "→", fallback, err);
    return loadBakedClip(fallback);
  }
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
  visibleMeshes: visibleMeshesProp,
}: {
  race: RaceId;
  presetId: PresetId;
  /** Roster prefab — pre-baked GLB with canonical meshes + clips. */
  prefabId?: string | null;
  apiWeaponId?: string | null;
  /** When set (from character truth), overrides the class/harvest preset meshes. */
  visibleMeshes?: string[] | null;
}) {
  const { rapier, world } = useRapier();
  const equippedWeaponId = inferWeaponTypeId(usePanelStore((s) => s.gear.equipped.mainhand));
  const apiWeaponId = apiWeaponIdProp ?? equippedWeaponId;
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

  // Default loco clips for this character (so a cleared binding can revert), and
  // edge-trigger tokens for the physics + binding channels.
  const locoDefaultsRef = useRef<LocoClips | null>(null);
  const bindRevRef = useRef(-1);
  const impulseTokenRef = useRef(0);
  const forceTokenRef = useRef(0);
  const faceYawRef = useRef(0);
  const faceInitRef = useRef(false); // snap facing to camera-forward on first frame / after reload
  const sprintWasRef = useRef(false);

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
  const wallRunLoopRef = useRef(false); // wall-run loop overlay while gliding on a wall
  const wallHangLoopRef = useRef(false);
  const crawlLoopRef = useRef(false);
  const slideLoopRef = useRef(false);
  const blockLoopRef = useRef(false);
  const parkourReqRef = useRef(0);
  const swimEdgeWasRef = useRef(false);
  const onLadderWasRef = useRef(false);
  const rootMotionRef = useRef<RootMotionSession>(createRootMotionSession());
  const motionDashRef = useRef<MotionDashState>(createMotionDash());
  const slideTimerRef = useRef(0);
  const slideVelRef = useRef({ x: 0, z: 0 });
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
  const parryTokenRef = useRef(0);
  const parryReqRef = useRef(0);
  const dodgeReqRef = useRef(0);

  // Dodge movement burst.
  const dodgeTimerRef = useRef(0);
  const dodgeVelRef = useRef(new THREE.Vector3());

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

  // Weapon-skill cast: buffered one-shot (predictive chaining) on the live mixer.
  // Multi-phase casts (ported from the lab's hover-cast timing) play the windup clip
  // slowed by `extend` (timeScale 1/extend) and optionally chain a `followRel` strike
  // clip — buffered through the director so it fires at the windup's blend-out window
  // for a seamless cast→strike, then settles to locomotion. `extend === 1` and no
  // follow = the original instant one-shot.
  const castSkill = (
    rel: string,
    blend = 1,
    extend = 1,
    followRel: string | null = null,
  ): void => {
    const reqId = ++skillReqRef.current;
    const slow = Math.max(0.1, extend);
    const chainFollow = (): void => {
      if (!followRel) return;
      const playFollow = (fc: THREE.AnimationClip): void => {
        if (reqId !== skillReqRef.current) return; // superseded by a newer cast / reload
        skillCast.followToken++;
        dirRef.current?.requestOneShot(fc, { fade: FADE, blend }, OverlayPriority.Skill);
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
      dirRef.current?.requestOneShot(
        clip,
        { fade: FADE, blend, timeScale: 1 / slow },
        OverlayPriority.Skill,
      );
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
    // Dodge / roll / dash burst = normal run speed × the live agility multiplier
    // (editable in the world physics editor; default 1.5×).
    const dodgeSpeed = MOVE_SPEED * physicsTune.agilityMult;
    dodgeVelRef.current.set(vx * dodgeSpeed, 0, vz * dodgeSpeed);
    dodgeTimerRef.current = DODGE_TIME;
    queueDodgeSmoke(playerPos.x, playerPos.y, playerPos.z, Math.atan2(vx, vz));
    cancelMotionDash(motionDashRef.current);
    cancelRootMotion(rootMotionRef.current);
    // Face the dodge direction, except a pure backstep keeps the current facing.
    if (dir !== "b") {
      faceYawRef.current = Math.atan2(vx, vz);
      faceInitRef.current = true;
    }
    const rel = resolveRollClip(dir, DODGE_CLIPS[dir]);
    const reqId = ++dodgeReqRef.current;
    const go = (clip: THREE.AnimationClip): void => {
      if (reqId !== dodgeReqRef.current) return; // superseded by a newer dodge / reload
      // Drop a clip that resolved AFTER the burst window already elapsed (slow /
      // uncached load) so it can't fire a stray roll while idle or running. The
      // cached path calls this synchronously while the timer is still primed.
      if (dodgeTimerRef.current <= 0) return;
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

  const beginSlide = (dx: number, dz: number): void => {
    const len = Math.hypot(dx, dz);
    if (len < 0.08) return;
    slideVelRef.current = {
      x: (dx / len) * SLIDE_SPEED,
      z: (dz / len) * SLIDE_SPEED,
    };
    slideTimerRef.current = SLIDE_TIME;
    setSlideLoop(true);
  };

  // Play a one-shot parkour clip (front flip / mantle) immediately when cached, or
  // when it loads — but ONLY if this request is still the latest (a newer parkour
  // move bumps parkourReqRef so a slow load can't fire a stray flip later).
  const playParkourOneShot = (
    rel: string,
    fade: number,
    rootAnimKey?: string,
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

  // Hold a looping climb overlay while latched to a wall; cleared on release.
  const setClimbLoop = (on: boolean): void => {
    const d = dirRef.current;
    if (!d || on === climbLoopRef.current) return;
    if (on) {
      setWallRunLoop(false);
      const reqId = ++parkourReqRef.current;
      const climbRel = resolveLocoBehavior("climb") ?? CLIMB_LOOP_DEFAULT;
      const cached = clipCacheRef.current.get(climbRel);
      const go = (clip: THREE.AnimationClip): void => {
        if (reqId !== parkourReqRef.current || !wallGrabRef.current) return;
        d.playLoop(clip, 0.12);
        climbLoopRef.current = true;
      };
      if (cached) go(cached);
      else
        loadBakedClip(climbRel)
          .then((clip) => {
            clipCacheRef.current.set(climbRel, clip);
            go(clip);
          })
          .catch((err) => console.error("[world] climb clip load failed", err));
    } else {
      if (d.loopActive && climbLoopRef.current) d.clearOverlay(0.12);
      climbLoopRef.current = false;
    }
  };

  // Wall-run loop overlay — Venom wallrun clip while gliding along a wall plane.
  const setWallRunLoop = (on: boolean): void => {
    const d = dirRef.current;
    if (!d || on === wallRunLoopRef.current) return;
    if (on) {
      setClimbLoop(false);
      const reqId = ++parkourReqRef.current;
      const wallRunRel = resolveLocoBehavior("wall_run") ?? WALL_RUN_CLIP_DEFAULT;
      const cached = clipCacheRef.current.get(wallRunRel);
      const go = (clip: THREE.AnimationClip): void => {
        if (reqId !== parkourReqRef.current) return;
        d.playLoop(clip, 0.1, 0.85);
        wallRunLoopRef.current = true;
      };
      if (cached) go(cached);
      else
        loadBakedClip(wallRunRel)
          .then((clip) => {
            clipCacheRef.current.set(wallRunRel, clip);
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
    if (wallRunLoopRef.current && except !== wallRunLoopRef) setWallRunLoop(false);
    if (wallHangLoopRef.current && except !== wallHangLoopRef) setWallHangLoop(false);
    if (crawlLoopRef.current && except !== crawlLoopRef) setCrawlLoop(false);
    if (slideLoopRef.current && except !== slideLoopRef) setSlideLoop(false);
    if (blockLoopRef.current && except !== blockLoopRef) setBlockLoop(false);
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

  const setSlideLoop = (on: boolean): void =>
    setTerrainLoop(slideLoopRef, SLIDE_CLIP, on, 0.88);

  const setBlockLoop = (on: boolean): void =>
    setTerrainLoop(blockLoopRef, BLOCK_CLIP, on, 0.92);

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
      const meshList =
        visibleMeshesProp?.length
          ? visibleMeshesProp
          : getPreset(race, "unarmed").visibleMeshes;
      const fallbackPack = asAnimPackId(asAnimPack(preset.animPack));
      const locoProf = locoProfileForApiWeapon(apiWeaponId, fallbackPack);
      const fwdBands = forwardMotionBandsForWeapon(apiWeaponId, fallbackPack);
      const packId = locoProf.omniPack;
      const attackBaked =
        ANIM_BY_KEY[locoProf.attackKey]?.baked ?? fwdBands.idle;

      let loaded: Awaited<ReturnType<typeof loadCharacterModel>>;
      let idleClip: THREE.AnimationClip;
      let walkClip: THREE.AnimationClip;
      let runClip: THREE.AnimationClip;
      let attackClip: THREE.AnimationClip;
      let texture: THREE.Texture | null = null;

      {
        const fb = await Promise.all([
          loadCharacterModel(asset.modelUrl),
          loadBodyTexture(asset.textureUrl),
          loadBakedClipSafe(fwdBands.idle, "idle"),
          loadBakedClipSafe(fwdBands.walk, "walk"),
          loadBakedClipSafe(fwdBands.run, "run"),
          loadBakedClipSafe(attackBaked, "idle"),
        ]);
        loaded = fb[0];
        texture = fb[1];
        idleClip = fb[2];
        walkClip = fb[3];
        runClip = fb[4];
        attackClip = fb[5];
        applyBodyTexture(loaded.group, texture);
        applyGearPreset(loaded.group, meshList);
      }

      // Sprint uses the weapon profile's sprint band (distinct clip + mixer action).
      let sprintClip = runClip.clone();
      try {
        sprintClip = await loadBakedClipSafe(fwdBands.sprint, "run");
      } catch {
        sprintClip = runClip.clone();
      }

      if (cancelled || !facingRef.current) {
        disposeGroup(loaded.group);
        texture?.dispose();
        return;
      }

      {
        let anyVisible = false;
        loaded.group.traverse((n) => {
          if ((n as THREE.Mesh).isMesh || (n as THREE.SkinnedMesh).isSkinnedMesh) {
            if (n.visible) anyVisible = true;
          }
        });
        if (!anyVisible) {
          console.warn(
            "[world] no meshes matched visibleMeshes — falling back to unarmed preset",
            meshList,
          );
          applyGearPreset(loaded.group, getPreset(race, "unarmed").visibleMeshes);
        }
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

      for (const rel of TRAVERSAL_PRELOAD_PATHS) {
        loadBakedClip(rel)
          .then((clip) => {
            clipCacheRef.current.set(rel, clip);
          })
          .catch((err) => console.warn("[world] traversal preload miss", rel, err));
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
        loaded.group.traverse((n) => {
          if (!(n as THREE.Bone).isBone) return;
          if (n.name === "Bip001_R_Hand") handR = n;
          else if (n.name === "Bip001_L_Hand") handL = n;
        });
        handRBoneRef.current = handR;
        setCharBones(handL, handR);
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
    };
  }, [race, presetId, prefabId, visibleMeshesProp]);

  // Hot-swap locomotion clips when the equipped API weapon changes (MM stance).
  useEffect(() => {
    const director = dirRef.current;
    const defs = locoDefaultsRef.current;
    if (!director || !defs) return;
    const preset = getPreset(race, presetId);
    const fallbackPack = asAnimPackId(asAnimPack(preset.animPack));
    const locoProf = locoProfileForApiWeapon(apiWeaponId, fallbackPack);
    const fwdBands = forwardMotionBandsForWeapon(apiWeaponId, fallbackPack);
    animPackRef.current = locoProf.omniPack;
    let cancelled = false;
    Promise.all([
      loadBakedClip(fwdBands.idle),
      loadBakedClip(fwdBands.walk),
      loadBakedClip(fwdBands.run),
      loadBakedClip(fwdBands.sprint).catch(() => loadBakedClip(fwdBands.run)),
    ])
      .then(([idle, walk, run, sprint]) => {
        if (cancelled) return;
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
      if (parry.token !== parryTokenRef.current) {
        parryTokenRef.current = parry.token;
        beginParry(parry.style);
      }
      if (skillCast.token !== skillTokenRef.current) {
        skillTokenRef.current = skillCast.token;
        if (skillCast.rel)
          castSkill(skillCast.rel, skillCast.blend, skillCast.extend, skillCast.followRel);
      }
      if (heavyAttack.requested) {
        heavyAttack.requested = false;
        const combo = attackComboRef.current;
        const heavyKey =
          apiWeaponIdRef.current === "GUN"
            ? "rifle_melee"
            : combo.length > 0
              ? null
              : "unarmed_uppercut";
        const heavyBaked = heavyKey ? ANIM_BY_KEY[heavyKey]?.baked : null;
        if (heavyBaked) {
          const cached = clipCacheRef.current.get(heavyBaked);
          if (cached) d.requestOneShot(cached, { fade: FADE });
          else
            loadBakedClip(heavyBaked)
              .then((clip) => {
                clipCacheRef.current.set(heavyBaked, clip);
                if (dirRef.current === d) d.requestOneShot(clip, { fade: FADE });
              })
              .catch((err) => console.error("[world] heavy attack load failed", err));
        } else if (combo.length > 0) {
          d.requestOneShot(combo[combo.length - 1]!, { fade: FADE });
        } else {
          const clip = attackClipRef.current;
          if (clip) d.requestOneShot(clip, { fade: FADE, timeScale: 0.82 });
        }
      }
      if (attack.requested) {
        attack.requested = false;
        pulseHitMarker();
        const combo = attackComboRef.current;
        if (combo.length > 0) {
          // One click = one swing (slash → attack1 → attack2 → attack3). Clicks
          // during an active swing are dropped — no predictive buffer — so the
          // chain only advances when the player clicks again after the swing.
          const now = performance.now();
          if (now > comboResetRef.current) comboIdxRef.current = 0;
          const maxIdx = attackChainMaxIndex(
            apiWeaponIdRef.current,
            animPackRef.current,
          );
          const idx = Math.min(comboIdxRef.current, maxIdx);
          const clip = combo[idx];
          if (clip && d.playAttackOneShot(clip, { fade: FADE })) {
            if (comboIdxRef.current < maxIdx) comboIdxRef.current += 1;
            comboResetRef.current = now + COMBO_RESET_MS;
            if (!isRangedApiWeapon(apiWeaponIdRef.current)) {
              beginMotionDash(motionDashRef.current, camState.yaw, MOVE_SPEED * 0.82, 0.26);
            }
          }
        } else {
          const clip = attackClipRef.current;
          if (clip && d.playAttackOneShot(clip, { fade: FADE })) {
            if (!isRangedApiWeapon(apiWeaponIdRef.current)) {
              beginMotionDash(motionDashRef.current, camState.yaw, MOVE_SPEED * 0.82, 0.26);
            }
          }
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

    // ── Vertical physics: grounded ray, jump, self-impulse, force-blast ─────────
    // Drive the Rapier world gravity from the live tunable (default "normal"
    // 9.81 m/s²) so the editor's gravity slider takes effect immediately.
    if (world.gravity.y !== -physicsTune.gravity) world.gravity.y = -physicsTune.gravity;
    let grounded = false;
    let onWall = false; // parkour: touching a climbable/runnable wall this frame
    let footIkActive = false; // plant feet only in normal grounded locomotion
    if (body) {
      const t0 = body.translation();
      const ray = new rapier.Ray(t0, RAY_DOWN);
      const hit = world.castRay(ray, GROUND_RAY_LEN, true, undefined, undefined, undefined, body);
      grounded = hit !== null && hit.timeOfImpact <= GROUND_DIST;
      if (grounded) {
        wallRunBudgetRef.current = WALL_RUN_TIME;
        airJumpsUsedRef.current = 0; // refill the double-jump on landing
      }

      // Wall probe: cast a short horizontal ray along the facing heading. The model
      // faces its travel direction, so pressing into a wall reads as a hit; capture
      // the (flattened) surface normal for wall-grab / wall-jump / wall-run. Runs
      // while airborne, and on the ground while holding G so you can line up a grab.
      if (!grounded || parkour.climb) {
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
          playParkourOneShot(
            resolveLocoBehavior("jump_start") ??
              resolveJumpMotionForWeapon(apiWeaponIdRef.current, "start"),
            0.08,
          );
          queueEarthquake(playerPos.x, 0.03, playerPos.z, 0.42);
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
          playParkourOneShot(resolveLocoBehavior("double_jump") ?? FLIP_CLIP_DEFAULT, 0.1);
          queueEarthquake(playerPos.x, 0.03, playerPos.z, 0.55);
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

      const dodging = dodgeTimerRef.current > 0;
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

      const onLadder = isInsideLadder(tpos.x, tpos.y, tpos.z);
      if (onLadderWasRef.current && !onLadder && moveInput.fwd) {
        playParkourOneShot(
          resolveLocoBehavior("mantle") ?? MANTLE_CLIP_DEFAULT,
          0.12,
          "climb_to_top",
        );
      }
      onLadderWasRef.current = onLadder;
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
            playParkourOneShot(resolveLocoBehavior("mantle") ?? MANTLE_CLIP_DEFAULT, 0.12);
            mantled = true;
          }
        }
      } else if (
        !onLadder &&
        grabLockoutRef.current <= 0 &&
        shouldGrabWall(grounded, onWall, intoWall, GRAB_INTO_WALL_MIN)
      ) {
        // Don't re-latch during the post-wall-jump lockout, or the kick-out would be
        // overwritten by the climb velocity below (architect-flagged same-frame bug).
        wallGrabRef.current = true;
        airJumpsUsedRef.current = 0; // touching a wall refills the double-jump flip
        faceYawRef.current = Math.atan2(-n.x, -n.z); // face INTO the wall
        faceInitRef.current = true;
        playParkourOneShot(WALL_GRAB_CLIP, 0.08);
      }
      const climbingWall = wallGrabRef.current;
      setClimbLoop(climbingWall);

      const inSwim = isPlayerInWater(tpos.x, tpos.y, tpos.z);
      const surfaceY = waterSurfaceAt(tpos.x, tpos.y + 0.35, tpos.z);
      const swimEdge =
        inSwim &&
        grounded &&
        moving &&
        moveInput.fwd &&
        surfaceY !== null &&
        tpos.y + 0.35 >= surfaceY - 0.15;
      if (swimEdge && !swimEdgeWasRef.current) {
        playParkourOneShot(
          resolveLocoBehavior("swim_to_edge") ?? atlasEntryForKey("swim_to_edge")?.baked ?? "uploads/locomotion/Getting_Up",
          0.14,
          "swim_to_edge",
        );
      }
      swimEdgeWasRef.current = swimEdge;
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
        !sliding;
      setBlockLoop(blocking);

      const sprintBurst = grounded && moving && moveInput.sprint && !sprintWasRef.current;
      sprintWasRef.current = grounded && moving && moveInput.sprint;
      if (sprintBurst && !dodging && !sliding) {
        queueEarthquake(playerPos.x, 0.03, playerPos.z, 0.38);
      }

      if (slide.token !== slideTokenRef.current) {
        slideTokenRef.current = slide.token;
        if (grounded && moving && moveInput.sprint && !onLadder && !inSwim) {
          beginSlide(dx, dz);
        }
      }

      if (dodging) {
        dodgeTimerRef.current -= delta;
        body.setLinvel({ x: dodgeVelRef.current.x, y: lin.y, z: dodgeVelRef.current.z }, true);
        // Loco target idles beneath the dodge overlay; the overlay covers visuals.
        gaitMoving = false;
      } else if (onLadder) {
        // Vertical climb; small horizontal nudge lets you steer onto/off the rungs.
        const climb = moveInput.fwd ? 1 : moveInput.back ? -1 : 0;
        body.setLinvel({ x: dx * MOVE_SPEED * 0.3, y: climb * LADDER_SPEED, z: dz * MOVE_SPEED * 0.3 }, true);
        gaitMoving = false;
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
      } else if (sliding) {
        slideTimerRef.current -= delta;
        body.setLinvel(
          { x: slideVelRef.current.x, y: lin.y, z: slideVelRef.current.z },
          true,
        );
        gaitMoving = true;
        if (slideTimerRef.current <= 0) setSlideLoop(false);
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
        !sliding;

      let terrainMode: TerrainLocoMode = "ground";
      if (swimEdge) terrainMode = "swim_edge";
      else if (inSwim) terrainMode = "swim";
      else if (onLadder) terrainMode = "ladder";
      else if (climbingWall) terrainMode = "wall_climb";
      else if (wallHanging) terrainMode = "wall_hang";
      else if (wallRunning) terrainMode = "wall_run";
      else if (sliding) terrainMode = "slide";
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
          !onLadder &&
          !crawling &&
          !wallHanging &&
          !swimEdge &&
          terrainMode !== "slide" &&
          (moving || isStrafeLock() || inSwim || softLock.active),
        inSwim,
        terrainMode,
        dx,
        dz,
        gaitMoving,
      };

      if (facingRef.current) {
        // The model rests facing +Z (toward the default camera — correct for the
        // lab). In the world we want its BACK to the camera at rest: face the
        // movement heading while moving, else camera-forward (away from camera).
        if (dodging || climbingWall || wallHanging) {
          // Dodge keeps its launch facing; a wall climb stays facing into the wall
          // (faceYawRef was snapped to -normal on grab) — don't smooth toward camera.
          // The climb clip is baked ~180° off, so counter it while climbing (only;
          // the dodge clip faces correctly).
          const climbFix =
            (climbingWall || wallHanging) && !dodging ? CLIMB_FACE_OFFSET : 0;
          facingRef.current.rotation.y =
            faceYawRef.current + MODEL_FORWARD_OFFSET + climbFix;
        } else {
          const camFwdYaw = Math.atan2(-Math.sin(yaw), -Math.cos(yaw));
          const lockPos = softLock.active ? softLockTargetPos() : null;
          const strafeLock = isStrafeLock();
          // Hard focus (RMB tap) or RMB hold: body locks to camera-forward for
          // true strafes. Tab soft-lock biases facing toward the locked target.
          let targetYaw = moving && !strafeLock && !sliding ? Math.atan2(dx, dz) : camFwdYaw;
          if (lockPos) {
            const lockYaw = Math.atan2(lockPos.x - playerPos.x, lockPos.z - playerPos.z);
            const assist = strafeLock ? 0.92 : moving ? 0.72 : 0.55;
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
        const omniDir = td.inSwim ? "forward" : classifyOmniDir(lx, lz);
        omniDirRef.current = omniDir;
        const terrainPick = (st: LocoState): string => {
          const band = st as LocoBand;
          const modeBand = terrainBandBaked(td.terrainMode, band);
          if (modeBand) return modeBand;
          if (td.inSwim) {
            return (
              terrainBandBaked("swim", band) ??
              resolveOmniLocoBaked(animPackRef.current, band, omniDir)
            );
          }
          if (isStrafeLock() && band !== "sprint") {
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

    // ── Publish the live weapon-tip (casting hand) for the VFX layer ────────────
    // Done AFTER the mixer + foot IK have posed the skeleton this frame, so the
    // blade trail samples the current swing pose. Force the bone's world matrix
    // up to date (useFrame runs before R3F's render traversal updates it).
    const hr = handRBoneRef.current;
    if (hr) {
      hr.updateWorldMatrix(true, false);
      hr.getWorldPosition(charAnchors.tip);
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
  useEffect(() => {
    applyAppearance();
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
