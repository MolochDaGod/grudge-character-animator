import { useEffect, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Grid } from "@react-three/drei";
import * as THREE from "three";
import {
  loadHeavy,
  loadHeavyClip,
  HEAVY_CLIPS_BY_KEY,
  LOCO,
} from "@workspace/character-kit";
import { useHeavyStore } from "../../../hooks/useHeavyStore";

// Passive lab preview of the Heavy character. Unlike the arpg-game TPS scene
// there is no controller — the Heavy idles in place and plays whichever clip the
// browser selects (looping clips loop; one-shots return to idle on finish).
function HeavyModel() {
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

  useEffect(() => {
    let cancelled = false;
    setLoaded(false);
    setError(null);
    loadHeavy()
      .then(async (loaded) => {
        if (cancelled) return;
        mixerRef.current = loaded.mixer;
        // Pre-load the idle so the model never stands in T-pose.
        const idleClip = HEAVY_CLIPS_BY_KEY[LOCO.idle];
        if (idleClip) {
          const anim = await loadHeavyClip(idleClip);
          if (cancelled) return;
          const action = loaded.mixer.clipAction(anim);
          action.play();
          idleRef.current = action;
          currentRef.current = action;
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
    };
    // `group` is intentionally omitted: cleanup reads it via closure on unmount.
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
    // Return one-shots to idle when finished.
    const cur = currentRef.current;
    if (cur && cur !== idleRef.current && !cur.isRunning() && previewKey) {
      setPreviewKey(null);
    }
  });

  return group ? <primitive object={group} /> : null;
}

export function HeavyStage() {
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

      <HeavyModel />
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
