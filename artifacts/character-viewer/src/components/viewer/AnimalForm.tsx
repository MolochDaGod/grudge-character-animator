import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { useFrame } from "@react-three/fiber";
import { useCharacterStore } from "../../hooks/useCharacterStore";
import {
  FORM_CATALOG,
  resolveClip,
  type FormId,
  type FormEffect,
} from "../../types/forms";

// ── Loaded-GLB cache ──────────────────────────────────────────────────────────
// Each animal form is a 14-32MB GLB; cache the parsed result so re-transforming
// into a form you've already used is instant. Every mount clones the cached scene
// (SkeletonUtils preserves the skinned hierarchy) and builds its own mixer; the
// AnimationClips are name-keyed so they retarget onto the clone for free.
const formCache = new Map<
  string,
  { scene: THREE.Group; clips: THREE.AnimationClip[] }
>();
const gltfLoader = new GLTFLoader();

async function loadForm(
  url: string,
): Promise<{ scene: THREE.Group; clips: THREE.AnimationClip[] }> {
  const cached = formCache.get(url);
  if (cached) return cached;
  const gltf = await gltfLoader.loadAsync(url);
  const entry = { scene: gltf.scene as THREE.Group, clips: gltf.animations };
  formCache.set(url, entry);
  return entry;
}

/** Bounding box over SkinnedMesh body parts only (viewer convention). */
function skinnedBounds(root: THREE.Object3D): THREE.Box3 {
  const box = new THREE.Box3();
  let any = false;
  root.updateWorldMatrix(true, true);
  root.traverse((o) => {
    if ((o as THREE.SkinnedMesh).isSkinnedMesh) {
      const m = o as THREE.SkinnedMesh;
      m.geometry.computeBoundingBox();
      const b = m.geometry.boundingBox;
      if (b) {
        box.union(b.clone().applyMatrix4(m.matrixWorld));
        any = true;
      }
    }
  });
  if (!any) box.setFromObject(root);
  return box;
}

const EFFECT_COLOR: Record<FormEffect, number> = {
  impact: 0xff5a2a,
  roar: 0xffd24a,
  dash: 0x4ad2ff,
  leap: 0x9b6bff,
  none: 0xffffff,
};

interface AnimalFormProps {
  formId: FormId;
}

/**
 * Renders the active worge animal form: loads its GLB, auto-fits it to a ~2.2u
 * box on the ground facing the camera, loops its idle clip, and plays a one-shot
 * ability clip (with a ground-ring VFX flash) whenever the store's ability nonce
 * bumps. Mounted in place of the humanoid while a form is active.
 */
export function AnimalForm({ formId }: AnimalFormProps) {
  const cfg = FORM_CATALOG[formId];
  const speed = useCharacterStore((s) => s.speed);
  const abilityNonce = useCharacterStore((s) => s.formAbilityNonce);
  const abilityKey = useCharacterStore((s) => s.formAbilityKey);

  const wrapRef = useRef<THREE.Group>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const idleActionRef = useRef<THREE.AnimationAction | null>(null);
  const activeActionRef = useRef<THREE.AnimationAction | null>(null);
  const clipsRef = useRef<THREE.AnimationClip[]>([]);
  const rootRef = useRef<THREE.Group | null>(null);

  // Ground-ring VFX state (driven in useFrame): t counts down from 1 -> 0.
  const fxRef = useRef<{ t: number; color: number }>({ t: 0, color: 0xffffff });
  const ringRef = useRef<THREE.Mesh>(null);
  const flashRef = useRef<THREE.PointLight>(null);

  const [ready, setReady] = useState(false);

  // ── Load + assemble the form (re-runs when the form changes) ────────────────
  useEffect(() => {
    let cancelled = false;
    setReady(false);
    const wrap = wrapRef.current;
    if (!wrap) return;

    loadForm(cfg.modelUrl)
      .then(({ scene, clips }) => {
        if (cancelled || !wrapRef.current) return;
        const wrapper = wrapRef.current;

        // Clear any previous model.
        if (rootRef.current) {
          wrapper.remove(rootRef.current);
          rootRef.current = null;
        }

        const root = cloneSkinned(scene) as THREE.Group;
        root.traverse((o) => {
          const mesh = o as THREE.Mesh;
          if (mesh.isMesh) {
            mesh.castShadow = true;
            mesh.receiveShadow = true;
          }
        });

        // Auto-fit to a ~2.2u tall box, feet on y=0, centered on x/z.
        const box = skinnedBounds(root);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const scale = 2.2 / maxDim;
        root.scale.setScalar(scale);
        root.position.set(
          -center.x * scale,
          -box.min.y * scale,
          -center.z * scale,
        );
        // Quadruped GLBs face -Z; rotate to present a 3/4 view toward the camera.
        root.rotation.y = Math.PI * 0.75;

        wrapper.add(root);
        rootRef.current = root;

        // Mixer + idle loop.
        const mixer = new THREE.AnimationMixer(root);
        mixerRef.current = mixer;
        clipsRef.current = clips;

        const idleName = resolveClip(cfg.idleClip, clips.map((c) => c.name));
        const idleClip = idleName
          ? clips.find((c) => c.name === idleName)
          : clips[0];
        if (idleClip) {
          const action = mixer.clipAction(idleClip);
          action.reset().play();
          idleActionRef.current = action;
        }

        // When a one-shot ability finishes, ease back to idle.
        mixer.addEventListener("finished", () => {
          const idle = idleActionRef.current;
          const active = activeActionRef.current;
          if (idle) {
            idle.reset();
            idle.enabled = true;
            idle.setEffectiveWeight(1);
            if (active) active.crossFadeTo(idle, 0.25, false);
            else idle.play();
          }
          activeActionRef.current = null;
        });

        setReady(true);
      })
      .catch((err) => {
        console.error("AnimalForm load error", cfg.modelUrl, err);
      });

    return () => {
      cancelled = true;
      mixerRef.current?.stopAllAction();
      mixerRef.current = null;
      idleActionRef.current = null;
      activeActionRef.current = null;
      if (rootRef.current && wrap) wrap.remove(rootRef.current);
      rootRef.current = null;
    };
  }, [cfg.modelUrl, cfg.idleClip]);

  // ── Fire a one-shot ability clip when the nonce bumps ───────────────────────
  useEffect(() => {
    if (abilityNonce === 0 || abilityKey == null) return;
    const mixer = mixerRef.current;
    const idle = idleActionRef.current;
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
      if (idle) idle.crossFadeTo(action, 0.15, false);
      action.play();
      activeActionRef.current = action;
    }

    // VFX flash regardless (some abilities have no distinct clip match).
    fxRef.current = { t: 1, color: EFFECT_COLOR[ability.effect] };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abilityNonce]);

  // ── Per-frame: advance mixer + animate the ground-ring flash ────────────────
  useFrame((_, delta) => {
    mixerRef.current?.update(delta * speed);

    const fx = fxRef.current;
    const ring = ringRef.current;
    const flash = flashRef.current;
    if (fx.t > 0) {
      fx.t = Math.max(0, fx.t - delta / 0.6);
      const grow = 1 - fx.t; // 0 -> 1
      if (ring) {
        ring.visible = true;
        const s = 0.4 + grow * 2.2;
        ring.scale.setScalar(s);
        const mat = ring.material as THREE.MeshBasicMaterial;
        mat.color.setHex(fx.color);
        mat.opacity = fx.t * 0.8;
      }
      if (flash) {
        flash.color.setHex(fx.color);
        flash.intensity = fx.t * 6;
      }
    } else if (ring) {
      ring.visible = false;
      if (flash) flash.intensity = 0;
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
      <pointLight ref={flashRef} position={[0, 0.8, 0]} intensity={0} distance={5} />
    </group>
  );
}
