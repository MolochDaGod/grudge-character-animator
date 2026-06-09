import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CapsuleCollider, RigidBody, type RapierRigidBody } from "@react-three/rapier";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import {
  ANIM_PACK_CLIPS,
  asAnimPack,
  getPreset,
  loadBakedClip,
  loadBodyTexture,
  loadCharacterModel,
  applyBodyTexture,
  applyGearPreset,
  RACE_ASSETS,
  SPRINT_CLIP,
  type PresetId,
  type RaceId,
} from "@workspace/character-kit";
import {
  attack,
  camState,
  dodge,
  hat,
  moveInput,
  playerPos,
  preview,
  skillCast,
  type DodgeDir,
} from "./worldStore";
import { AnimationDirector } from "./animDirector";

const MOVE_SPEED = 3.4; // units/s (run)
const SPRINT_MULT = 1.75; // Shift-held sprint multiplier
const FACE_TURN_RATE = 10; // body turn smoothing (1/s); frame-rate independent
const FADE = 0.18;

// Shared walk clip (generic across animPacks) feeds the locomotion blend tree's
// middle band so accel/decel ramps through a walk instead of snapping idle↔run.
const WALK_CLIP = "locomotion/walking";

// Dodge/evade: a brief physics impulse + a directional roll clip. The clips are
// baked rotation-only (no XZ root motion), so the lateral travel comes entirely
// from the impulse below; the clip just sells the move.
const DODGE_SPEED = 7.6; // units/s burst
const DODGE_TIME = 0.4; // seconds the burst is applied
const DODGE_CLIPS: Record<DodgeDir, string> = {
  f: "locomotion/dodging",
  b: "locomotion/dodge_backward",
  l: "longbow/standing dodge left",
  r: "longbow/standing dodge right",
};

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

function lerpAngle(a: number, b: number, t: number): number {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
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
export function GameCharacter({ race, presetId }: { race: RaceId; presetId: PresetId }) {
  const bodyRef = useRef<RapierRigidBody>(null);
  const facingRef = useRef<THREE.Group>(null);

  const dirRef = useRef<AnimationDirector | null>(null);
  const attackClipRef = useRef<THREE.AnimationClip | null>(null);
  const faceYawRef = useRef(0);
  const faceInitRef = useRef(false); // snap facing to camera-forward on first frame / after reload

  // Runtime-loaded baked clips shared across the preview / skill / dodge channels.
  const clipCacheRef = useRef<Map<string, THREE.AnimationClip>>(new Map());

  // Edge-trigger tokens (last consumed) + monotonic async-load guards per channel.
  const previewTokenRef = useRef(0);
  const previewReqRef = useRef(0);
  const skillTokenRef = useRef(0);
  const skillReqRef = useRef(0);
  const dodgeTokenRef = useRef(0);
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
  const startPreview = (rel: string, loop: boolean): void => {
    const reqId = ++previewReqRef.current;
    const go = (clip: THREE.AnimationClip): void => {
      if (reqId !== previewReqRef.current) return; // superseded by a newer request
      const d = dirRef.current;
      if (!d) return;
      if (loop) d.playLoop(clip, FADE);
      else d.playOneShot(clip, { fade: FADE });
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
  const castSkill = (rel: string): void => {
    const reqId = ++skillReqRef.current;
    const go = (clip: THREE.AnimationClip): void => {
      if (reqId !== skillReqRef.current) return;
      dirRef.current?.requestOneShot(clip, { fade: FADE });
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
    dodgeVelRef.current.set(vx * DODGE_SPEED, 0, vz * DODGE_SPEED);
    dodgeTimerRef.current = DODGE_TIME;
    // Face the dodge direction, except a pure backstep keeps the current facing.
    if (dir !== "b") {
      faceYawRef.current = Math.atan2(vx, vz);
      faceInitRef.current = true;
    }
    const rel = DODGE_CLIPS[dir];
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

  useEffect(() => {
    let cancelled = false;
    faceInitRef.current = false; // re-snap facing (back to camera) for the reloaded character
    let localMixer: THREE.AnimationMixer | null = null;
    let localGroup: THREE.Object3D | null = null;

    (async () => {
      const asset = RACE_ASSETS[race];
      const preset = getPreset(race, presetId);
      const pack = ANIM_PACK_CLIPS[asAnimPack(preset.animPack)];

      const [loaded, texture, idleClip, walkClip, runClip, sprintClip, attackClip] =
        await Promise.all([
          loadCharacterModel(asset.modelUrl),
          loadBodyTexture(asset.textureUrl),
          loadBakedClip(pack.idle),
          loadBakedClip(WALK_CLIP),
          loadBakedClip(pack.run),
          loadBakedClip(SPRINT_CLIP),
          loadBakedClip(pack.attack),
        ]);

      if (cancelled || !facingRef.current) {
        disposeGroup(loaded.group);
        texture.dispose();
        return;
      }

      applyBodyTexture(loaded.group, texture);
      applyGearPreset(loaded.group, preset.visibleMeshes);
      facingRef.current.add(loaded.group);
      localGroup = loaded.group;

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

      const mixer = loaded.mixer;
      localMixer = mixer;
      const director = new AnimationDirector(mixer, {
        idle: idleClip,
        walk: walkClip,
        run: runClip,
        sprint: sprintClip,
      });
      attackClipRef.current = attackClip;
      dirRef.current = director;

      // Snapshot the trigger tokens so a request issued before this character
      // finished loading (or a stale token after a reload) doesn't fire spuriously.
      previewTokenRef.current = preview.token;
      dodgeTokenRef.current = dodge.token;
      skillTokenRef.current = skillCast.token;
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
      hatAnchorRef.current = hatTunerRef.current = hatScalerRef.current = null;
      dirRef.current?.dispose();
      dirRef.current = null;
      attackClipRef.current = null;
      localMixer?.stopAllAction();
      if (localGroup) {
        localGroup.parent?.remove(localGroup);
        disposeGroup(localGroup);
      }
      faceInitRef.current = false;
      dodgeTimerRef.current = 0;
    };
  }, [race, presetId]);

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
      if (skillCast.token !== skillTokenRef.current) {
        skillTokenRef.current = skillCast.token;
        if (skillCast.rel) castSkill(skillCast.rel);
      }
      if (attack.requested) {
        attack.requested = false;
        const clip = attackClipRef.current;
        if (clip) d.requestOneShot(clip, { fade: FADE });
      }
      if (preview.token !== previewTokenRef.current) {
        previewTokenRef.current = preview.token;
        if (preview.rel) startPreview(preview.rel, preview.loop);
        else stopPreview();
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
      if (dodging) {
        dodgeTimerRef.current -= delta;
        body.setLinvel({ x: dodgeVelRef.current.x, y: lin.y, z: dodgeVelRef.current.z }, true);
        // Loco target idles beneath the dodge overlay; the overlay covers visuals.
        gaitMoving = false;
      } else {
        const speed = moving && moveInput.sprint ? MOVE_SPEED * SPRINT_MULT : MOVE_SPEED;
        body.setLinvel({ x: dx * speed, y: lin.y, z: dz * speed }, true);
        gaitMoving = moving;
      }

      if (facingRef.current) {
        // The model rests facing +Z (toward the default camera — correct for the
        // lab). In the world we want its BACK to the camera at rest: face the
        // movement heading while moving, else camera-forward (away from camera).
        if (dodging) {
          facingRef.current.rotation.y = faceYawRef.current + MODEL_FORWARD_OFFSET;
        } else {
          const camFwdYaw = Math.atan2(-Math.sin(yaw), -Math.cos(yaw));
          const targetYaw = moving ? Math.atan2(dx, dz) : camFwdYaw;
          if (!faceInitRef.current) {
            // Snap on the first frame (and after a reload) so the character starts
            // already facing away from the camera instead of spinning 180° from 0.
            faceYawRef.current = targetYaw;
            faceInitRef.current = true;
          } else {
            const turn = 1 - Math.exp(-FACE_TURN_RATE * delta);
            faceYawRef.current = lerpAngle(faceYawRef.current, targetYaw, turn);
          }
          facingRef.current.rotation.y = faceYawRef.current + MODEL_FORWARD_OFFSET;
        }
      }

      const t = body.translation();
      playerPos.set(t.x, t.y, t.z);
    }

    // ── Drive the director ─────────────────────────────────────────────────────
    if (d) {
      // Walking away from a held looping preview returns to locomotion (intuitive).
      if (d.loopActive && gaitMoving) stopPreview();
      d.setGaitTarget(gaitMoving, moveInput.sprint);
      d.update(delta);
    }
  });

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
        <group ref={facingRef} />
      </group>
    </RigidBody>
  );
}
