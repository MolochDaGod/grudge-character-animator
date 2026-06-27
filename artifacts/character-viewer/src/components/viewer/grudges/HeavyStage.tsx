import { useEffect, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Grid } from "@react-three/drei";
import * as THREE from "three";
import {
  loadGameCharacter,
  disposeLoadedCharacter,
  loadHeavyClip,
  loadBakedClip,
  HEAVY_CLIPS_BY_KEY,
  LOCO,
  ANIM_PACK_CLIPS,
  isRaceCharacterId,
} from "@workspace/character-kit";
import { useHeavyStore } from "../../../hooks/useHeavyStore";

// Passive lab preview of the Heavy character. Unlike the arpg-game TPS scene
// there is no controller — the Heavy idles in place and plays whichever clip the
// browser selects (looping clips loop; one-shots return to idle on finish).
function HeavyModel() {
  const charId = useHeavyStore((s) => s.charId);
  const previewKey = useHeavyStore((s) => s.previewKey);
  const setPreviewKey = useHeavyStore((s) => s.setPreviewKey);
  const setLoaded = useHeavyStore((s) => s.setLoaded);
  const setError = useHeavyStore((s) => s.setError);

  const [group, setGroup] = useState<THREE.Group | null>(null);
  const [ready, setReady] = useState(false);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const currentRef = useRef<THREE.AnimationAction | null>(null);
  const idleRef = useRef<THREE.AnimationAction | null>(null);
  const tokenRef = useRef(0);
  // The skeleton root bone + its bind-pose XZ, used to keep the body anchored.
  const hipsRef = useRef<THREE.Bone | null>(null);
  const hipsRestRef = useRef<{ x: number; z: number } | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoaded(false);
    setError(null);
    loadGameCharacter(charId)
      .then(async (loaded) => {
        if (cancelled) return;
        mixerRef.current = loaded.mixer;
        // Anchor the root: capture the hips bind XZ so it can be pinned every
        // frame (keeps every clip in place — no drifting / zooming away from the
        // root, even for clips that carry authored root motion).
        const hips =
          (loaded.group.getObjectByName("mixamorigHips") as THREE.Bone | null) ??
          (loaded.group.getObjectByName("Bip001_Pelvis") as THREE.Bone | null);
        hipsRef.current = hips;
        if (hips) hipsRestRef.current = { x: hips.position.x, z: hips.position.z };
        // Pre-load idle so the model never stands in T-pose.
        if (isRaceCharacterId(charId)) {
          const anim = await loadBakedClip(ANIM_PACK_CLIPS.unarmed.idle);
          if (cancelled) return;
          const action = loaded.mixer.clipAction(anim);
          action.play();
          idleRef.current = action;
          currentRef.current = action;
        } else {
          const idleClip = HEAVY_CLIPS_BY_KEY[LOCO.idle];
          if (idleClip) {
            const anim = await loadHeavyClip(idleClip);
            if (cancelled) return;
            const action = loaded.mixer.clipAction(anim);
            action.play();
            idleRef.current = action;
            currentRef.current = action;
          }
        }
        setGroup(loaded.group);
        setReady(true);
        setLoaded(true);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : String(err));
      });
    return () => {
      cancelled = true;
      const mixer = mixerRef.current;
      if (mixer) {
        mixer.stopAllAction();
        if (group) mixer.uncacheRoot(group);
      }
      if (group) disposeLoadedCharacter(group);
    };
    // `group` is intentionally omitted: cleanup reads it via closure on unmount.
    // `charId` drives a full remount (keyed in HeavyStage), so it is not a dep.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setLoaded, setError]);

  // React to preview selection. Re-runs when `ready` flips true so a clip picked
  // before the mixer finished loading is still honored (no dropped early click).
  useEffect(() => {
    const mixer = mixerRef.current;
    if (!mixer || !ready) return;
    const token = ++tokenRef.current;

    if (!previewKey) {
      fadeTo(idleRef.current);
      return;
    }
    const clip = HEAVY_CLIPS_BY_KEY[previewKey];
    if (!clip) return;
    loadHeavyClip(clip).then((anim) => {
      if (tokenRef.current !== token) return; // superseded
      const action = mixer.clipAction(anim);
      action.reset();
      action.loop = clip.loop ? THREE.LoopRepeat : THREE.LoopOnce;
      action.clampWhenFinished = false;
      fadeTo(action);
    });

    function fadeTo(next: THREE.AnimationAction | null) {
      if (!next) return;
      const prev = currentRef.current;
      next.enabled = true;
      next.setEffectiveWeight(1);
      next.reset();
      next.fadeIn(0.2);
      next.play();
      if (prev && prev !== next) prev.fadeOut(0.2);
      currentRef.current = next;
    }
  }, [previewKey]);

  useFrame((_, dt) => {
    const mixer = mixerRef.current;
    if (!mixer) return;
    mixer.update(Math.min(dt, 0.05));
    // Pin the hips horizontally to its bind pose so clips carrying root motion
    // (deaths, jumps, turns, cover transitions) play IN PLACE instead of sliding
    // or flinging the body away from the root. Vertical motion (bob/jump) is kept.
    const hips = hipsRef.current;
    const rest = hipsRestRef.current;
    if (hips && rest) {
      hips.position.x = rest.x;
      hips.position.z = rest.z;
    }
    // Return one-shots to idle when finished.
    const cur = currentRef.current;
    if (cur && cur !== idleRef.current && !cur.isRunning() && previewKey) {
      setPreviewKey(null);
    }
  });

  return group ? <primitive object={group} /> : null;
}

// A graphically-defined character collider: a fixed ~0.6 × 1.8 × 0.6 wireframe
// box (feet on y=0) plus a ground footprint ring at the root. It is static — it
// does NOT follow the animation — so it visibly marks the defined collider/root
// the body should stay anchored within. Toggle from the Grudges panel.
function ColliderBox() {
  const show = useHeavyStore((s) => s.showCollider);
  if (!show) return null;
  return (
    <group renderOrder={1}>
      <mesh position={[0, 0.9, 0]}>
        <boxGeometry args={[0.6, 1.8, 0.6]} />
        <meshBasicMaterial color="#34d399" wireframe transparent opacity={0.45} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.02, 0]}>
        <ringGeometry args={[0.3, 0.36, 40]} />
        <meshBasicMaterial
          color="#34d399"
          transparent
          opacity={0.7}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
}

export function HeavyStage() {
  const charId = useHeavyStore((s) => s.charId);
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ fov: 45, near: 0.1, far: 100, position: [2.6, 1.8, 3.4] }}
      onCreated={({ scene }) => {
        scene.background = new THREE.Color("#0b0e13");
        scene.fog = new THREE.Fog("#0b0e13", 14, 40);
      }}
    >
      <hemisphereLight args={[0xb8c4d6, 0x10131a, 0.7]} />
      <directionalLight
        position={[5, 9, 4]}
        intensity={1.5}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={1}
        shadow-camera-far={30}
        shadow-camera-left={-8}
        shadow-camera-right={8}
        shadow-camera-top={8}
        shadow-camera-bottom={-8}
      />
      <directionalLight position={[-4, 4, -5]} intensity={0.3} color="#7b8cff" />

      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[60, 60]} />
        <meshStandardMaterial color="#171c23" roughness={1} metalness={0} />
      </mesh>
      <Grid
        args={[60, 60]}
        cellColor="#272d36"
        sectionColor="#3a4250"
        fadeDistance={32}
        infiniteGrid
        position={[0, 0.001, 0]}
      />

      <HeavyModel key={charId} />
      <ColliderBox />
      <OrbitControls
        target={[0, 0.9, 0]}
        minDistance={1.6}
        maxDistance={9}
        maxPolarAngle={Math.PI / 2 - 0.02}
        enablePan={false}
      />
    </Canvas>
  );
}
