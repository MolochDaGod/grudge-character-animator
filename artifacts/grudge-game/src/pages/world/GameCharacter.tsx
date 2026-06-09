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
  SPRINT_CLIP,
  type PresetId,
  type RaceId,
} from "@workspace/character-kit";
import { attack, camState, moveInput, playerPos, preview } from "./worldStore";

const MOVE_SPEED = 3.4; // units/s (walk)
const SPRINT_MULT = 1.75; // Shift-held run multiplier
const FACE_TURN_RATE = 10; // body turn smoothing (1/s); frame-rate independent
const FADE = 0.18;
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

interface Actions {
  idle: THREE.AnimationAction;
  run: THREE.AnimationAction;
  sprint: THREE.AnimationAction;
  attack: THREE.AnimationAction;
}

// The REAL equipment-driven character: race FBX -> unified skeleton -> gear
// preset (armour + weapon meshes) -> body atlas -> animPack clips (idle/run +
// attack) + a dedicated sprint clip. Driven each frame by the worldStore input
// as a dynamic Rapier capsule (locked rotations; we steer it via linear velocity
// and face the model toward movement). Reloads whenever race or class preset
// changes. Also hosts the in-world anim PREVIEW seam: the HUD anim-test panel
// requests a baked clip via worldStore.preview, and we crossfade the live mixer
// to it (loop = hold until movement; one-shot = return to locomotion on finish).
export function GameCharacter({ race, presetId }: { race: RaceId; presetId: PresetId }) {
  const bodyRef = useRef<RapierRigidBody>(null);
  const facingRef = useRef<THREE.Group>(null);

  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionsRef = useRef<Actions | null>(null);
  const activeRef = useRef<THREE.AnimationAction | null>(null);
  const lockedRef = useRef(false); // attack OR preview playing -> don't switch locomotion
  const faceYawRef = useRef(0);
  const faceInitRef = useRef(false); // snap facing to camera-forward on first frame / after reload

  // ── Preview seam state ──────────────────────────────────────────────────────
  const previewTokenRef = useRef(0); // last consumed worldStore.preview.token
  const previewReqRef = useRef(0); // monotonic guard for async clip loads
  const previewActionRef = useRef<THREE.AnimationAction | null>(null);
  const previewCacheRef = useRef<Map<string, THREE.AnimationClip>>(new Map());

  // Invalidate any in-flight preview clip load + drop the preview action ref,
  // WITHOUT touching activeRef/lockedRef. Used by callers that take over the
  // mixer themselves (attack) so a slow async load can't preempt them when it
  // resolves. `startPreview.apply()` checks `reqId === previewReqRef.current`,
  // so bumping the counter here strands any pending load.
  const cancelPreviewRequests = (): void => {
    previewReqRef.current++;
    previewActionRef.current = null;
  };

  // Stop any active preview and hand control back to the locomotion selector.
  const stopPreview = (): void => {
    const a = previewActionRef.current;
    cancelPreviewRequests(); // invalidate in-flight loads + clear preview ref
    if (a) a.fadeOut(FADE);
    lockedRef.current = false;
    activeRef.current = null; // force locomotion re-select next frame
  };

  // Begin previewing a baked clip on the live mixer (async-loaded + cached).
  const startPreview = (rel: string, loop: boolean): void => {
    const mixer = mixerRef.current;
    if (!mixer) return;
    const reqId = ++previewReqRef.current;
    const apply = (clip: THREE.AnimationClip): void => {
      if (reqId !== previewReqRef.current) return; // superseded by a newer request
      const mx = mixerRef.current;
      if (!mx) return;
      const action = mx.clipAction(clip);
      action.reset();
      action.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
      action.clampWhenFinished = !loop;
      if (activeRef.current && activeRef.current !== action) activeRef.current.fadeOut(FADE);
      action.fadeIn(FADE).play();
      previewActionRef.current = action;
      activeRef.current = action;
      lockedRef.current = true;
    };
    const cached = previewCacheRef.current.get(rel);
    if (cached) {
      apply(cached);
      return;
    }
    loadBakedClip(rel)
      .then((clip) => {
        previewCacheRef.current.set(rel, clip);
        apply(clip);
      })
      .catch((err) => console.error("[world] preview clip load failed", rel, err));
  };

  useEffect(() => {
    let cancelled = false;
    faceInitRef.current = false; // re-snap facing (back to camera) for the reloaded character
    let localMixer: THREE.AnimationMixer | null = null;
    let localGroup: THREE.Object3D | null = null;
    let onFinished: ((e: { action: THREE.AnimationAction }) => void) | null = null;

    (async () => {
      const asset = RACE_ASSETS[race];
      const preset = getPreset(race, presetId);
      const pack = ANIM_PACK_CLIPS[asAnimPack(preset.animPack)];

      const [loaded, texture, idleClip, runClip, sprintClip, attackClip] = await Promise.all([
        loadCharacterModel(asset.modelUrl),
        loadBodyTexture(asset.textureUrl),
        loadBakedClip(pack.idle),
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

      const mixer = loaded.mixer;
      localMixer = mixer;
      const actions: Actions = {
        idle: mixer.clipAction(idleClip),
        run: mixer.clipAction(runClip),
        sprint: mixer.clipAction(sprintClip),
        attack: mixer.clipAction(attackClip),
      };
      actions.attack.setLoop(THREE.LoopOnce, 1);
      actions.attack.clampWhenFinished = true;

      onFinished = (e) => {
        if (e.action === actions.attack) {
          lockedRef.current = false;
          activeRef.current = null; // force locomotion re-select next frame
        } else if (e.action === previewActionRef.current) {
          // One-shot preview finished -> hand control back to locomotion.
          previewActionRef.current = null;
          lockedRef.current = false;
          activeRef.current = null;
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
      previewReqRef.current++; // invalidate in-flight preview loads against the old mixer
      previewActionRef.current = null;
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

      if (facingRef.current) {
        // The model rests facing +Z (toward the default camera — correct for the
        // lab where you inspect its front). In the world we want the opposite at
        // rest: the character's BACK to the camera. So face the movement heading
        // while moving, otherwise face camera-forward (= away from the camera)
        // so "the back is what we see" holds at spawn and at idle.
        const camFwdYaw = Math.atan2(-Math.sin(yaw), -Math.cos(yaw));
        const targetYaw = moving ? Math.atan2(dx, dz) : camFwdYaw;
        if (!faceInitRef.current) {
          // Snap on the first frame (and after a reload) so the character starts
          // already facing away from the camera instead of spinning 180° from 0.
          faceYawRef.current = targetYaw;
          faceInitRef.current = true;
        } else {
          // Frame-rate-independent turn smoothing (same exp damp the camera uses),
          // so turn speed doesn't scale with FPS like the old fixed per-frame lerp.
          const turn = 1 - Math.exp(-FACE_TURN_RATE * delta);
          faceYawRef.current = lerpAngle(faceYawRef.current, targetYaw, turn);
        }
        facingRef.current.rotation.y = faceYawRef.current + MODEL_FORWARD_OFFSET;
      }

      const t = body.translation();
      playerPos.set(t.x, t.y, t.z);
    }

    // ── Animation state ────────────────────────────────────────────────────
    if (mixer && actions) {
      // In-world anim preview request (HUD anim-test panel).
      if (preview.token !== previewTokenRef.current) {
        previewTokenRef.current = preview.token;
        if (preview.rel) startPreview(preview.rel, preview.loop);
        else stopPreview();
      }
      // Walking away from a looping preview returns to locomotion (intuitive).
      if (previewActionRef.current && moving) stopPreview();

      if (attack.requested) {
        attack.requested = false;
        // Always strand any pending/active preview load so a slow async clip
        // can't preempt the attack when it resolves. We don't call stopPreview
        // here (it nulls activeRef) — instead let the crossfade below fade out
        // whatever is active (locomotion OR a playing preview) into the attack.
        cancelPreviewRequests();
        actions.attack.reset();
        if (activeRef.current && activeRef.current !== actions.attack) {
          activeRef.current.fadeOut(FADE);
        }
        actions.attack.fadeIn(FADE).play();
        activeRef.current = actions.attack;
        lockedRef.current = true;
      }

      if (!lockedRef.current) {
        const wantSprint = moving && moveInput.sprint;
        const want = !moving ? actions.idle : wantSprint ? actions.sprint : actions.run;
        if (activeRef.current !== want) {
          if (activeRef.current) activeRef.current.fadeOut(FADE);
          want.reset().fadeIn(FADE).play();
          activeRef.current = want;
        }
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
