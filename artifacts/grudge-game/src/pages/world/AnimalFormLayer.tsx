import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useFormStore } from "./formStore";
import { loadForm, fitFormRoot } from "./formFit";
import { applyToonMaterials, DEFAULT_TOON } from "./formToon";
import { moveInput } from "./worldStore";
import {
  FORM_CATALOG,
  resolveClip,
  resolveFormModelUrl,
  type FormId,
  type FormEffect,
} from "./forms";

// ── Per-effect VFX archetypes (ported from the lab AnimalForm) ───────────────
// Each ability fires a one-shot particle burst + ground-ring flash whose colour,
// origin, spread and motion express the effect (bleed sprays low + red, heal
// rises green, taunt is a wide orange shockwave, armour shimmers gold upward…).
interface Arch {
  color: number;
  originY: number;
  spread: number;
  speed: number;
  up: number;
  gravity: number;
  life: number;
  size: number;
  ring: number;
}

const ARCH: Record<FormEffect, Arch> = {
  impact: { color: 0xff5a2a, originY: 1.0, spread: 0.5, speed: 2.4, up: 0.6, gravity: -4, life: 0.45, size: 0.06, ring: 2.2 },
  bleed: { color: 0x9e1b1b, originY: 1.1, spread: 0.35, speed: 1.7, up: 0.2, gravity: -7, life: 0.6, size: 0.055, ring: 1.8 },
  stun: { color: 0xffe14a, originY: 1.85, spread: 0.3, speed: 0.9, up: 0.6, gravity: -1, life: 0.7, size: 0.05, ring: 1.2 },
  taunt: { color: 0xff7a2a, originY: 0.12, spread: 0.25, speed: 3.4, up: 0.25, gravity: 0.6, life: 0.55, size: 0.06, ring: 3.6 },
  armor: { color: 0xffcf6a, originY: 0.2, spread: 0.45, speed: 0.7, up: 2.4, gravity: 1.6, life: 0.85, size: 0.05, ring: 2.0 },
  counter: { color: 0xffffff, originY: 1.1, spread: 0.5, speed: 4.0, up: 0.5, gravity: -2, life: 0.32, size: 0.07, ring: 2.4 },
  heal: { color: 0x5be08a, originY: 0.0, spread: 0.4, speed: 0.5, up: 2.6, gravity: 1.5, life: 1.0, size: 0.05, ring: 1.6 },
  charge: { color: 0x4ad2ff, originY: 0.15, spread: 0.3, speed: 3.2, up: 0.3, gravity: 0, life: 0.5, size: 0.06, ring: 2.8 },
  dash: { color: 0x4ad2ff, originY: 0.2, spread: 0.4, speed: 2.6, up: 0.2, gravity: -1, life: 0.5, size: 0.05, ring: 2.4 },
  dodge: { color: 0x8fd0ff, originY: 0.8, spread: 0.6, speed: 2.6, up: 0.4, gravity: -3, life: 0.3, size: 0.05, ring: 1.8 },
  leap: { color: 0x9b6bff, originY: 0.05, spread: 0.5, speed: 2.0, up: 0.5, gravity: -2, life: 0.5, size: 0.05, ring: 2.0 },
  roar: { color: 0xffd24a, originY: 1.3, spread: 0.5, speed: 2.2, up: 0.6, gravity: -2, life: 0.5, size: 0.06, ring: 2.6 },
  none: { color: 0xffffff, originY: 1.0, spread: 0.4, speed: 1.6, up: 0.4, gravity: -2, life: 0.4, size: 0.05, ring: 1.8 },
};

const PARTICLE_COUNT = 180;
const LIFT_DURATION = 0.85;
const LOCO_FADE = 0.2;

type Gait = "idle" | "walk" | "run";

interface AnimalFormLayerProps {
  formId: FormId;
}

/**
 * Renders the active worge animal form in the 3D world. Loads its GLB (shared
 * cache via formFit), auto-fits it to a ~2.2u box on the ground (facing is owned
 * by the parent `facingRef`), drives a locomotion blend (idle / walk / run) from
 * the world move input, and plays a one-shot ability clip whenever the form
 * store's ability nonce bumps — each ability firing a colour-coded particle
 * burst + ground-ring flash. Mounted as a child of the character's facing group
 * in place of the humanoid mesh while a form is active.
 *
 * Ported from the lab AnimalForm.tsx; locomotion-from-move-input + revert are the
 * /world additions. Real visuals need a GPU browser (unverifiable in sandbox).
 */
export function AnimalFormLayer({ formId }: AnimalFormLayerProps) {
  const cfg = FORM_CATALOG[formId];
  const abilityNonce = useFormStore((s) => s.formAbilityNonce);
  const abilityKey = useFormStore((s) => s.formAbilityKey);
  const armorStacks = useFormStore((s) => s.armorStacks);

  const wrapRef = useRef<THREE.Group>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const locoActionsRef = useRef<Record<Gait, THREE.AnimationAction | null>>({
    idle: null,
    walk: null,
    run: null,
  });
  const currentGaitRef = useRef<Gait>("idle");
  const activeActionRef = useRef<THREE.AnimationAction | null>(null);
  const oneShotActiveRef = useRef(false);
  const clipsRef = useRef<THREE.AnimationClip[]>([]);
  const rootRef = useRef<THREE.Group | null>(null);
  const baseYRef = useRef(0);
  const toonMatsRef = useRef<THREE.Material[]>([]);

  // Ground-ring VFX state (driven in useFrame): t counts down from 1 -> 0.
  const fxRef = useRef<{ t: number; arch: Arch }>({ t: 0, arch: ARCH.none });
  const ringRef = useRef<THREE.Mesh>(null);
  const flashRef = useRef<THREE.PointLight>(null);

  // Particle burst pool (positions + velocities reseeded on each ability).
  const particles = useMemo(() => new Float32Array(PARTICLE_COUNT * 3), []);
  const velRef = useRef(new Float32Array(PARTICLE_COUNT * 3));
  const emitRef = useRef<{ t: number; arch: Arch }>({ t: 0, arch: ARCH.none });
  const pointsRef = useRef<THREE.Points>(null);
  const partGeomRef = useRef<THREE.BufferGeometry>(null);

  // Leap lift (parabolic hop applied to the model root).
  const liftRef = useRef<{ t: number; peak: number }>({ t: 0, peak: 0 });

  // Persistent armour aura (bear Iron Hide).
  const auraRef = useRef<THREE.Mesh>(null);

  const [ready, setReady] = useState(false);

  // ── Load + assemble the form (re-runs when the form changes) ────────────────
  useEffect(() => {
    let cancelled = false;
    setReady(false);
    const wrap = wrapRef.current;
    if (!wrap) return;

    loadForm(resolveFormModelUrl(formId))
      .then(({ scene, clips }) => {
        if (cancelled || !wrapRef.current) return;
        const wrapper = wrapRef.current;

        if (rootRef.current) {
          wrapper.remove(rootRef.current);
          rootRef.current = null;
        }

        const root = fitFormRoot(scene, cfg.forwardDeg ?? 0);
        root.traverse((o) => {
          const mesh = o as THREE.Mesh;
          if (mesh.isMesh) {
            mesh.castShadow = true;
            mesh.receiveShadow = true;
          }
        });

        // Cartoon (cel) shade the form, keeping its baked textures.
        toonMatsRef.current.forEach((m) => m.dispose());
        toonMatsRef.current = applyToonMaterials(root, DEFAULT_TOON);

        wrapper.add(root);
        rootRef.current = root;
        baseYRef.current = root.position.y;

        const mixer = new THREE.AnimationMixer(root);
        mixerRef.current = mixer;
        clipsRef.current = clips;

        const names = clips.map((c) => c.name);
        const findAction = (want: string): THREE.AnimationAction | null => {
          const n = resolveClip(want, names);
          const clip = n ? clips.find((c) => c.name === n) : null;
          return clip ? mixer.clipAction(clip) : null;
        };

        const idle = findAction(cfg.idleClip) ?? (clips[0] ? mixer.clipAction(clips[0]) : null);
        const walk = findAction(cfg.walkClip) ?? idle;
        const run = findAction(cfg.runClip) ?? walk;
        locoActionsRef.current = { idle, walk, run };
        currentGaitRef.current = "idle";
        if (idle) {
          idle.reset();
          idle.enabled = true;
          idle.setEffectiveWeight(1);
          idle.play();
        }

        // When a one-shot ability finishes, crossfade back to the live gait.
        mixer.addEventListener("finished", () => {
          const gait = currentGaitRef.current;
          const target = locoActionsRef.current[gait] ?? locoActionsRef.current.idle;
          const active = activeActionRef.current;
          if (target) {
            target.reset();
            target.enabled = true;
            target.setEffectiveWeight(1);
            if (active) active.crossFadeTo(target, 0.25, false);
            else target.play();
          }
          activeActionRef.current = null;
          oneShotActiveRef.current = false;
        });

        setReady(true);
      })
      .catch((err) => {
        console.error("AnimalFormLayer load error", formId, err);
      });

    return () => {
      cancelled = true;
      mixerRef.current?.stopAllAction();
      mixerRef.current = null;
      locoActionsRef.current = { idle: null, walk: null, run: null };
      activeActionRef.current = null;
      oneShotActiveRef.current = false;
      if (rootRef.current && wrap) wrap.remove(rootRef.current);
      rootRef.current = null;
      toonMatsRef.current.forEach((m) => m.dispose());
      toonMatsRef.current = [];
    };
  }, [formId, cfg.idleClip, cfg.walkClip, cfg.runClip]);

  // ── Fire a one-shot ability clip + VFX when the nonce bumps ─────────────────
  useEffect(() => {
    if (abilityNonce === 0 || abilityKey == null) return;
    const mixer = mixerRef.current;
    if (!mixer) return;
    const ability = cfg.abilities.find((a) => a.key === abilityKey);
    if (!ability) return;

    const name = resolveClip(ability.clipKey, clipsRef.current.map((c) => c.name));
    const clip = name ? clipsRef.current.find((c) => c.name === name) : null;
    if (clip) {
      const action = mixer.clipAction(clip);
      action.reset();
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = true;
      action.enabled = true;
      action.setEffectiveWeight(1);
      const from = locoActionsRef.current[currentGaitRef.current] ?? locoActionsRef.current.idle;
      if (from) from.crossFadeTo(action, 0.15, false);
      action.play();
      activeActionRef.current = action;
      oneShotActiveRef.current = true;
    }

    const arch = ARCH[ability.effect] ?? ARCH.none;

    // Ground-ring flash.
    fxRef.current = { t: 1, arch };

    // Particle burst: reseed the whole pool around the effect origin.
    const vel = velRef.current;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const ix = i * 3;
      particles[ix] = (Math.random() * 2 - 1) * arch.spread;
      particles[ix + 1] = arch.originY + (Math.random() * 2 - 1) * arch.spread * 0.5;
      particles[ix + 2] = (Math.random() * 2 - 1) * arch.spread;
      vel[ix] = (Math.random() * 2 - 1) * arch.speed;
      vel[ix + 1] = arch.up * arch.speed * (0.4 + Math.random() * 0.8);
      vel[ix + 2] = (Math.random() * 2 - 1) * arch.speed;
    }
    if (partGeomRef.current) {
      const attr = partGeomRef.current.getAttribute("position") as THREE.BufferAttribute;
      attr.needsUpdate = true;
    }
    emitRef.current = { t: 1, arch };

    // Leap-type abilities physically hop the model (goat hops highest).
    if (ability.effect === "leap") {
      liftRef.current = { t: 1, peak: formId === "goat" ? 1.15 : 0.55 };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abilityNonce]);

  // ── Per-frame: loco blend + mixer + ring flash + particles + lift + aura ────
  useFrame((_, delta) => {
    // Drive the locomotion blend from the world move input (unless a one-shot
    // ability is mid-play — it owns the body until it finishes).
    if (!oneShotActiveRef.current) {
      const moving =
        moveInput.fwd || moveInput.back || moveInput.left || moveInput.right;
      const gait: Gait = !moving ? "idle" : moveInput.sprint ? "run" : "walk";
      if (gait !== currentGaitRef.current) {
        const prev = locoActionsRef.current[currentGaitRef.current];
        const next = locoActionsRef.current[gait];
        if (next && next !== prev) {
          next.reset();
          next.enabled = true;
          next.setEffectiveWeight(1);
          if (prev) prev.crossFadeTo(next, LOCO_FADE, false);
          else next.play();
        }
        currentGaitRef.current = gait;
      }
    }

    mixerRef.current?.update(delta);
    const dt = Math.min(delta, 0.05);

    // Ground-ring shockwave.
    const fx = fxRef.current;
    const ring = ringRef.current;
    const flash = flashRef.current;
    if (fx.t > 0) {
      fx.t = Math.max(0, fx.t - delta / 0.6);
      const grow = 1 - fx.t;
      if (ring) {
        ring.visible = true;
        ring.scale.setScalar(0.4 + grow * fx.arch.ring);
        const mat = ring.material as THREE.MeshBasicMaterial;
        mat.color.setHex(fx.arch.color);
        mat.opacity = fx.t * 0.8;
      }
      if (flash) {
        flash.color.setHex(fx.arch.color);
        flash.intensity = fx.t * 6;
      }
    } else if (ring) {
      ring.visible = false;
      if (flash) flash.intensity = 0;
    }

    // Particle burst integration.
    const emit = emitRef.current;
    const pts = pointsRef.current;
    const geom = partGeomRef.current;
    if (emit.t > 0 && geom) {
      emit.t = Math.max(0, emit.t - delta / emit.arch.life);
      const vel = velRef.current;
      for (let i = 0; i < PARTICLE_COUNT; i++) {
        const ix = i * 3;
        vel[ix + 1] += emit.arch.gravity * dt;
        particles[ix] += vel[ix] * dt;
        particles[ix + 1] += vel[ix + 1] * dt;
        particles[ix + 2] += vel[ix + 2] * dt;
      }
      (geom.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
      if (pts) {
        pts.visible = true;
        const mat = pts.material as THREE.PointsMaterial;
        mat.color.setHex(emit.arch.color);
        mat.opacity = emit.t;
        mat.size = emit.arch.size * (0.6 + 0.4 * emit.t);
      }
    } else if (pts) {
      pts.visible = false;
    }

    // Leap lift (parabolic hop on the model root).
    const lift = liftRef.current;
    const root = rootRef.current;
    if (lift.t > 0 && root) {
      lift.t = Math.max(0, lift.t - delta / LIFT_DURATION);
      const progress = 1 - lift.t;
      root.position.y = baseYRef.current + Math.sin(progress * Math.PI) * lift.peak;
      if (lift.t === 0) root.position.y = baseYRef.current;
    }

    // Persistent armour aura (bear Iron Hide stacks).
    const aura = auraRef.current;
    if (aura) {
      const mat = aura.material as THREE.MeshBasicMaterial;
      if (armorStacks > 0) {
        aura.visible = true;
        const pulse = 0.7 + 0.3 * Math.sin(performance.now() * 0.005);
        mat.opacity = Math.min(0.5, 0.1 * armorStacks) * pulse;
        aura.scale.setScalar(1 + armorStacks * 0.06);
      } else {
        aura.visible = false;
      }
    }
  });

  return (
    <group ref={wrapRef} visible={ready}>
      {/* Ground-ring ability VFX (hidden until an ability fires). */}
      <mesh
        ref={ringRef}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.02, 0]}
        visible={false}
      >
        <ringGeometry args={[0.55, 0.75, 48]} />
        <meshBasicMaterial
          transparent
          opacity={0}
          side={THREE.DoubleSide}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      {/* Persistent gold armour aura ring (bear Iron Hide stacks). */}
      <mesh
        ref={auraRef}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.04, 0]}
        visible={false}
      >
        <ringGeometry args={[0.85, 1.05, 56]} />
        <meshBasicMaterial
          color={0xffcf6a}
          transparent
          opacity={0}
          side={THREE.DoubleSide}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      {/* One-shot particle burst pool. */}
      <points ref={pointsRef} frustumCulled={false} visible={false}>
        <bufferGeometry ref={partGeomRef}>
          <bufferAttribute attach="attributes-position" args={[particles, 3]} />
        </bufferGeometry>
        <pointsMaterial
          transparent
          opacity={0}
          depthWrite={false}
          sizeAttenuation
          toneMapped={false}
          blending={THREE.AdditiveBlending}
          size={0.05}
        />
      </points>

      <pointLight ref={flashRef} position={[0, 0.8, 0]} intensity={0} distance={5} />
    </group>
  );
}
