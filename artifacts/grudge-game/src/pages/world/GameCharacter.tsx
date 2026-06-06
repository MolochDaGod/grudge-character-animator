import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CapsuleCollider, RigidBody, type RapierRigidBody } from "@react-three/rapier";
import * as THREE from "three";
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
  type PresetId,
  type RaceId,
} from "@workspace/character-kit";
import { attack, camState, moveInput, playerPos } from "./worldStore";

const MOVE_SPEED = 3.4; // units/s (walk)
const SPRINT_MULT = 1.75; // Shift-held run multiplier
const SPRINT_ANIM_SCALE = 1.4; // speed up the run clip while sprinting
const FACE_LERP = 0.18;
const FADE = 0.18;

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

interface Actions {
  idle: THREE.AnimationAction;
  run: THREE.AnimationAction;
  attack: THREE.AnimationAction;
}

// The REAL equipment-driven character: race FBX -> unified skeleton -> gear
// preset (armour + weapon meshes) -> body atlas -> animPack clips (idle/run +
// attack). Driven each frame by the worldStore input as a dynamic Rapier capsule
// (locked rotations; we steer it via linear velocity and face the model toward
// movement). Reloads whenever race or class preset changes.
export function GameCharacter({ race, presetId }: { race: RaceId; presetId: PresetId }) {
  const bodyRef = useRef<RapierRigidBody>(null);
  const facingRef = useRef<THREE.Group>(null);

  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionsRef = useRef<Actions | null>(null);
  const activeRef = useRef<THREE.AnimationAction | null>(null);
  const lockedRef = useRef(false); // attack playing -> don't switch locomotion
  const faceYawRef = useRef(0);

  useEffect(() => {
    let cancelled = false;
    let localMixer: THREE.AnimationMixer | null = null;
    let localGroup: THREE.Object3D | null = null;
    let onFinished: ((e: { action: THREE.AnimationAction }) => void) | null = null;

    (async () => {
      const asset = RACE_ASSETS[race];
      const preset = getPreset(race, presetId);
      const pack = ANIM_PACK_CLIPS[asAnimPack(preset.animPack)];

      const [loaded, texture, idleClip, runClip, attackClip] = await Promise.all([
        loadCharacterModel(asset.modelUrl),
        loadBodyTexture(asset.textureUrl),
        loadBakedClip(pack.idle),
        loadBakedClip(pack.run),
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

      const mixer = loaded.mixer;
      localMixer = mixer;
      const actions: Actions = {
        idle: mixer.clipAction(idleClip),
        run: mixer.clipAction(runClip),
        attack: mixer.clipAction(attackClip),
      };
      actions.attack.setLoop(THREE.LoopOnce, 1);
      actions.attack.clampWhenFinished = true;

      onFinished = (e) => {
        if (e.action === actions.attack) {
          lockedRef.current = false;
          activeRef.current = null; // force locomotion re-select next frame
        }
      };
      mixer.addEventListener("finished", onFinished as never);

      actions.idle.play();
      activeRef.current = actions.idle;
      mixerRef.current = mixer;
      actionsRef.current = actions;
    })().catch((err) => {
      console.error("[world] character load failed", err);
    });

    return () => {
      cancelled = true;
      if (localMixer && onFinished) localMixer.removeEventListener("finished", onFinished as never);
      localMixer?.stopAllAction();
      if (localGroup) {
        localGroup.parent?.remove(localGroup);
        disposeGroup(localGroup);
      }
      mixerRef.current = null;
      actionsRef.current = null;
      activeRef.current = null;
      lockedRef.current = false;
    };
  }, [race, presetId]);

  useFrame((_, delta) => {
    const mixer = mixerRef.current;
    const actions = actionsRef.current;
    const body = bodyRef.current;

    // ── Movement (relative to camera yaw) ──────────────────────────────────
    let moving = false;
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
      moving = len > 0.0001;
      if (moving) {
        dx /= len;
        dz /= len;
      }
      const speed = moving && moveInput.sprint ? MOVE_SPEED * SPRINT_MULT : MOVE_SPEED;
      const lin = body.linvel();
      body.setLinvel({ x: dx * speed, y: lin.y, z: dz * speed }, true);

      if (moving && facingRef.current) {
        const targetYaw = Math.atan2(dx, dz);
        faceYawRef.current = lerpAngle(faceYawRef.current, targetYaw, FACE_LERP);
        facingRef.current.rotation.y = faceYawRef.current;
      }

      const t = body.translation();
      playerPos.set(t.x, t.y, t.z);
    }

    // ── Animation state ────────────────────────────────────────────────────
    if (mixer && actions) {
      if (attack.requested) {
        attack.requested = false;
        actions.attack.reset();
        if (activeRef.current && activeRef.current !== actions.attack) {
          activeRef.current.fadeOut(FADE);
        }
        actions.attack.fadeIn(FADE).play();
        activeRef.current = actions.attack;
        lockedRef.current = true;
      }

      if (!lockedRef.current) {
        const want = moving ? actions.run : actions.idle;
        if (activeRef.current !== want) {
          if (activeRef.current) activeRef.current.fadeOut(FADE);
          want.reset().fadeIn(FADE).play();
          activeRef.current = want;
        }
        actions.run.timeScale = moving && moveInput.sprint ? SPRINT_ANIM_SCALE : 1;
      }

      mixer.update(delta);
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
