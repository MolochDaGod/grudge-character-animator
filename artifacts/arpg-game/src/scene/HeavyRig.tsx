import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import {
  loadGameCharacter,
  disposeLoadedCharacter,
  loadHeavyClip,
  loadWeaponMesh,
  disposeWeaponMesh,
  ANIM_PACK_CLIPS,
  playPackClips,
  TOON_SPELL_CLIPS,
  presetToAnimPack,
  animPackForFireStance,
  bakedAttackRelForStance,
  loadBakedClip,
  resolveBakedLocoBand,
  resolveRigBones,
  findBoneBySuffix,
  applyWeaponAimIk,
  solveTwoBoneIk,
  solveTwoBoneIkBlended,
  weaponGripProfile,
  supportIkWeight,
  type AimIkChain,
  WEAPONS_BY_ID,
  type CharacterAnimProfile,
  HEAVY_CLIPS_BY_KEY,
  RACALVIN_CLIPS_BY_KEY,
  resolveRacalvinLocoBand,
  racalvinFireOverlayKey,
  racalvinReloadKey,
  racalvinStanceIdleKey,
  RACALVIN_PISTOL,
  RACALVIN_RIFLE,
  RACALVIN_SPECIAL,
  toRotationOnlyClip,
  LOCO,
  locoClipKey,
  ROLL_CLIP,
  MELEE_CLIP,
  THROW_CLIP,
  resolveLocoBand,
  PISTOL,
  pistolClipKey,
  TRAVERSAL,
  TRAVERSAL_FADE,
  RIFLE,
  RIFLE_DOWNRANGE_AIM,
  rifleClipKey,
  SHOTGUN,
  shotgunClipKey,
  BOW,
  bowClipKey,
  fireOverlayFor,
  reloadKeyFor,
  STANCE_AIM_IDLE,
  stanceIdleKey,
  isFirearmKind,
  weaponStance,
  baseAimIkStrength,
  gaitTargetWhileAiming,
  sampleWeaponSway,
  sampleWeaponBarrel,
  FootIkRig,
  FOOT_IK,
  type FireStance,
  type HeavyClip,
  type LocoDir,
  type LocoSpeed,
  type WeaponDef,
} from "@workspace/character-kit";
import {
  computeGaitTarget,
  type LocoBand,
} from "./dirLocoBlend";
import { ArpgAnimDirector } from "./arpgAnimDirector";
import { clampDelta } from "./frameMath";
import {
  applyBowDrawIk,
  computeBowLimbTips,
  createBowStringLine,
  updateBowStringLine,
  type BowLimbTips,
} from "./bowStringIk";
import { camera as camState, input, pollGamepad } from "../controller/inputState";
import { isFocusActive, tickAbilities } from "../ui/abilityStore";
import { spawnToonSpell, type ToonSpellId } from "./toonSpellVfx";
import {
  angleDelta,
  classifyDir,
  damp,
  moveDir,
  speedTier,
} from "../controller/tpsMath";
import { resolveBarrelShot } from "../controller/aimMath";
import { resolveBarrelAim, syncBarrelCamera } from "../controller/barrelAim";
import { yawFromDir } from "../controller/aimState";
import { spreadDir, RPG_GRAVITY, BOW_GRAVITY } from "../controller/ballistics";
import { playerPos, playerRef, courseRefs } from "./worldRefs";
import { getCharacterState } from "./characterTuner";
import { getWeaponState, subscribeWeaponState } from "./weaponState";
import { spawnGrenade, knockback } from "./grenades";
import { getVolumes } from "./course/courseStore";
import {
  deadzone,
  decayToZero,
  groundSinkStep,
  recenterStep,
  resolveVertical,
} from "./course/collisionMath";
import {
  aabbContainsXZ,
  barPointAt,
  clamp01,
  easeInOut,
  findVolumeAt,
  lerp,
  monkeyBarAxis,
  monkeyBarHandTargets,
  projectOnSegment,
  vaultLift,
  yawForward,
  type BarAxis,
  type InteractionVolume,
  type VolumeKind,
} from "./course/traversalMath";
import {
  GROUND_Y,
  recoil,
  spawnSmoke,
  spawnTracer,
  spawnFlash,
  spawnImpactMark,
  spawnProjectile,
  addRecoil,
  addShake,
  spawnSpark,
  updateShooting,
  consumeRound,
  ammoFor,
  isReloading,
  beginReload,
  finishReload,
  cancelReload,
  getHittableTargets,
  registerHit,
  registerShotFired,
} from "./shooting";

// Module scratch — reused each frame (no per-frame alloc).
const _grip = new THREE.Vector3();
const _grip2 = new THREE.Vector3();
const _wscl = new THREE.Vector3();
const _handPos = new THREE.Vector3();
const _throwVel = new THREE.Vector3();
const _camPos = new THREE.Vector3();
const _cameraAimDir = new THREE.Vector3();
const _focal = new THREE.Vector3();
const _aimDir = new THREE.Vector3();
const _muzzle = new THREE.Vector3();
const _barrelDir = new THREE.Vector3();
const _impact = new THREE.Vector3();
const _projDir = new THREE.Vector3();
const _hitImpact = new THREE.Vector3();
const _shotAim = new THREE.Vector3();
const _hips = new THREE.Vector3();
const _footA = new THREE.Vector3();
const _footB = new THREE.Vector3();
const _pole = new THREE.Vector3();
const _handAxis = new THREE.Vector3();
const _forePos = new THREE.Vector3();
const _axisL = new THREE.Vector3(1, 0, 0);
const _axisR = new THREE.Vector3(1, 0, 0);
const _qRoll = new THREE.Quaternion();
const _wqHand = new THREE.Quaternion();

const SPEED_BY_TIER = { walk: 1.7, run: 3.4, sprint: 5.6 } as const;
const CROUCH_SPEED = 1.0;
const GRAVITY = -18;
const JUMP_VELOCITY = 6.2;

// Kinematic collision tuning (used only when a course CollisionWorld is present).
const BODY_RADIUS = 0.35; // horizontal probe radius for wall-slide
const BODY_MID = 0.9; // body-center height for horizontal probes
// How fast the body eases back to centered between its feet (per second).
const RECENTER_K = 12;
// How far the hips may sit off the ring centre before the recenter pulls them
// back. A stance naturally leans the hips relative to the planted feet (aim
// idle, a weight shift on weapon equip); inside this band we leave that lean
// alone so the feet are never dragged sideways during a clip crossfade. Only
// accumulated drift past it is corrected. Tunable — widen if a stance's lean
// still tugs the feet, narrow if the body wanders too far off the ring.
const RECENTER_DEADZONE = 0.18;
const STEP_UP = 0.5; // max ledge/stair height auto-stepped while grounded

// Traversal tuning.
const GRAB_REACH = 2.0; // how far above the feet hands can grab a hoop/bar
const VAULT_DUR = 0.6;
const VAULT_PEAK_MIN = 0.5;
const CRAWL_SPEED = 1.3;
const HANG_BODY_DROP = 1.85; // feet-origin drop below a grabbed bar/hoop
const MONKEY_WORLD_SPEED = 1.6; // brachiation travel speed along the bar
const GRIP_FREQ = 7; // hand-alternation frequency vs bar progress
const GRIP_SPACING = 0.18; // fraction of bar length between the two hands
const DEADLIFT_DUR = 1.4;
const HANG_HOP_UP = 5.2; // release-up impulse when climbing off a hang
const HANG_HOP_FWD = 2.6;

// The one-shot vault roll is fitted to the controller-driven move duration so the
// dive-roll completes in lockstep with the vault arc (see playTraversalClip).
// Looping holds (crawl / hoop / deadlift / monkeybars) are omitted — they hold
// for as long as the move lasts and need no time-fit.
const TRAVERSAL_FIT: Partial<Record<VolumeKind, number>> = {
  vault: VAULT_DUR,
};

// One-shot action tuning.
const ROLL_SPEED = 7.0; // peak dodge-roll ground speed (sine-enveloped)
const THROW_FWD = 8.0; // grenade launch forward speed
const THROW_UP = 5.5; // grenade launch vertical speed
const THROW_RELEASE = 0.22; // seconds into the throw the grenade leaves the hand

// Shooter one-shot tuning.
const FIRE_DUR = 0.22; // rifle firing-anim overlay length
const RELOAD_DUR = 2.4; // reload one-shot length (refills the mag on completion)


type ActionKind = "roll" | "melee" | "throw" | "fire" | "reload";
interface ActiveAction {
  kind: ActionKind;
  t: number;
  dur: number;
  dirX: number;
  dirZ: number;
  spawned: boolean;
  /** When true, normal locomotion movement continues during the action (fire). */
  allowMove: boolean;
  /**
   * When true, this action drives the body's horizontal displacement itself (the
   * dodge roll) so the per-frame recenter must stand down. Stationary actions
   * (reload / melee / throw) leave this false so the recenter keeps the body
   * planted on its ring — otherwise a clip authored off the rig origin snaps the
   * body sideways the instant it starts (the reload "teleport").
   */
  ownsDisplacement: boolean;
  /** Roll-only: body yaw locked for the dodge so the clip doesn't fight facing. */
  lockYaw?: number;
  /** Roll-only: +1 = authored side, -1 = mirror for the opposite lateral dodge. */
  rollSide?: 1 | -1;
}

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

// Active traversal move. The frame loop drives all displacement; the body clip is
// chosen from TRAVERSAL[kind]. Suppresses normal movement/gravity while active.
interface TraversalState {
  kind: VolumeKind;
  volumeId: string;
  t: number;
  faceYaw: number;
  // vault arc
  sx: number;
  sy: number;
  sz: number;
  ex: number;
  ez: number;
  peak: number;
  // monkey-bars
  bar: BarAxis | null;
  progress: number;
  phase: number;
  // IK grip targets for hoop/monkeybars (world space; applied post-mixer)
  gripL: Vec3 | null;
  gripR: Vec3 | null;
}

interface RigProps {
  /** Which playable model to load (Heavy or a WW2 soldier skin). */
  characterId: string;
  /** Toon RTS class / kit weapon set. */
  presetId?: import("@workspace/character-kit").PresetId;
  /** When set, a one-shot preview clip plays once over locomotion. */
  previewKey?: string | null;
  onPreviewDone?: () => void;
  onReady?: (meshNames: string[]) => void;
  onError?: (message: string) => void;
}

export function HeavyRig({
  characterId,
  presetId = "unarmed",
  previewKey,
  onPreviewDone,
  onReady,
  onError,
}: RigProps) {
  const [group, setGroup] = useState<THREE.Group | null>(null);
  // Outer rig wrapper carries world position + facing yaw; the model child keeps
  // its loader auto-centering (captured in modelBaseRef) plus the persisted tuner
  // offset, so the body stays centered on its ground ring while the rig rotates.
  const rigRef = useRef<THREE.Group>(null);
  const modelBaseRef = useRef(new THREE.Vector3());
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionsRef = useRef(new Map<string, THREE.AnimationAction>());
  const loadingRef = useRef(new Set<string>());
  const currentKeyRef = useRef<string>(LOCO.idle);
  const animDirectorRef = useRef<ArpgAnimDirector | null>(null);
  const animProfileRef = useRef<CharacterAnimProfile>("mixamorig-fbx");
  const velYRef = useRef(0);
  const previewKeyRef = useRef<string | null>(null);

  // One-shot action state machine (dodge roll / melee slash / grenade throw).
  const actionRef = useRef<ActiveAction | null>(null);
  const actionTokenRef = useRef(0);
  // Additive upper-body firing-recoil overlay (layered on top of locomotion, so
  // it never touches the legs/root — no hopping while shooting or moving).
  const fireOverlayActionRef = useRef<THREE.AnimationAction | null>(null);
  const fireOverlayTokenRef = useRef(0);

  // Time (seconds) until the next shot is allowed — drives sustained fire rate.
  const fireCooldownRef = useRef(0);
  // Previous-frame trigger state, for edge detection on semi-automatic weapons
  // (one shot per fresh press vs. full-auto firing while held).
  const prevFireDownRef = useRef(false);

  // Obstacle-course traversal state machine.
  const traversalRef = useRef<TraversalState | null>(null);

  // Weapon attach + grip-IK refs.
  const rightHandRef = useRef<THREE.Object3D | null>(null);
  const rightArmRef = useRef<THREE.Object3D | null>(null);
  const rightForeArmRef = useRef<THREE.Object3D | null>(null);
  const leftArmRef = useRef<THREE.Object3D | null>(null);
  const leftForeArmRef = useRef<THREE.Object3D | null>(null);
  const leftHandRef = useRef<THREE.Object3D | null>(null);
  const leftShoulderRef = useRef<THREE.Object3D | null>(null);
  const hipsRef = useRef<THREE.Object3D | null>(null);
  const leftFootRef = useRef<THREE.Object3D | null>(null);
  const rightFootRef = useRef<THREE.Object3D | null>(null);
  /** Racalvin: smoothed rig-local Y sink when animated feet float above ground. */
  const racalvinSinkRef = useRef(0);
  const aimIkChainRef = useRef<AimIkChain>({});
  const lastStanceRef = useRef<FireStance | "none">("none");
  const kitWeaponsRef = useRef(false);
  const kitPackRef = useRef<ReturnType<typeof presetToAnimPack>>("unarmed");
  const lastAimingRef = useRef(false);
  // Smoothed offset (rig-local XZ) keeping the body centered between its feet.
  const centerOffsetRef = useRef({ x: 0, z: 0 });
  /** Uniform scale from normalizeHeavy — used to mirror lateral dodge rolls. */
  const baseScaleRef = useRef(1);
  const weaponRef = useRef<THREE.Object3D | null>(null);
  const weaponDefRef = useRef<WeaponDef | null>(null);
  const weaponLoadTokenRef = useRef(0);
  const footIkRigRef = useRef<FootIkRig | null>(null);
  const bowTipsRef = useRef<BowLimbTips | null>(null);
  const bowStringLineRef = useRef<THREE.Line | null>(null);
  const { scene: threeScene } = useThree();

  useEffect(() => {
    const line = createBowStringLine();
    threeScene.add(line);
    bowStringLineRef.current = line;
    return () => {
      threeScene.remove(line);
      line.geometry.dispose();
      (line.material as THREE.Material).dispose();
      bowStringLineRef.current = null;
    };
  }, [threeScene]);

  // Re-render when the tuner changes weapon/enabled so the load effect re-runs.
  const tuner = useSyncExternalStore(subscribeWeaponState, getWeaponState, getWeaponState);

  useEffect(() => {
    let cancelled = false;
    let loadedGroup: THREE.Group | null = null;
    void (async () => {
      try {
        const loaded = await loadGameCharacter(characterId, { presetId });
        if (cancelled) {
          // Unmounted / character switched mid-load — release immediately.
          disposeLoadedCharacter(loaded.group);
          return;
        }
        loadedGroup = loaded.group;
        mixerRef.current = loaded.mixer;
        animProfileRef.current = loaded.animProfile;
        kitWeaponsRef.current = !!loaded.kitEmbeddedWeapons;
        kitPackRef.current = loaded.animPack ?? presetToAnimPack(presetId);
        const bones = resolveRigBones(loaded.group);
        rightHandRef.current = bones.rightHand;
        rightArmRef.current = bones.rightArm;
        rightForeArmRef.current = bones.rightForeArm;
        leftArmRef.current = bones.leftArm;
        leftForeArmRef.current = bones.leftForeArm;
        leftHandRef.current = bones.leftHand;
        leftShoulderRef.current = bones.leftShoulder;
        hipsRef.current = bones.hips;
        leftFootRef.current = findBoneBySuffix(loaded.group, "LeftFoot") ?? null;
        rightFootRef.current = findBoneBySuffix(loaded.group, "RightFoot") ?? null;
        racalvinSinkRef.current = 0;
        aimIkChainRef.current = {
          spine: bones.spine,
          spine1: bones.spine1,
          spine2: bones.spine2,
          neck: bones.neck,
          rightClavicle: bones.rightClavicle,
          rightArm: bones.rightArm,
        };
        footIkRigRef.current = new FootIkRig(loaded.group);
        centerOffsetRef.current.x = 0;
        centerOffsetRef.current.z = 0;
        modelBaseRef.current.copy(loaded.group.position);
        baseScaleRef.current = loaded.group.scale.x || 1;
        actionsRef.current.clear();
        loadingRef.current.clear();
        const isRacalvin = animProfileRef.current === "racalvin-fbx";
        const ensureFn =
          animProfileRef.current === "baked-bip001"
            ? ensureBakedAction
            : isRacalvin
              ? ensureRacalvinAction
              : ensureAction;
        animDirectorRef.current?.dispose();
        animDirectorRef.current = new ArpgAnimDirector(loaded.mixer, ensureFn);
        if (animProfileRef.current === "baked-bip001") warmBakedClips();
        else if (isRacalvin) warmRacalvinClips(loaded.group);
        else warmLocoClips();
        // Force a locomotion crossfade after character swap (profile / clip set may
        // have changed — e.g. race baked-bip001 → toon mixamorig-fbx).
        currentKeyRef.current = "__char_swap__";
        animDirectorRef.current.loco.reset();

        if (animProfileRef.current === "gltf-native") {
          const clips = (loaded.group.userData.gltfClips as THREE.AnimationClip[]) ?? [];
          const mx = loaded.mixer;
          for (const c of clips) {
            actionsRef.current.set(c.name.toLowerCase(), mx.clipAction(c));
          }
          const pick = (re: RegExp, alias: string) => {
            const hit = clips.find((c) => re.test(c.name));
            if (hit) actionsRef.current.set(alias, mx.clipAction(hit));
          };
          pick(/idle/i, "idle");
          pick(/walk/i, "walk");
          pick(/run/i, "run");
          const idle = actionsRef.current.get("idle");
          if (idle) {
            idle.setEffectiveWeight(1);
            idle.play();
            mx.update(0);
            currentKeyRef.current = "idle";
          }
        } else if (animProfileRef.current === "baked-bip001") {
          const pack = kitWeaponsRef.current
            ? kitPackRef.current
            : animPackForFireStance(
                (() => {
                  const wdef = getWeaponState().weaponId
                    ? WEAPONS_BY_ID[getWeaponState().weaponId!]
                    : null;
                  return wdef && isFirearmKind(wdef.kind) ? weaponStance(wdef.kind) : "pistol";
                })(),
              );
          const clips = playPackClips(pack);
          for (const rel of [clips.idle, clips.walk, clips.run, clips.attack]) {
            ensureBakedAction(rel);
          }
          const rel = clips.idle;
          const clip = await loadBakedClip(rel);
          const action = loaded.mixer.clipAction(clip);
          action.loop = THREE.LoopRepeat;
          action.enabled = true;
          action.setEffectiveWeight(1);
          action.play();
          actionsRef.current.set(`baked:${rel}`, action);
          loaded.mixer.update(0);
          currentKeyRef.current = `baked:${rel}`;
        } else {
          warmLocoClips();
          const wdef = getWeaponState().weaponId
            ? WEAPONS_BY_ID[getWeaponState().weaponId!]
            : null;
          const bootStance: FireStance =
            wdef && isFirearmKind(wdef.kind) ? weaponStance(wdef.kind) : "pistol";
          const key = stanceIdleKey(bootStance);
          const hc = HEAVY_CLIPS_BY_KEY[key];
          if (hc) {
            const clip = await loadHeavyClip(hc);
            const action = loaded.mixer.clipAction(clip);
            action.loop = hc.loop ? THREE.LoopRepeat : THREE.LoopOnce;
            action.enabled = true;
            action.setEffectiveWeight(1);
            action.play();
            actionsRef.current.set(key, action);
            loaded.mixer.update(0);
            currentKeyRef.current = key;
            animDirectorRef.current.loco.setSingle(key, 0);
          }
        }
        if (!cancelled) {
          setGroup(loaded.group);
          onReady?.(loaded.meshNames);
        }
      } catch (err: unknown) {
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : String(err);
          onError?.(msg);
        }
      }
    })();
    return () => {
      cancelled = true;
      actionRef.current = null;
      fireOverlayActionRef.current = null;
      traversalRef.current = null;
      footIkRigRef.current = null;
      leftFootRef.current = null;
      rightFootRef.current = null;
      racalvinSinkRef.current = 0;
      animDirectorRef.current?.dispose();
      animDirectorRef.current = null;
      mixerRef.current?.stopAllAction();
      mixerRef.current = null;
      actionsRef.current.clear();
      if (loadedGroup) disposeLoadedCharacter(loadedGroup);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [characterId]);

  // Lazily ensure an AnimationAction exists for a clip key. Kicks off an async
  // load if needed and returns the action once available (null while loading).
  function ensureBakedAction(rel: string): THREE.AnimationAction | null {
    const key = `baked:${rel}`;
    const existing = actionsRef.current.get(key);
    if (existing) return existing;
    const mixer = mixerRef.current;
    if (!mixer || loadingRef.current.has(key)) return null;
    loadingRef.current.add(key);
    loadBakedClip(rel)
      .then((animClip) => {
        const action = mixer.clipAction(animClip);
        action.loop = THREE.LoopRepeat;
        actionsRef.current.set(key, action);
      })
      .catch(() => {
        /* missing baked clip */
      })
      .finally(() => loadingRef.current.delete(key));
    return null;
  }

  function warmBakedClipsForPack(packId: keyof typeof ANIM_PACK_CLIPS): void {
    const pack = ANIM_PACK_CLIPS[packId];
    for (const rel of [pack.idle, pack.walk, pack.run, pack.attack]) {
      ensureBakedAction(rel);
    }
  }

  function ensureAction(key: string): THREE.AnimationAction | null {
    const existing = actionsRef.current.get(key);
    if (existing) return existing;
    const mixer = mixerRef.current;
    const clip: HeavyClip | undefined = HEAVY_CLIPS_BY_KEY[key];
    if (!mixer || !clip || loadingRef.current.has(key)) return null;
    loadingRef.current.add(key);
    loadHeavyClip(clip)
      .then((animClip) => {
        const action = mixer.clipAction(animClip);
        action.loop = clip.loop ? THREE.LoopRepeat : THREE.LoopOnce;
        action.clampWhenFinished = !clip.loop;
        actionsRef.current.set(key, action);
      })
      .catch(() => {
        /* missing clip — controller falls back to current */
      })
      .finally(() => loadingRef.current.delete(key));
    return null;
  }

  const WARM_DIRS: LocoDir[] = [
    "forward",
    "forward-left",
    "forward-right",
    "backward",
    "backward-left",
    "backward-right",
    "left",
    "right",
  ];
  const WARM_SPEEDS: LocoSpeed[] = ["walk", "run", "sprint"];

  function warmLocoClips(): void {
    for (const speed of WARM_SPEEDS) {
      for (const dir of WARM_DIRS) {
        ensureAction(locoClipKey(speed, dir, false));
        ensureAction(locoClipKey(speed, dir, true));
      }
    }
    ensureAction(RIFLE_DOWNRANGE_AIM.key);
    ensureAction(SHOTGUN.aimIdle);
    ensureAction(SHOTGUN.reload);
    for (const dir of WARM_DIRS) {
      ensureAction(pistolClipKey("walk", dir));
      ensureAction(pistolClipKey("run", dir));
      ensureAction(rifleClipKey("walk", dir));
      ensureAction(rifleClipKey("run", dir));
      ensureAction(shotgunClipKey("walk", dir));
      ensureAction(shotgunClipKey("run", dir));
      ensureAction(bowClipKey("walk", dir, false));
      ensureAction(bowClipKey("run", dir, false));
    }
  }

  function warmRacalvinClips(root: THREE.Object3D): void {
    for (const speed of WARM_SPEEDS) {
      for (const dir of WARM_DIRS) {
        ensureRacalvinAction(
          resolveRacalvinLocoBand(
            speed === "walk" ? "walk" : speed === "run" ? "run" : "sprint",
            dir,
            { stance: "none", crouch: false, aiming: false, pistolToggle: false },
          ),
        );
        ensureRacalvinAction(
          resolveRacalvinLocoBand(
            speed === "walk" ? "walk" : speed === "run" ? "run" : "sprint",
            dir,
            { stance: "none", crouch: false, aiming: false, pistolToggle: true },
          ),
        );
      }
    }
    ensureRacalvinAction(RACALVIN_RIFLE.aimIdle);
    ensureRacalvinAction(RACALVIN_RIFLE.reload);
    ensureRacalvinAction(RACALVIN_RIFLE.fireOverlay);
    ensureRacalvinAction(RACALVIN_SPECIAL.dance);
    const clips = (root.userData.gltfClips as THREE.AnimationClip[]) ?? [];
    const mx = mixerRef.current;
    if (mx && clips.length > 0) {
      const pick = (re: RegExp, alias: string) => {
        const hit = clips.find((c) => re.test(c.name));
        if (!hit) return;
        const rotOnly = toRotationOnlyClip(hit);
        actionsRef.current.set(alias, mx.clipAction(rotOnly));
      };
      pick(/roll/i, "rac-embed/roll");
      pick(/thrust|slash/i, "rac-embed/melee");
    }
  }

  function crossfadeTo(key: string, fade = 0.18): void {
    if (key === currentKeyRef.current && animDirectorRef.current) return;
    currentKeyRef.current = key;
    animDirectorRef.current?.loco.setSingle(key, fade);
  }

  function crossfadeToBaked(rel: string, fade = 0.18): void {
    const token = `baked:${rel}`;
    if (token === currentKeyRef.current && animDirectorRef.current) return;
    currentKeyRef.current = token;
    animDirectorRef.current?.loco.setSingle(rel, fade);
  }

  function fireToonSpell(id: ToonSpellId): void {
    const clip = TOON_SPELL_CLIPS[id];
    playBakedOneShot(clip, 0.9);
    const hand = rightHandRef.current;
    const origin = new THREE.Vector3();
    if (hand) hand.getWorldPosition(origin);
    else rigRef.current?.getWorldPosition(origin);
    origin.y += 0.15;
    const yaw = rigRef.current?.rotation.y ?? 0;
    const fwd = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    spawnToonSpell(id, origin, fwd, id === "nova" ? 8 : 14);
  }

  function playBakedOneShot(rel: string, dur: number): void {
    const director = animDirectorRef.current;
    if (!director) return;
    actionRef.current = {
      kind: "melee",
      t: 0,
      dur,
      dirX: 0,
      dirZ: 0,
      spawned: false,
      allowMove: false,
      ownsDisplacement: false,
    };
    const token = ++actionTokenRef.current;
    loadBakedClip(rel)
      .then((animClip) => {
        const a = actionRef.current;
        if (actionTokenRef.current !== token || !a || a.t >= a.dur) return;
        director.playOneShot(animClip, { fade: 0.1 });
      })
      .catch(() => {
        /* missing baked one-shot */
      });
  }

  // Play the weapon's firing recoil as an ADDITIVE upper-body overlay on top of
  // the running locomotion. It does NOT enter the one-shot action SM, so the
  // recenter and movement keep working and the legs/root are never disturbed —
  // no hopping while shooting or run-and-gunning. Retriggered once per shot.
  function playFireOverlay(clip: HeavyClip): void {
    const mixer = mixerRef.current;
    if (!mixer) return;
    const token = ++fireOverlayTokenRef.current;
    loadHeavyClip(clip)
      .then((animClip) => {
        if (fireOverlayTokenRef.current !== token) return;
        const mx = mixerRef.current;
        if (!mx) return;
        let action = fireOverlayActionRef.current;
        if (!action || action.getClip() !== animClip) {
          // Switching overlay clips (e.g. pistol↔rifle swap mid-fire) — stop the
          // old additive action first so no residual recoil influence lingers.
          if (action) action.stop();
          action = mx.clipAction(
            animClip,
            undefined,
            THREE.AdditiveAnimationBlendMode,
          );
          action.loop = THREE.LoopOnce;
          action.clampWhenFinished = false;
          fireOverlayActionRef.current = action;
        }
        action.reset();
        action.fadeIn(0.04);
        action.play();
      })
      .catch((err: unknown) => {
        if (import.meta.env.DEV) {
          console.warn("[arpg] fire overlay clip missing:", clip.key, err);
        }
      });
  }

  // Lateral dodge along the screen-left/right axis; mirrors the body clip on
  // left rolls so the authored stand-to-roll always matches displacement.
  function beginDodgeRoll(side: "left" | "right"): void {
    const s = side === "left" ? -1 : 1;
    const d = moveDir(s, 0, camState.yaw);
    const len = Math.hypot(d.x, d.z) || 1;
    startAction("roll", d.x / len, d.z / len, {
      lockYaw: camState.yaw,
      rollSide: side === "left" ? -1 : 1,
    });
  }

  // Begin a one-shot action. Displacement/projectile timing is driven by the
  // frame loop (not the clip), so it starts immediately; the body clip loads
  // async and only takes over if this same action is still active (token guard).
  function startAction(
    kind: ActionKind,
    dirX: number,
    dirZ: number,
    opts?: {
      clipKey?: string;
      dur?: number;
      allowMove?: boolean;
      lockYaw?: number;
      rollSide?: 1 | -1;
    },
  ): void {
    const dur =
      opts?.dur ??
      (kind === "roll"
        ? 0.58
        : kind === "melee"
          ? 0.85
          : kind === "fire"
            ? FIRE_DUR
            : kind === "reload"
              ? RELOAD_DUR
              : 0.55);
    actionRef.current = {
      kind,
      t: 0,
      dur,
      dirX,
      dirZ,
      spawned: false,
      allowMove: opts?.allowMove ?? false,
      ownsDisplacement: kind === "roll",
      lockYaw: opts?.lockYaw,
      rollSide: opts?.rollSide,
    };
    const token = ++actionTokenRef.current;
    const director = animDirectorRef.current;
    const isRacalvin = animProfileRef.current === "racalvin-fbx";
    const embeddedRoll = isRacalvin && actionsRef.current.get("rac-embed/roll");
    const embeddedMelee = isRacalvin && actionsRef.current.get("rac-embed/melee");
    if (kind === "roll" && embeddedRoll && director) {
      const a = actionRef.current;
      if (!a || actionTokenRef.current !== token) return;
      director.playOneShot(embeddedRoll.getClip(), { fade: 0.08 });
      return;
    }
    if (kind === "melee" && embeddedMelee && director) {
      const a = actionRef.current;
      if (!a || actionTokenRef.current !== token) return;
      director.playOneShot(embeddedMelee.getClip(), { fade: 0.08 });
      return;
    }
    const clip: HeavyClip | RacalvinClip | null =
      kind === "roll"
        ? ROLL_CLIP
        : kind === "melee"
          ? MELEE_CLIP
          : kind === "throw"
            ? THROW_CLIP
            : opts?.clipKey
              ? HEAVY_CLIPS_BY_KEY[opts.clipKey] ?? null
              : null;
    if (!clip || !director) return;
    const loadClip = isRacalvin
      ? loadRacalvinClip(clip as RacalvinClip)
      : loadHeavyClip(clip as HeavyClip);
    loadClip
      .then((animClip) => {
        const a = actionRef.current;
        if (actionTokenRef.current !== token || !a || a.t >= a.dur) return;
        director.playOneShot(animClip, { fade: 0.1 });
      })
      .catch(() => {
        /* missing action clip — controller-driven displacement still runs */
      });
  }

  // Play the body clip for the active traversal kind. Uses a per-move crossfade
  // time (TRAVERSAL_FADE) so a vault snaps in fast while the hangs/holds ease on,
  // and fits the one-shot vault roll (TRAVERSAL_FIT) to the controller-driven
  // move duration so the dive-roll finishes in lockstep with the vault arc
  // instead of ending early and freezing. Reuses the
  // locomotion crossfade so the normal clip resumes once traversal ends.
  function playTraversalClip(kind: VolumeKind): void {
    const key = TRAVERSAL[kind];
    if (!key) return;
    crossfadeTo(key, TRAVERSAL_FADE[kind] ?? 0.18);
    const fit = TRAVERSAL_FIT[kind];
    if (fit) {
      const a = actionsRef.current.get(key);
      if (a) {
        const cd = a.getClip().duration;
        if (cd > 0.01) a.timeScale = cd / fit;
      }
    }
  }

  // Try to begin a traversal move from the current pose + queued input. Returns a
  // fresh TraversalState or null. `cw` presence is the on/off gate (course off →
  // no traversal). Airborne grabs (hoop/monkeybars) latch when the hands reach a
  // volume mid-jump; grounded moves (vault/crawl/deadlift) latch on overlap.
  function tryStartTraversal(
    volumes: readonly InteractionVolume[],
    dirX: number,
    dirZ: number,
    moving: boolean,
  ): TraversalState | null {
    const px = playerPos.x;
    const py = playerPos.y;
    const pz = playerPos.z;

    const base = (kind: VolumeKind, v: InteractionVolume): TraversalState => ({
      kind,
      volumeId: v.id,
      t: 0,
      faceYaw: playerRef.yaw,
      sx: px,
      sy: py,
      sz: pz,
      ex: px,
      ez: pz,
      peak: 0,
      bar: null,
      progress: 0,
      phase: 0,
      gripL: null,
      gripR: null,
    });

    // Airborne grabs first (hands reach above the head).
    if (!playerRef.grounded) {
      const bars = findVolumeAt(volumes, "monkeybars", px, py + GRAB_REACH, pz);
      if (bars) {
        const bar = monkeyBarAxis(bars);
        const st = base("monkeybars", bars);
        st.bar = bar;
        st.progress = projectOnSegment(px, pz, bar.ax, bar.az, bar.bx, bar.bz);
        st.faceYaw = Math.atan2(bar.bx - bar.ax, bar.bz - bar.az);
        velYRef.current = 0;
        playerRef.grounded = false;
        return st;
      }
      const hoop = findVolumeAt(volumes, "hoop", px, py + GRAB_REACH, pz);
      if (hoop) {
        const st = base("hoop", hoop);
        st.faceYaw = (hoop.yawDeg * Math.PI) / 180;
        st.peak = hoop.pos[1] + hoop.size[1] / 2; // reuse peak as the bar/hoop top
        velYRef.current = 0;
        playerRef.grounded = false;
        return st;
      }
      return null;
    }

    // Grounded moves (probe at body-center height).
    const crawl = findVolumeAt(volumes, "crawl", px, py + BODY_MID, pz);
    if (crawl) return base("crawl", crawl);

    const vault = findVolumeAt(volumes, "vault", px, py + BODY_MID, pz);
    if (vault && (input.jumpQueued || moving)) {
      const yaw = (vault.yawDeg * Math.PI) / 180;
      const f = yawForward(yaw);
      // Travel along whichever sign of the volume axis matches the player's
      // heading (or current facing when idle), so a vault always goes "forward".
      const hx = moving ? dirX : Math.sin(playerRef.yaw);
      const hz = moving ? dirZ : Math.cos(playerRef.yaw);
      const sign = f.x * hx + f.z * hz >= 0 ? 1 : -1;
      const dist = vault.size[2] + 0.8;
      const st = base("vault", vault);
      st.ex = px + f.x * sign * dist;
      st.ez = pz + f.z * sign * dist;
      st.faceYaw = Math.atan2(f.x * sign, f.z * sign);
      const topY = vault.pos[1] + vault.size[1] / 2;
      st.peak = Math.max(VAULT_PEAK_MIN, topY - py + 0.4);
      input.jumpQueued = false;
      return st;
    }

    const dead = findVolumeAt(volumes, "deadlift", px, py + BODY_MID, pz);
    if (dead && input.interactQueued) {
      const st = base("deadlift", dead);
      st.faceYaw = (dead.yawDeg * Math.PI) / 180;
      return st;
    }
    return null;
  }

  // Advance an active traversal move one frame. Drives playerPos/yaw directly and
  // sets IK grip targets (applied post-mixer). Returns false when the move ends.
  function stepTraversal(
    tr: TraversalState,
    dt: number,
    cw: NonNullable<typeof courseRefs.collision>,
    volumes: readonly InteractionVolume[],
    dirX: number,
    dirZ: number,
    moving: boolean,
  ): boolean {
    tr.t += dt;
    playTraversalClip(tr.kind);
    // Damp facing toward the move's target yaw.
    playerRef.yaw +=
      angleDelta(playerRef.yaw, tr.faceYaw) * (1 - Math.exp(-12 * dt));

    if (tr.kind === "vault") {
      const u = clamp01(tr.t / VAULT_DUR);
      const e = easeInOut(u);
      playerPos.x = lerp(tr.sx, tr.ex, e);
      playerPos.z = lerp(tr.sz, tr.ez, e);
      playerPos.y = tr.sy + vaultLift(u, tr.peak);
      if (u >= 1) {
        const gy = cw.groundY(playerPos.x, playerPos.z, playerPos.y + 0.5) ?? 0;
        playerPos.y = gy;
        velYRef.current = 0;
        playerRef.grounded = true;
        return false;
      }
      return true;
    }

    if (tr.kind === "crawl") {
      const v = volumes.find((x) => x.id === tr.volumeId);
      if (!v) return false;
      if (moving) {
        playerPos.x += dirX * CRAWL_SPEED * dt;
        playerPos.z += dirZ * CRAWL_SPEED * dt;
        tr.faceYaw = Math.atan2(dirX, dirZ);
      }
      const gy = cw.groundY(playerPos.x, playerPos.z, playerPos.y + 1) ?? 0;
      playerPos.y = gy;
      playerRef.grounded = true;
      // Exit once the body leaves the crawl footprint.
      return aabbContainsXZ(v, playerPos.x, playerPos.z);
    }

    if (tr.kind === "deadlift") {
      // Body holds the braced `idle-crouching` stance (TRAVERSAL); the controller
      // adds this subtle hip dip so the deadlift reads as a heave (drift-free —
      // the clip is in-place, the recenter is suspended during traversal).
      const u = clamp01(tr.t / DEADLIFT_DUR);
      const dip = Math.sin(u * Math.PI) * 0.12;
      const gy = cw.groundY(playerPos.x, playerPos.z, playerPos.y + 1) ?? 0;
      playerPos.y = gy - dip;
      playerRef.grounded = true;
      if (u >= 1) {
        playerPos.y = gy;
        return false;
      }
      return true;
    }

    if (tr.kind === "hoop") {
      const v = volumes.find((x) => x.id === tr.volumeId);
      if (!v) return false;
      const topY = tr.peak;
      playerPos.x = v.pos[0];
      playerPos.z = v.pos[2];
      playerPos.y = topY - HANG_BODY_DROP;
      // Two grips on the hoop top, offset along the hoop's local side axis.
      const side = yawForward(tr.faceYaw + Math.PI / 2);
      tr.gripL = { x: v.pos[0] - side.x * 0.22, y: topY, z: v.pos[2] - side.z * 0.22 };
      tr.gripR = { x: v.pos[0] + side.x * 0.22, y: topY, z: v.pos[2] + side.z * 0.22 };
      // Release: jump climbs up + forward; crouch drops straight down.
      if (input.jumpQueued) {
        input.jumpQueued = false;
        const f = yawForward(tr.faceYaw);
        velYRef.current = HANG_HOP_UP;
        playerPos.x += f.x * HANG_HOP_FWD * dt;
        playerPos.z += f.z * HANG_HOP_FWD * dt;
        playerRef.grounded = false;
        return false;
      }
      if (input.crouch) {
        velYRef.current = 0;
        playerRef.grounded = false;
        return false;
      }
      return true;
    }

    // monkeybars
    const bar = tr.bar;
    if (!bar) return false;
    const barLen = Math.hypot(bar.bx - bar.ax, bar.bz - bar.az) || 1;
    if (moving) {
      // Forward input advances along the bar; back retreats. dirX/dirZ projected
      // onto the bar axis gives the signed travel.
      const along = (dirX * (bar.bx - bar.ax) + dirZ * (bar.bz - bar.az)) / barLen;
      const dParam = (along * MONKEY_WORLD_SPEED * dt) / barLen;
      tr.progress = clamp01(tr.progress + dParam);
      tr.phase += Math.abs(dParam) * GRIP_FREQ;
    }
    const p = barPointAt(bar, tr.progress);
    playerPos.x = p.x;
    playerPos.z = p.z;
    playerPos.y = bar.y - HANG_BODY_DROP;
    const h = monkeyBarHandTargets(bar, tr.progress, tr.phase, GRIP_SPACING);
    tr.gripL = h.left;
    tr.gripR = h.right;
    // Reached the far end (still pressing forward) → hop off onto the ledge.
    if (tr.progress >= 1) {
      const f = yawForward(tr.faceYaw);
      velYRef.current = HANG_HOP_UP * 0.6;
      playerPos.x += f.x * HANG_HOP_FWD * dt;
      playerPos.z += f.z * HANG_HOP_FWD * dt;
      playerRef.grounded = false;
      return false;
    }
    if (input.crouch || input.jumpQueued) {
      input.jumpQueued = false;
      velYRef.current = 0;
      playerRef.grounded = false;
      return false;
    }
    return true;
  }

  /** Muzzle tip from posed weapon local +Z; fallback = right hand. */
  function sampleMuzzleWorld(): void {
    const weapon = weaponRef.current;
    if (weapon && sampleWeaponBarrel(weapon, _muzzle, _barrelDir)) return;
    const hand = rightHandRef.current;
    if (hand) hand.getWorldPosition(_muzzle);
    else _muzzle.set(playerPos.x, playerPos.y + 1.4, playerPos.z);
  }

  /** Crosshair → world focal; barrel tip → focal = shot line (barrel camera synced). */
  function sampleBarrelAim(cam: THREE.Camera, aiming: boolean): void {
    sampleMuzzleWorld();
    resolveBarrelAim(cam, _muzzle, aiming, getHittableTargets(), {
      focal: _focal,
      cameraDir: _cameraAimDir,
      barrelDir: _aimDir,
      hardLock: false,
    });
    const persp = cam as THREE.PerspectiveCamera;
    if (persp.isPerspectiveCamera) {
      syncBarrelCamera(_muzzle, _aimDir, persp.aspect);
    }
  }

  function syncWeaponAimPose(
    cam: THREE.Camera,
    aiming: boolean,
    speed01: number,
    timeSec: number,
  ): void {
    const wdef = weaponDefRef.current;
    const isGun = !!(wdef && isFirearmKind(wdef.kind));
    const fo = fireOverlayActionRef.current;
    const fireOverlayW =
      fo && fo.isRunning() ? Math.min(1, fo.getEffectiveWeight()) : 0;
    const wkind = wdef?.kind ?? "rifle";
    let aimStrength = baseAimIkStrength(aiming, isGun && input.fireDown, wkind);
    aimStrength *= 1 - fireOverlayW * (wkind === "bow" ? 0.35 : 0.65);
    applyWeaponPose(_aimDir, aimStrength, { aiming, speed01, timeSec });
    sampleBarrelAim(cam, aiming);
  }

  // Fire one trigger pull. Branches on the weapon's ballistics: `projectile`
  // (rpg/bow) launches an arcing body that resolves its own hit on landing;
  // `hitscan` resolves from the muzzle along the barrel line toward the crosshair
  // focal (not the camera ray into the floor). Shotguns spray jittered barrel rays.
  function fireOnce(def: WeaponDef, cam: THREE.Camera): void {
    if (def.kind === "throwable") return; // only firearms shoot

    const recoilScale = def.recoilScale ?? 1;

    if (def.ballistics === "projectile") {
      // Arc a live body from the muzzle along the (slightly jittered) aim dir; it
      // resolves its own hit/miss + scoring when it lands.
      const spread = def.spreadDeg ?? 0;
      if (spread > 0) {
        const j = spreadDir(
          { x: _aimDir.x, y: _aimDir.y, z: _aimDir.z },
          spread,
          Math.random,
        );
        _projDir.set(j.x, j.y, j.z);
      } else {
        _projDir.copy(_aimDir);
      }
      const gravity = def.kind === "bow" ? BOW_GRAVITY : RPG_GRAVITY;
      spawnProjectile(
        _muzzle,
        _projDir,
        def.projectileSpeed ?? 30,
        gravity,
        def.kind === "rpg",
      );
      spawnFlash(_muzzle);
      addRecoil(recoilScale);
      addShake(recoilScale, def.kind);
      consumeRound(def.id);
    } else {
      // Hitscan from muzzle toward crosshair focal (barrel vision).
      const origin: Vec3 = { x: _muzzle.x, y: _muzzle.y, z: _muzzle.z };
      const focal: Vec3 = { x: _focal.x, y: _focal.y, z: _focal.z };
      const focalDist = Math.hypot(
        focal.x - origin.x,
        focal.y - origin.y,
        focal.z - origin.z,
      );
      const baseDir: Vec3 = { x: _aimDir.x, y: _aimDir.y, z: _aimDir.z };
      const targetsNow = getHittableTargets();
      const pellets = Math.max(1, def.pellets ?? 1);
      const spread = def.spreadDeg ?? 0;
      let bestHitId: string | null = null;
      let bestHitDist = Infinity;
      for (let i = 0; i < pellets; i++) {
        const dir =
          spread > 0 ? spreadDir(baseDir, spread, Math.random) : baseDir;
        const pelletFocal: Vec3 = {
          x: origin.x + dir.x * focalDist,
          y: origin.y + dir.y * focalDist,
          z: origin.z + dir.z * focalDist,
        };
        const shot = resolveBarrelShot(origin, pelletFocal, GROUND_Y, targetsNow);
        _impact.set(shot.point.x, shot.point.y, shot.point.z);
        // One tracer per pellet; ground pellets scorch the floor.
        spawnTracer(_muzzle, _impact);
        if (shot.kind === "ground") spawnImpactMark(_impact);
        if (
          shot.kind === "target" &&
          shot.targetId != null &&
          shot.dist < bestHitDist
        ) {
          bestHitId = shot.targetId;
          bestHitDist = shot.dist;
          _hitImpact.copy(_impact);
        }
      }
      // One flash + one recoil kick + one smoke puff per trigger pull (not per
      // pellet), and the flintlock keeps its black-powder smoke signature.
      spawnFlash(_muzzle);
      addRecoil(recoilScale);
      addShake(recoilScale, def.kind);
      if (def.kind === "pistol") {
        _shotAim.copy(_impact).sub(_muzzle);
        spawnSmoke(_muzzle, _shotAim);
      }
      consumeRound(def.id);
      // Score one shot per trigger pull; a shotgun's many pellets still count as
      // a single hit (the closest one) so the streak/multiplier stays sane.
      const onTarget = bestHitId != null;
      registerShotFired(onTarget);
      if (bestHitId != null) {
        registerHit(bestHitId, {
          x: _hitImpact.x,
          y: _hitImpact.y,
          z: _hitImpact.z,
        });
        spawnSpark(_hitImpact);
      }
    }

    // Every firearm plays its firing recoil as an additive upper-body overlay
    // (no one-shot action → legs keep locomotion, body stays planted, no hop).
    // The overlay clip is per-stance (pistol / rifle / shotgun / bow-release).
    if (!actionRef.current) {
      if (animProfileRef.current === "baked-bip001") {
        playBakedFireOverlay(bakedAttackRelForStance(weaponStance(def.kind)));
      } else {
        playFireOverlay(fireOverlayFor(weaponStance(def.kind)));
      }
    }
  }

  function endAnimPreview(fade = 0.15): void {
    animDirectorRef.current?.clearOverlay(fade);
    previewKeyRef.current = null;
    currentKeyRef.current = "__preview_end__";
  }

  // Anim-panel preview — overlay channel (locomotion keeps running underneath at
  // weight 0) so ending a preview doesn't pop the gait blend tree back to zero.
  function playBakedFireOverlay(rel: string): void {
    const mixer = mixerRef.current;
    if (!mixer) return;
    const token = ++fireOverlayTokenRef.current;
    loadBakedClip(rel)
      .then((animClip) => {
        if (fireOverlayTokenRef.current !== token) return;
        const mx = mixerRef.current;
        if (!mx) return;
        let action = fireOverlayActionRef.current;
        if (!action || action.getClip() !== animClip) {
          if (action) action.stop();
          action = mx.clipAction(animClip);
          action.loop = THREE.LoopOnce;
          action.clampWhenFinished = true;
          fireOverlayActionRef.current = action;
        }
        action.reset();
        action.fadeIn(0.05);
        action.play();
      })
      .catch(() => {
        /* missing baked fire clip */
      });
  }

  // Preview one-shot handling.
  useEffect(() => {
    const director = animDirectorRef.current;
    if (!previewKey || !director) {
      if (previewKeyRef.current) endAnimPreview();
      return;
    }
    const isRacalvin = animProfileRef.current === "racalvin-fbx";
    const racClip = RACALVIN_CLIPS_BY_KEY[previewKey];
    const heavyClip = HEAVY_CLIPS_BY_KEY[previewKey];
    const clip = isRacalvin && racClip ? racClip : heavyClip;
    if (!clip) return;

    actionRef.current = null;
    fireOverlayActionRef.current?.fadeOut(0.08);
    fireOverlayActionRef.current = null;

    previewKeyRef.current = previewKey;
    currentKeyRef.current = `preview:${previewKey}`;
    const loadPreview = isRacalvin && racClip ? loadRacalvinClip(racClip) : loadHeavyClip(heavyClip!);
    loadPreview.then((animClip) => {
      if (previewKeyRef.current !== previewKey) return;
      if (clip.loop) {
        director.playLoop(animClip, 0.15, 1);
      } else {
        director.playOneShot(animClip, {
          fade: 0.15,
          onEnd: () => {
            if (previewKeyRef.current === previewKey) {
              endAnimPreview(0.1);
              onPreviewDone?.();
            }
          },
        });
      }
    });
    return () => endAnimPreview();
  }, [previewKey, onPreviewDone]);

  // Load / swap / detach the weapon as the tuner changes. The right-hand bone is
  // resolved once Heavy is loaded, so this also waits on `group`.
  useEffect(() => {
    const hand = rightHandRef.current;
    if (!group || !hand) return;

    const wantId = tuner.enabled ? tuner.weaponId : null;
    const current = weaponRef.current;
    if (current && weaponDefRef.current?.id === wantId) return; // unchanged

    // Detach + fully release any existing weapon (geometry + material + texture).
    // The shared FBX source cache is never touched (disposeWeaponMesh only frees
    // the per-instance clone).
    if (current) {
      disposeWeaponMesh(current);
      weaponRef.current = null;
      weaponDefRef.current = null;
      bowTipsRef.current = null;
      cancelReload(); // dropping the gun aborts any in-flight reload
    }
    currentKeyRef.current = "__weapon_swap__";
    lastStanceRef.current = "none";
    if (kitWeaponsRef.current) return;
    if (!wantId) return;
    const def = WEAPONS_BY_ID[wantId];
    if (!def) return;
    if (animProfileRef.current === "baked-bip001" && isFirearmKind(def.kind)) {
      warmBakedClipsForPack(animPackForFireStance(weaponStance(def.kind)));
    }

    const token = ++weaponLoadTokenRef.current;
    loadWeaponMesh(def)
      .then((mesh) => {
        // Stale load (weapon changed again) or unmounted — discard fully.
        if (token !== weaponLoadTokenRef.current || !rightHandRef.current) {
          disposeWeaponMesh(mesh);
          return;
        }
        rightHandRef.current.add(mesh);
        weaponRef.current = mesh;
        weaponDefRef.current = def;
        bowTipsRef.current =
          def.kind === "bow" ? computeBowLimbTips(mesh) : null;
      })
      .catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : String(err);
        onError?.(msg);
      });

    // On unmount / re-run, invalidate any in-flight load and release the mesh so
    // a late resolve can't attach to a stale bone and nothing leaks.
    return () => {
      weaponLoadTokenRef.current++;
      const w = weaponRef.current;
      if (w) {
        disposeWeaponMesh(w);
        weaponRef.current = null;
        weaponDefRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [group, characterId, tuner.enabled, tuner.weaponId]);

  function handUniformWorldScale(hand: THREE.Object3D): number {
    hand.updateWorldMatrix(true, false);
    hand.getWorldScale(_wscl);
    const uni = Math.cbrt(
      Math.abs(_wscl.x) * Math.abs(_wscl.y) * Math.abs(_wscl.z),
    );
    return Math.max(uni, 1e-4);
  }

  // Re-seat the equipped weapon's local transform (attach pos/rot/scale +
  // transient recoil kick) and pin the support hand to its foregrip. Called
  // AFTER the mixer overwrites the skeleton, both in normal play and in the
  // frozen edit pose (so slider edits read live against the held stance).
  function applyWeaponPose(
    aimDir: THREE.Vector3 | null,
    aimStrength: number,
    swayCtx?: { aiming: boolean; speed01: number; timeSec: number },
  ): void {
    const weapon = weaponRef.current;
    const def = weaponDefRef.current;
    const rHand = rightHandRef.current;
    if (!weapon || !def || !rHand) return;
    // Prefer live tuner overrides; fall back to weapon-state catalog overrides.
    const ov =
      tuner.overrides[def.id] ?? getWeaponState().overrides[def.id];
    if (!ov) return;

    // Per-frame geometric-mean compensation keeps attach scale isotropic when
    // the hand bone's world scale drifts (animation / hierarchy).
    const scaleComp = 1 / handUniformWorldScale(rHand);
    weapon.position.set(ov.attachPos[0], ov.attachPos[1], ov.attachPos[2]);
    weapon.rotation.set(
      THREE.MathUtils.degToRad(ov.attachRotDeg[0]),
      THREE.MathUtils.degToRad(ov.attachRotDeg[1]),
      THREE.MathUtils.degToRad(ov.attachRotDeg[2]),
    );
    weapon.scale.setScalar(ov.attachScale * scaleComp);
    if (swayCtx?.aiming) {
      const sway = sampleWeaponSway(
        def.kind,
        swayCtx.timeSec,
        swayCtx.speed01,
        true,
      );
      weapon.position.x += sway.pos[0];
      weapon.position.y += sway.pos[1];
      weapon.position.z += sway.pos[2];
      weapon.rotation.x += THREE.MathUtils.degToRad(sway.rotDeg[0]);
      weapon.rotation.y += THREE.MathUtils.degToRad(sway.rotDeg[1]);
      weapon.rotation.z += THREE.MathUtils.degToRad(sway.rotDeg[2]);
    }
    // Transient recoil kickback along the gun's local axis (decays to 0).
    if (recoil.weapon > 1e-4) weapon.position.z -= recoil.weapon;
    weapon.updateWorldMatrix(true, false);

    // Support-hand grip: drive the left arm so its hand reaches the weapon's
    // foregrip point (weapon-local → world). Do NOT roll the right hand — it
    // parents the weapon; per-frame wrist twist there made the gun spin.
    const gripProfile = weaponGripProfile(def.kind);
    const aimingNow = swayCtx?.aiming ?? aimStrength > 0.5;
    const ikW = tuner.gripIk
      ? supportIkWeight(gripProfile, aimingNow)
      : 0;

    // Support-hand → foregrip (blended so stance clips keep authority).
    const arm = leftArmRef.current;
    const fore = leftForeArmRef.current;
    const hand = leftHandRef.current;
    if (
      def.kind !== "bow" &&
      def.twoHanded &&
      ikW > 1e-3 &&
      arm &&
      fore &&
      hand
    ) {
      _grip.set(ov.foregrip[0], ov.foregrip[1], ov.foregrip[2]);
      weapon.localToWorld(_grip);
      const lShoulder = leftShoulderRef.current;
      const spine = hipsRef.current?.parent ?? hipsRef.current;
      if (lShoulder && spine) {
        lShoulder.getWorldPosition(_pole);
        spine.getWorldPosition(_handPos);
        _pole.sub(_handPos);
        if (_pole.lengthSq() < 1e-6) _pole.set(-1, 0, 0);
        else _pole.normalize();
      } else {
        _pole.set(-1, 0, 0);
      }
      solveTwoBoneIk(arm, fore, hand, _grip, _pole);
      applyGripHandRoll(hand, fore, GRIP_HAND_ROLL_DEG);
      solveTwoBoneIkBlended(arm, fore, hand, _grip, ikW, _pole);
    }

    // Wrist roll — character-viewer pattern (+L / −R), axes from live pose.
    if (hand && fore && Math.abs(gripProfile.handRollLeftDeg) > 1e-3) {
      computeHandRollAxis(hand, fore, _axisL);
      applyGripHandRollLocal(hand, _axisL, gripProfile.handRollLeftDeg);
    }
    // rHand already bound above (weapon parent); only need forearm for axis.
    const rFore = rightForeArmRef.current;
    if (rHand && rFore && Math.abs(gripProfile.handRollRightDeg) > 1e-3) {
      computeHandRollAxis(rHand, rFore, _axisR);
      applyGripHandRollLocal(rHand, _axisR, gripProfile.handRollRightDeg);
    }

    // Torso-only barrel aim — never rotate the weapon arm (clip owns the grip).
    if (aimDir && isFirearmKind(def.kind)) {
      const torsoAim = aimStrength * gripProfile.aimIkMul;
      applyWeaponAimIk(weapon, aimDir, aimIkChainRef.current, torsoAim, {
        torsoOnly: true,
      });
      weapon.updateWorldMatrix(true, false);
    }
  }

  /** Forearm→hand axis in hand-local space (Scene.tsx hand-roll). */
  function computeHandRollAxis(
    hand: THREE.Object3D,
    forearm: THREE.Object3D,
    out: THREE.Vector3,
  ): void {
    hand.getWorldPosition(_handPos);
    forearm.getWorldPosition(_forePos);
    _handAxis.copy(_handPos).sub(_forePos);
    if (_handAxis.lengthSq() < 1e-8) {
      out.set(1, 0, 0);
      return;
    }
    hand.getWorldQuaternion(_wqHand);
    out.copy(_handAxis).applyQuaternion(_wqHand.invert()).normalize();
  }

  /** Additive wrist roll in hand-local space (+L / −R, character-viewer pattern). */
  function applyGripHandRollLocal(
    hand: THREE.Object3D,
    axisLocal: THREE.Vector3,
    deg: number,
  ): void {
    if (Math.abs(deg) < 1e-3) return;
    _qRoll.setFromAxisAngle(axisLocal, THREE.MathUtils.degToRad(deg));
    hand.quaternion.multiply(_qRoll);
    hand.updateWorldMatrix(false, true);
  }

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const mixer = mixerRef.current;
    const g = group;
    if (!mixer || !g) return;

    // ── Pause / edit mode ────────────────────────────────────────────────
    // Sim is frozen: no input, movement, gravity, actions or firing. The
    // character holds the equipped weapon's stance aim pose so the user can tune
    // the weapon attach transform + over-shoulder camera against the real hold.
    // The mixer + weapon attach (+ grip IK) still run so slider edits read live.
    if (tuner.editMode) {
      updateShooting(dt); // keep decaying any residual recoil to a clean pose
      const wdef = weaponDefRef.current;
      const stance: FireStance =
        wdef && tuner.enabled && isFirearmKind(wdef.kind)
          ? weaponStance(wdef.kind)
          : "pistol";
      // Cancel any in-flight one-shot / preview so only the held pose plays.
      if (actionRef.current) {
        animDirectorRef.current?.clearOverlay(0.1);
        actionRef.current = null;
      }
      if (previewKeyRef.current) {
        endAnimPreview(0.1);
      }
      if (animProfileRef.current === "baked-bip001") {
        const pack = ANIM_PACK_CLIPS[animPackForFireStance(stance)];
        crossfadeToBaked(pack.idle);
      } else {
        crossfadeTo(STANCE_AIM_IDLE[stance]);
      }
      // Keep the rig planted at its last transform (body yaw fixed so orbiting
      // the camera inspects the weapon from all sides).
      const rig = rigRef.current;
      if (rig) {
        rig.position.set(playerPos.x, playerPos.y, playerPos.z);
        rig.rotation.y = playerRef.yaw;
      }
      const cbase = modelBaseRef.current;
      const coff = getCharacterState().offset;
      const center = centerOffsetRef.current;
      g.position.set(
        cbase.x + coff[0] + center.x,
        cbase.y + coff[1],
        cbase.z + coff[2] + center.z,
      );
      playerRef.headHeight = 1.55;
      animDirectorRef.current?.update(dt);
      applyWeaponPose();
      mixer.update(dt);
      sampleBarrelAim(state.camera, true);
      applyWeaponPose(_aimDir, 1);
      return;
    }

    pollGamepad(dt);
    tickAbilities(dt);
    updateShooting(dt); // advance tracer/flash/impact pools + decay recoil

    // ── Explosion knockback: apply + decay any pending impulse ────────
    if (knockback.lengthSq() > 1e-6) {
      playerPos.x += knockback.x * dt;
      playerPos.z += knockback.z * dt;
      knockback.multiplyScalar(Math.exp(-7 * dt));
    }

    // ── Movement (kinematic) ─────────────────────────────────────────
    const fwd = input.forward;
    const rgt = input.right;
    const speed01 = Math.min(1, Math.hypot(fwd, rgt));
    // Camera-relative move basis from the USER's screen vantage (see moveDir): the
    // follow camera orbits the -(sin,cos) side, so W moves away from the camera and
    // D strafes screen-right along (-cos, sin). Matches the /world animator.
    const world = moveDir(rgt, fwd, camState.yaw);
    const worldLen = Math.hypot(world.x, world.z) || 1;
    const dirX = world.x / worldLen;
    const dirZ = world.z / worldLen;

    const tier = speedTier(speed01, input.sprint);
    const moving = tier !== "idle";
    // Looping HUD previews yield back to locomotion when the player moves (/world pattern).
    if (moving && previewKeyRef.current) {
      const pk = previewKeyRef.current;
      const prevClip =
        RACALVIN_CLIPS_BY_KEY[pk] ?? HEAVY_CLIPS_BY_KEY[pk];
      if (prevClip?.loop && animDirectorRef.current?.loopActive) {
        endAnimPreview(0.12);
        onPreviewDone?.();
      }
    }
    const moveSpeed = input.crouch
      ? CROUCH_SPEED
      : tier === "idle"
        ? 0
        : SPEED_BY_TIER[tier];

    const aiming = input.aim || isFocusActive();
    const wdef = weaponDefRef.current;
    const isFirearm = !!wdef && tuner.enabled && isFirearmKind(wdef.kind);

    // ── Reload (R / ability 4): firearm equipped, mag not full, nothing else playing ──
    if (input.reloadQueued || input.abilityReloadQueued) {
      input.reloadQueued = false;
      input.abilityReloadQueued = false;
      if (isFirearm && wdef && !actionRef.current && beginReload(wdef.id)) {
        // Mixamo reload clips do not bind to Bip001 race skeletons — refill only.
        if (animProfileRef.current !== "baked-bip001") {
          startAction("reload", 0, 0, {
            clipKey: reloadKeyFor(weaponStance(wdef.kind)),
            dur: wdef.reloadSeconds ?? RELOAD_DUR,
            allowMove: false,
          });
        }
      }
    }

    // ── Course collision world (null when the course is off → flat-plane fallback).
    const cw = courseRefs.collision;
    const volumes = cw ? getVolumes() : [];

    // ── Traversal state machine (obstacle-course special moves) ──────────
    // While a traversal is active it owns ALL displacement/gravity/facing; normal
    // movement, jumping and one-shot actions are suppressed. Runs first so it can
    // consume queued input (jump/interact) for grabs and releases.
    let tr = traversalRef.current;
    if (!tr && cw && !actionRef.current) {
      tr = tryStartTraversal(volumes, dirX, dirZ, moving);
      traversalRef.current = tr;
    }
    if (tr && cw) {
      const stillActive = stepTraversal(tr, dt, cw, volumes, dirX, dirZ, moving);
      if (!stillActive) {
        traversalRef.current = null;
        currentKeyRef.current = "__action_end__"; // force loco crossfade next frame
      }
    }
    const traversing = !!traversalRef.current;

    // ── Start a one-shot action from queued input (grounded, none active) ──
    // LMB melee is only used when NO firearm is equipped — otherwise LMB fires.
    if (!traversing && !actionRef.current && playerRef.grounded) {
      if (input.rollQueued && aiming) {
        beginDodgeRoll(input.rollDir === "left" ? "left" : "right");
      } else if (input.abilityDodgeQueued) {
        beginDodgeRoll(input.abilityDodgeDir === "left" ? "left" : "right");
      } else if (input.heavyQueued) {
        if (animProfileRef.current === "baked-bip001") {
          playBakedOneShot(playPackClips(kitPackRef.current).attack, 1);
        } else {
          startAction("melee", 1, 0);
        }
      } else if ((input.meleeQueued || input.abilityMeleeQueued) && !isFirearm) {
        if (animProfileRef.current === "baked-bip001") {
          playBakedOneShot(playPackClips(kitPackRef.current).attack, 0.85);
        } else {
          startAction("melee", 0, 0);
        }
      } else if (input.throwQueued || input.abilityGrenadeQueued) {
        startAction("throw", 0, 0);
      } else if (kitWeaponsRef.current && input.abilitySpellQueued) {
        fireToonSpell(input.abilitySpellQueued);
      } else if (
        kitWeaponsRef.current &&
        (kitPackRef.current === "magic") &&
        input.fireDown &&
        !prevFireDownRef.current
      ) {
        fireToonSpell("frost");
      }
    }
    input.rollQueued = false;
    input.abilityDodgeQueued = false;
    input.meleeQueued = false;
    input.heavyQueued = false;
    input.abilityMeleeQueued = false;
    input.throwQueued = false;
    input.abilityGrenadeQueued = false;
    input.abilityFocusQueued = false;
    input.abilitySpellQueued = null;
    input.interactQueued = false;

    // ── Fire — firearm, has ammo, not reloading. Semi-automatic weapons fire
    // ONCE per fresh trigger press (rising edge); full-auto keeps firing while
    // the trigger is held (the AK is the only full-auto weapon in the pack). The
    // fireRate cooldown caps the cadence either way.
    fireCooldownRef.current -= dt;
    const reloadActive = actionRef.current?.kind === "reload";
    const triggerEdge = input.fireDown && !prevFireDownRef.current;
    const wantsFire = wdef?.semiAuto ? triggerEdge : input.fireDown;
    if (
      isFirearm &&
      wdef &&
      wantsFire &&
      !reloadActive &&
      !isReloading() &&
      fireCooldownRef.current <= 0 &&
      ammoFor(wdef.id) > 0
    ) {
      syncWeaponAimPose(state.camera, aiming, speed01, state.clock.elapsedTime);
      fireOnce(wdef, state.camera);
      fireCooldownRef.current = 1 / (wdef.fireRate ?? 4);
    }
    prevFireDownRef.current = input.fireDown;

    const action = actionRef.current;

    // Normal kinematic movement / jump / gravity — only when NOT traversing.
    if (!traversing) {
      // Normal input movement is suppressed while a planting action plays (roll
      // drives its own displacement below; melee/throw/reload stay planted).
      // Firing allows movement (`allowMove`) so you can run-and-gun / strafe.
      if ((!action || action.allowMove) && moving) {
        let mvx = dirX * moveSpeed * dt;
        let mvz = dirZ * moveSpeed * dt;
        if (cw) {
          const r = cw.moveHorizontal(
            playerPos.x,
            playerPos.y + BODY_MID,
            playerPos.z,
            mvx,
            mvz,
            BODY_RADIUS,
          );
          mvx = r.dx;
          mvz = r.dz;
        }
        playerPos.x += mvx;
        playerPos.z += mvz;
      }

      // Jump (no new jump can start mid-action).
      if (input.jumpQueued && playerRef.grounded && !action) {
        velYRef.current = JUMP_VELOCITY;
        playerRef.grounded = false;
      }
      input.jumpQueued = false;

      // Vertical resolve against the sampled ground (flat base when no course /
      // no hit). resolveVertical handles gravity, ground-snap and step-up.
      const gy = cw ? (cw.groundY(playerPos.x, playerPos.z, playerPos.y) ?? 0) : 0;
      const rv = resolveVertical(
        playerPos.y,
        velYRef.current,
        gy,
        dt,
        GRAVITY,
        STEP_UP,
      );
      playerPos.y = rv.y;
      velYRef.current = rv.velY;
      playerRef.grounded = rv.grounded;
    } else {
      input.jumpQueued = false;
    }

    // ── Advance the active action (displacement / projectile / completion) ──
    if (action) {
      action.t += dt;
      // Roll is currently the ONLY action that drives body displacement (and the
      // only one with ownsDisplacement: true, so the recenter stands down for it).
      // Any future displacement-owning action MUST set ownsDisplacement in
      // startAction, or the recenter will fight its movement.
      if (action.kind === "roll") {
        const u = Math.min(1, action.t / action.dur);
        const env = Math.sin(u * Math.PI); // 0 → 1 → 0 ease
        playerPos.x += action.dirX * ROLL_SPEED * env * dt;
        playerPos.z += action.dirZ * ROLL_SPEED * env * dt;
        const base = baseScaleRef.current;
        const side = action.rollSide ?? 1;
        g.scale.set(base * side, base, base);
      } else if (
        action.kind === "throw" &&
        !action.spawned &&
        action.t >= THROW_RELEASE
      ) {
        action.spawned = true;
        const hand = rightHandRef.current;
        if (hand) hand.getWorldPosition(_handPos);
        else _handPos.set(playerPos.x, playerPos.y + 1.4, playerPos.z);
        const y = aiming ? camState.yaw : playerRef.yaw;
        _throwVel.set(Math.sin(y) * THROW_FWD, THROW_UP, Math.cos(y) * THROW_FWD);
        spawnGrenade(_handPos, _throwVel);
      }
      if (action.t >= action.dur) {
        // Reload completes → refill the equipped gun's magazine.
        if (action.kind === "reload" && weaponDefRef.current) {
          finishReload(weaponDefRef.current.id);
        }
        if (action.kind === "roll") {
          const base = baseScaleRef.current;
          g.scale.setScalar(base);
        }
        animDirectorRef.current?.clearOverlay(0.12);
        actionRef.current = null;
        currentKeyRef.current = "__action_end__"; // force loco crossfade next frame
      }
    }

    sampleBarrelAim(state.camera, aiming);
    const aimYaw = yawFromDir(_aimDir);

    // ── Facing (traversal drives its own yaw inside stepTraversal) ───────
    // Aiming OR firing locks body yaw to barrel line toward crosshair focal.
    // Dodge rolls lock yaw for the whole clip so root spin in the FBX doesn't
    // fight the controller.
    if (!traversing) {
      if (action?.kind === "roll" && action.lockYaw !== undefined) {
        playerRef.yaw = action.lockYaw;
      } else {
        let targetYaw = playerRef.yaw;
        if (aiming || (isFirearm && input.fireDown)) {
          targetYaw = aimYaw;
        }
        else if (moving && (!action || action.allowMove))
          targetYaw = Math.atan2(dirX, dirZ);
        playerRef.yaw +=
          angleDelta(playerRef.yaw, targetYaw) * (1 - Math.exp(-12 * dt));
      }
    }

    const rig = rigRef.current;
    if (rig) {
      rig.position.set(playerPos.x, playerPos.y, playerPos.z);
      rig.rotation.y = playerRef.yaw;
    }
    // Re-apply the loader's auto-centering (previously discarded by writing
    // g.position directly) plus the user's persisted character offset, in the
    // rig's LOCAL frame so it rotates with facing and keeps the body centered on
    // its ground ring.
    const cbase = modelBaseRef.current;
    const coff = getCharacterState().offset;
    const center = centerOffsetRef.current;
    g.position.set(
      cbase.x + coff[0] + center.x,
      cbase.y + coff[1] + racalvinSinkRef.current,
      cbase.z + coff[2] + center.z,
    );
    playerRef.headHeight = 1.55;

    // ── Locomotion (8-way + gait blend; always on — overlays scale it down) ──
    if (!traversing) {
      const blend = animDirectorRef.current?.loco;
      const isBaked = animProfileRef.current === "baked-bip001";
      const stance: FireStance | "none" =
        isFirearm && wdef
          ? weaponStance(wdef.kind)
          : input.pistol
            ? "pistol"
            : "none";
      const sin = Math.sin(playerRef.yaw);
      const cos = Math.cos(playerRef.yaw);
      const lx = dirX * cos - dirZ * sin;
      const lz = dirX * sin + dirZ * cos;
      const ldir = classifyDir(lx, lz);
      const locoCtx = {
        stance,
        crouch: input.crouch,
        aiming,
        pistolToggle: input.pistol,
      };
      const stanceChanged = lastStanceRef.current !== stance;
      const aimChanged = lastAimingRef.current !== aiming;
      lastStanceRef.current = stance;
      lastAimingRef.current = aiming;
      const stanceFade = stanceChanged ? 0.38 : aimChanged ? 0.28 : 0.15;
      blend?.setAiming(aiming);

      if (animProfileRef.current === "gltf-native") {
        const key = !playerRef.grounded
          ? "run"
          : !moving
            ? "idle"
            : tier === "sprint" || tier === "run"
              ? "run"
              : "walk";
        crossfadeTo(key);
      } else if (isBaked) {
        const kitClips = kitWeaponsRef.current ? playPackClips(kitPackRef.current) : null;
        const bakedRel = (band: LocoBand) => {
          if (kitClips) {
            if (band === "idle") return kitClips.idle;
            if (band === "walk") return kitClips.walk;
            return kitClips.run;
          }
          return resolveBakedLocoBand(band === "sprint" ? "run" : band, ldir, stance);
        };
        if (!playerRef.grounded) {
          crossfadeToBaked(bakedRel("run"), stanceFade);
        } else if (!moving) {
          crossfadeToBaked(bakedRel("idle"), stanceFade);
        } else if (blend) {
          blend.setBlend(ldir, (band: LocoBand) => bakedRel(band));
          blend.setGaitTarget(computeGaitTarget(speed01, input.sprint, moving));
          currentKeyRef.current = `blend:baked:${ldir}`;
          blend.setBlend(
            ldir,
            (band: LocoBand) => bakedRel(band),
            stanceFade,
          );
          blend.setGaitTarget(
            gaitTargetWhileAiming(
              computeGaitTarget(speed01, input.sprint, moving),
              aiming,
              wdef?.kind ?? null,
            ),
          );
          blend.update(dt);
          currentKeyRef.current = `blend:baked:${stance}:${ldir}`;
        }
      } else if (!playerRef.grounded) {
        const jumpKey =
          stance === "rifle"
            ? RIFLE.jump
            : stance === "shotgun"
              ? SHOTGUN.jump
              : LOCO.jumpLoop;
        crossfadeTo(jumpKey, stanceFade);
      } else if (!moving) {
        let idleKey: string;
        if (
          stance === "rifle" ||
          stance === "shotgun" ||
          stance === "bow" ||
          stance === "pistol"
        ) {
          if (stance === "bow" && !aiming) idleKey = BOW.idle;
          else if (stance === "bow" && aiming && input.fireDown) idleKey = BOW.overdraw;
          else if (stance === "bow" && aiming) idleKey = BOW.draw;
          else if (stance === "pistol" && input.crouch) idleKey = PISTOL.idleKneel;
          else idleKey = stanceIdleKey(stance);
        }
        else
          idleKey = input.crouch
            ? aiming
              ? LOCO.idleCrouchAim
              : LOCO.idleCrouch
            : aiming
              ? LOCO.idleAim
              : LOCO.idle;
        crossfadeTo(idleKey, stanceFade);
      } else if (blend) {
        blend.setBlend(
          ldir,
          (band: LocoBand, dir) => resolveLocoBand(band, dir, locoCtx),
          stanceFade,
        );
        blend.setGaitTarget(
          gaitTargetWhileAiming(
            computeGaitTarget(speed01, input.sprint, moving),
            aiming,
            wdef?.kind ?? null,
          ),
        );
        blend.setGaitTarget(computeGaitTarget(speed01, input.sprint, moving));
        currentKeyRef.current = `blend:${isRacalvin ? "rac:" : ""}${ldir}`;
        blend.update(dt);
        currentKeyRef.current = `blend:${stance}:${ldir}`;
      }
    }

    animDirectorRef.current?.update(dt);

    // ── Foot IK: plant feet on terrain after the mixer poses the skeleton ──
    const footIk = footIkRigRef.current;
    const footIkActive =
      playerRef.grounded &&
      !traversing &&
      actionRef.current?.ownsDisplacement !== true;
    if (footIk) {
      const cwFoot = courseRefs.collision;
      footIk.apply(
        (x, y, z) => {
          if (cwFoot) {
            const gy = cwFoot.groundY(x, z, y + FOOT_IK.rayUp);
            if (gy != null) return gy;
          }
          return GROUND_Y;
        },
        footIkActive,
        dt,
        FOOT_IK,
      );
    }

    // ── Racalvin ground sink: lower the model when posed feet float above y=0 ──
    // Mixamo pistol retarget can leave feet ~0.6 m up even after foot IK; this
    // pulls the whole body down in rig-local Y so soles meet the floor/ring.
    if (animProfileRef.current === "racalvin-fbx" && playerRef.grounded && !traversing) {
      const lf = leftFootRef.current;
      const rf = rightFootRef.current;
      if (lf && rf) {
        lf.getWorldPosition(_footA);
        rf.getWorldPosition(_footB);
        const minFoot = Math.min(_footA.y, _footB.y);
        const cwSink = courseRefs.collision;
        const gy = cwSink
          ? (cwSink.groundY(playerPos.x, playerPos.z, playerPos.y + 1) ?? GROUND_Y)
          : GROUND_Y;
        racalvinSinkRef.current = groundSinkStep(
          racalvinSinkRef.current,
          minFoot - gy,
          dt,
        );
      }
    } else if (racalvinSinkRef.current !== 0) {
      racalvinSinkRef.current = decayToZero(racalvinSinkRef.current, dt, 12);
    }
    g.position.y = cbase.y + coff[1] + racalvinSinkRef.current;

    // ── Keep the body centered between its feet on the ground ring ────────
    // The mixer just posed the skeleton; off-center clip authoring (aim leans,
    // strafes) or residual root motion can drift the body off its ring.
    // Anchor on the skeleton ROOT (hips) — the natural parent that sits between
    // the feet and moves smoothly — and ease the model so the hips sit on the
    // rig origin (the ring center). Tracking the root instead of the swinging
    // foot-midpoint avoids the per-stride lurch where the body chased whichever
    // spot the feet happened to average to.
    // Actions that own their own displacement (the dodge roll) and traversal opt
    // OUT — their offset decays back to zero. Stationary actions (reload / melee /
    // throw) keep the recenter ON so the body stays planted: a one-shot clip
    // authored off the rig origin (its first-frame hips XZ, which makeInPlace
    // preserves) would otherwise snap the body metres sideways the instant the
    // action starts — the reload "teleport".
    const hips = hipsRef.current;
    const recenterSuppressed = actionRef.current?.ownsDisplacement === true;
    if (hips && rig && !recenterSuppressed && !traversing) {
      hips.getWorldPosition(_hips);
      rig.worldToLocal(_hips); // express in the ring's local frame
      // Deadzone the residual so a stance's natural hip lean isn't "corrected"
      // (which would drag the planted feet during a crossfade) — only drift
      // beyond RECENTER_DEADZONE is pulled back toward the ring centre.
      center.x = recenterStep(center.x, deadzone(_hips.x, RECENTER_DEADZONE), dt, RECENTER_K);
      center.z = recenterStep(center.z, deadzone(_hips.z, RECENTER_DEADZONE), dt, RECENTER_K);
      g.position.x = cbase.x + coff[0] + center.x;
      g.position.z = cbase.z + coff[2] + center.z;
    } else if (center.x !== 0 || center.z !== 0) {
      center.x = decayToZero(center.x, dt, RECENTER_K);
      center.z = decayToZero(center.z, dt, RECENTER_K);
      g.position.x = cbase.x + coff[0] + center.x;
      g.position.z = cbase.z + coff[2] + center.z;
    }

    // ── Weapon attach + barrel IK + muzzle tip (post-mixer) ───────────────
    syncWeaponAimPose(state.camera, aiming, speed01, state.clock.elapsedTime);


    const bowLine = bowStringLineRef.current;
    const bowTips = bowTipsRef.current;
    const bowMesh = weaponRef.current;
    const la = leftArmRef.current;
    const lf = leftForeArmRef.current;
    const lh = leftHandRef.current;
    if (
      wdef?.kind === "bow" &&
      bowLine &&
      bowTips &&
      bowMesh &&
      la &&
      lf &&
      lh
    ) {
      const drawFrac = aiming ? (input.fireDown ? 1 : 0.72) : 0;
      const nock = applyBowDrawIk({
        bow: bowMesh,
        tips: bowTips,
        drawUpper: la,
        drawFore: lf,
        drawHand: lh,
        drawFrac,
      });
      updateBowStringLine(bowLine, bowMesh, bowTips, nock);
    } else if (bowLine) {
      bowLine.visible = false;
    }

    // ── Hang grip IK (post-mixer): pin BOTH hands to the hoop/monkey-bar grips ──
    const trIk = traversalRef.current;
    if (trIk && trIk.gripL && trIk.gripR) {
      const la = leftArmRef.current;
      const lf = leftForeArmRef.current;
      const lh = leftHandRef.current;
      if (la && lf && lh) {
        _grip.set(trIk.gripL.x, trIk.gripL.y, trIk.gripL.z);
        solveTwoBoneIk(la, lf, lh, _grip);
      }
      const ra = rightArmRef.current;
      const rf = rightForeArmRef.current;
      const rh = rightHandRef.current;
      if (ra && rf && rh) {
        _grip2.set(trIk.gripR.x, trIk.gripR.y, trIk.gripR.z);
        solveTwoBoneIk(ra, rf, rh, _grip2);
      }
    }

    // Additive fire overlay finished → stop it so its influence returns to zero
    // and the body fully resumes locomotion (the next shot replays it).
    const fo = fireOverlayActionRef.current;
    if (fo && !fo.isRunning()) fo.stop();

    // Looping previews end only when toggled off in the Anim panel (useEffect).
  });

  // Keep a stable damp import reference (used above) — no-op guard.
  void damp;

  return group ? (
    <group ref={rigRef}>
      <primitive object={group} />
    </group>
  ) : null;
}
