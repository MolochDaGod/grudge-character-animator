import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  loadGameCharacter,
  disposeLoadedCharacter,
  loadHeavyClip,
  loadWeaponMesh,
  disposeWeaponMesh,
  findBoneBySuffix,
  solveTwoBoneIk,
  WEAPONS_BY_ID,
  HEAVY_CLIPS_BY_KEY,
  LOCO,
  locoClipKey,
  type HeavyClip,
  type WeaponDef,
} from "@workspace/character-kit";
import { camera as camState, input, pollGamepad } from "../controller/inputState";
import {
  angleDelta,
  classifyDir,
  damp,
  speedTier,
  yawToWorld,
} from "../controller/tpsMath";
import { playerPos, playerRef } from "./worldRefs";
import { getWeaponState, subscribeWeaponState } from "./weaponState";

// Mixamo bone suffixes on the Heavy rig (prefix is "mixamorig:").
const BONE_RIGHT_HAND = "RightHand";
const BONE_LEFT_ARM = "LeftArm"; // upper arm (IK root)
const BONE_LEFT_FOREARM = "LeftForeArm"; // elbow
const BONE_LEFT_HAND = "LeftHand"; // tip

// Module scratch — reused each frame for the grip-IK target (no per-frame alloc).
const _grip = new THREE.Vector3();

const SPEED_BY_TIER = { walk: 1.7, run: 3.4, sprint: 5.6 } as const;
const CROUCH_SPEED = 1.0;
const GRAVITY = -18;
const JUMP_VELOCITY = 6.2;

interface RigProps {
  /** Which playable model to load (Heavy or a WW2 soldier skin). */
  characterId: string;
  /** When set, a one-shot preview clip plays once over locomotion. */
  previewKey?: string | null;
  onPreviewDone?: () => void;
  onReady?: (meshNames: string[]) => void;
  onError?: (message: string) => void;
}

export function HeavyRig({
  characterId,
  previewKey,
  onPreviewDone,
  onReady,
  onError,
}: RigProps) {
  const [group, setGroup] = useState<THREE.Group | null>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionsRef = useRef(new Map<string, THREE.AnimationAction>());
  const loadingRef = useRef(new Set<string>());
  const currentKeyRef = useRef<string>(LOCO.idle);
  const velYRef = useRef(0);
  const previewActionRef = useRef<THREE.AnimationAction | null>(null);
  const previewKeyRef = useRef<string | null>(null);

  // Weapon attach + grip-IK refs.
  const rightHandRef = useRef<THREE.Object3D | null>(null);
  const leftArmRef = useRef<THREE.Object3D | null>(null);
  const leftForeArmRef = useRef<THREE.Object3D | null>(null);
  const leftHandRef = useRef<THREE.Object3D | null>(null);
  const weaponRef = useRef<THREE.Mesh | null>(null);
  const weaponDefRef = useRef<WeaponDef | null>(null);
  const weaponLoadTokenRef = useRef(0);

  // Re-render when the tuner changes weapon/enabled so the load effect re-runs.
  const tuner = useSyncExternalStore(subscribeWeaponState, getWeaponState, getWeaponState);

  useEffect(() => {
    let cancelled = false;
    let loadedGroup: THREE.Group | null = null;
    loadGameCharacter(characterId)
      .then((loaded) => {
        if (cancelled) {
          // Unmounted / character switched mid-load — release immediately.
          disposeLoadedCharacter(loaded.group);
          return;
        }
        loadedGroup = loaded.group;
        mixerRef.current = loaded.mixer;
        rightHandRef.current = findBoneBySuffix(loaded.group, BONE_RIGHT_HAND) ?? null;
        leftArmRef.current = findBoneBySuffix(loaded.group, BONE_LEFT_ARM) ?? null;
        leftForeArmRef.current = findBoneBySuffix(loaded.group, BONE_LEFT_FOREARM) ?? null;
        leftHandRef.current = findBoneBySuffix(loaded.group, BONE_LEFT_HAND) ?? null;
        setGroup(loaded.group);
        onReady?.(loaded.meshNames);
      })
      .catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : String(err);
        onError?.(msg);
      });
    return () => {
      cancelled = true;
      mixerRef.current?.stopAllAction();
      mixerRef.current = null;
      actionsRef.current.clear();
      if (loadedGroup) disposeLoadedCharacter(loadedGroup);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [characterId]);

  // Lazily ensure an AnimationAction exists for a clip key. Kicks off an async
  // load if needed and returns the action once available (null while loading).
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

  function crossfadeTo(key: string): void {
    if (key === currentKeyRef.current) return;
    const next = ensureAction(key);
    if (!next) return; // not loaded yet — keep current
    const prevKey = currentKeyRef.current;
    const prev = actionsRef.current.get(prevKey);
    next.reset();
    next.enabled = true;
    next.setEffectiveWeight(1);
    next.fadeIn(0.18);
    next.play();
    if (prev && prev !== next) prev.fadeOut(0.18);
    currentKeyRef.current = key;
  }

  // Preview one-shot handling.
  useEffect(() => {
    const mixer = mixerRef.current;
    if (!previewKey || !mixer) {
      previewKeyRef.current = null;
      return;
    }
    const clip = HEAVY_CLIPS_BY_KEY[previewKey];
    if (!clip) return;
    previewKeyRef.current = previewKey;
    loadHeavyClip(clip).then((animClip) => {
      if (previewKeyRef.current !== previewKey) return;
      const action = mixer.clipAction(animClip);
      action.reset();
      action.loop = clip.loop ? THREE.LoopRepeat : THREE.LoopOnce;
      action.clampWhenFinished = false;
      action.setEffectiveWeight(1);
      action.fadeIn(0.15);
      action.play();
      previewActionRef.current = action;
    });
    return () => {
      const action = previewActionRef.current;
      if (action) action.fadeOut(0.15);
      previewActionRef.current = null;
    };
  }, [previewKey]);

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
    }
    if (!wantId) return;
    const def = WEAPONS_BY_ID[wantId];
    if (!def) return;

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
  }, [group, tuner.enabled, tuner.weaponId]);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const mixer = mixerRef.current;
    const g = group;
    if (!mixer || !g) return;

    pollGamepad(dt);

    // ── Movement (kinematic) ─────────────────────────────────────────
    const fwd = input.forward;
    const rgt = input.right;
    const speed01 = Math.min(1, Math.hypot(fwd, rgt));
    const world = yawToWorld(rgt, fwd, camState.yaw);
    const worldLen = Math.hypot(world.x, world.z) || 1;
    const dirX = world.x / worldLen;
    const dirZ = world.z / worldLen;

    const tier = speedTier(speed01, input.sprint);
    const moving = tier !== "idle";
    const moveSpeed = input.crouch
      ? CROUCH_SPEED
      : tier === "idle"
        ? 0
        : SPEED_BY_TIER[tier];

    if (moving) {
      playerPos.x += dirX * moveSpeed * dt;
      playerPos.z += dirZ * moveSpeed * dt;
    }

    // Jump + gravity.
    if (input.jumpQueued && playerRef.grounded) {
      velYRef.current = JUMP_VELOCITY;
      playerRef.grounded = false;
    }
    input.jumpQueued = false;
    if (!playerRef.grounded) {
      velYRef.current += GRAVITY * dt;
      playerPos.y += velYRef.current * dt;
      if (playerPos.y <= 0) {
        playerPos.y = 0;
        velYRef.current = 0;
        playerRef.grounded = true;
      }
    }

    // ── Facing ───────────────────────────────────────────────────────
    const aiming = input.aim;
    let targetYaw = playerRef.yaw;
    if (aiming) targetYaw = camState.yaw;
    else if (moving) targetYaw = Math.atan2(dirX, dirZ);
    playerRef.yaw += angleDelta(playerRef.yaw, targetYaw) * (1 - Math.exp(-12 * dt));

    g.position.set(playerPos.x, playerPos.y, playerPos.z);
    g.rotation.y = playerRef.yaw;
    playerRef.headHeight = 1.55;

    // ── Locomotion clip selection ────────────────────────────────────
    if (!previewActionRef.current) {
      let key: string;
      if (!playerRef.grounded) {
        key = LOCO.jumpLoop;
      } else if (!moving) {
        key = input.crouch
          ? aiming
            ? LOCO.idleCrouchAim
            : LOCO.idleCrouch
          : aiming
            ? LOCO.idleAim
            : LOCO.idle;
      } else {
        // Local-frame movement (relative to facing) → 8-way direction. Negate the
        // strafe axis so the character's own right (screen-right = world -X) maps
        // to a positive lx, matching classifyDir's "right+" convention.
        const sin = Math.sin(playerRef.yaw);
        const cos = Math.cos(playerRef.yaw);
        const lx = -(dirX * cos - dirZ * sin);
        const lz = dirX * sin + dirZ * cos;
        const dir = aiming ? classifyDir(lx, lz) : "forward";
        key = locoClipKey(tier, dir, input.crouch);
      }
      crossfadeTo(key);
    }

    mixer.update(dt);

    // ── Weapon attach offset + two-hand grip IK (post-mixer) ─────────────
    // The mixer just overwrote every bone, so re-seat the weapon's local
    // transform and pin the support hand AFTER it, every frame.
    const weapon = weaponRef.current;
    const def = weaponDefRef.current;
    if (weapon && def) {
      const ov = tuner.overrides[def.id];
      if (ov) {
        weapon.position.set(ov.attachPos[0], ov.attachPos[1], ov.attachPos[2]);
        weapon.rotation.set(
          THREE.MathUtils.degToRad(ov.attachRotDeg[0]),
          THREE.MathUtils.degToRad(ov.attachRotDeg[1]),
          THREE.MathUtils.degToRad(ov.attachRotDeg[2]),
        );
        weapon.scale.setScalar(ov.attachScale);
        weapon.updateWorldMatrix(true, false);

        // Support-hand grip: drive the left arm so its hand reaches the
        // weapon's foregrip point (in weapon-local space → world).
        const arm = leftArmRef.current;
        const fore = leftForeArmRef.current;
        const hand = leftHandRef.current;
        if (def.twoHanded && tuner.gripIk && arm && fore && hand) {
          _grip.set(ov.foregrip[0], ov.foregrip[1], ov.foregrip[2]);
          weapon.localToWorld(_grip);
          solveTwoBoneIk(arm, fore, hand, _grip);
        }
      }
    }

    // Detect preview one-shot completion.
    const pa = previewActionRef.current;
    if (pa && !pa.isRunning()) {
      previewActionRef.current = null;
      previewKeyRef.current = null;
      onPreviewDone?.();
    }
  });

  // Keep a stable damp import reference (used above) — no-op guard.
  void damp;

  return group ? <primitive object={group} /> : null;
}
