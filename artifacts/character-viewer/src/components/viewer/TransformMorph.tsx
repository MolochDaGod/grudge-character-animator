import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useCharacterStore } from "../../hooks/useCharacterStore";
import { FORM_CATALOG, type FormId } from "../../types/forms";
import {
  loadForm,
  fitFormRoot,
  samplePointsFromObject,
  humanoidPoints,
  getLiveHumanoidRoot,
} from "../../utils/formFit";

// ── Model→model TRANSFORM morph ───────────────────────────────────────────────
// A *literal* vertex morph is impossible (the humanoid FBX and the animal GLBs
// have entirely different topology + vertex counts), so the transform is a
// point-cloud morph: sample N surface points from the source body and N from the
// target body, then fly each point from source→target over 1.5s with an upward
// swirl + colour lerp. While morphing, Scene hides both rigged bodies; when the
// cloud lands it calls finishTransform(), which flips currentFormId so the stable
// rigged animal takes over — the old body is gone.

const N = 5000;
const DURATION = 1.5;
const HUMANOID_COLOR = new THREE.Color("#d8c39a");

/** Build the point cloud + colour for a body (null = humanoid silhouette). */
async function cloudFor(
  id: FormId | null,
): Promise<{ pts: Float32Array; color: THREE.Color }> {
  if (id == null) {
    // Dissolve the ACTUAL on-screen character when it's mounted (human→animal),
    // so the real model breaks into the particle cloud. Fall back to the box
    // silhouette only when the humanoid isn't live (e.g. animal→human, where the
    // human body isn't built yet and is the morph target).
    const live = getLiveHumanoidRoot();
    if (live) {
      live.updateWorldMatrix(true, true);
      const pts = samplePointsFromObject(live, N);
      // Sanity guard (can't visually verify in the headless sandbox): only use the
      // live sample if it forms a plausibly character-sized cloud; otherwise fall
      // back to the known-good box silhouette so the morph never degenerates.
      let minY = Infinity;
      let maxY = -Infinity;
      for (let i = 1; i < pts.length; i += 3) {
        if (pts[i] < minY) minY = pts[i];
        if (pts[i] > maxY) maxY = pts[i];
      }
      const height = maxY - minY;
      if (height > 0.6 && height < 6) {
        return { pts, color: HUMANOID_COLOR.clone() };
      }
    }
    return { pts: humanoidPoints(N), color: HUMANOID_COLOR.clone() };
  }
  const cfg = FORM_CATALOG[id];
  const { scene } = await loadForm(cfg.modelUrl);
  const root = fitFormRoot(scene, cfg.forwardDeg ?? 0);
  root.updateWorldMatrix(true, true);
  return { pts: samplePointsFromObject(root, N), color: new THREE.Color(cfg.accent) };
}

export function TransformMorph() {
  const phase = useCharacterStore((s) => s.transformPhase);
  const from = useCharacterStore((s) => s.transformFrom);
  const to = useCharacterStore((s) => s.transformTo);
  const nonce = useCharacterStore((s) => s.transformNonce);
  const finishTransform = useCharacterStore((s) => s.finishTransform);
  const cancelTransform = useCharacterStore((s) => s.cancelTransform);

  const pointsRef = useRef<THREE.Points>(null);
  const geomRef = useRef<THREE.BufferGeometry>(null);
  const srcRef = useRef<Float32Array | null>(null);
  const tgtRef = useRef<Float32Array | null>(null);
  const midRef = useRef<Float32Array | null>(null);
  const jitRef = useRef<Float32Array | null>(null);
  const srcColor = useRef(new THREE.Color());
  const tgtColor = useRef(new THREE.Color());
  const tRef = useRef(0);
  const doneRef = useRef(false);
  const [active, setActive] = useState(false);

  // Stable buffer for the position attribute (never recreated across renders).
  const positions = useMemo(() => new Float32Array(N * 3), []);

  // Prepare the source/target clouds whenever a new morph begins.
  useEffect(() => {
    if (phase !== "morphing") {
      setActive(false);
      return;
    }
    let cancelled = false;
    doneRef.current = false;
    tRef.current = 0;
    setActive(false);

    (async () => {
      const [src, tgt] = await Promise.all([cloudFor(from), cloudFor(to)]);
      if (cancelled) return;
      srcRef.current = src.pts;
      tgtRef.current = tgt.pts;
      srcColor.current.copy(src.color);
      tgtColor.current.copy(tgt.color);
      const jit = new Float32Array(N);
      // Per-point scatter midpoint: the cloud bulges OUTWARD from the body into a
      // turbulent swarm at the halfway mark (the "dissolve"), then converges onto
      // the target (the "reform"). Drives a quadratic Bezier in useFrame.
      const mid = new Float32Array(N * 3);
      for (let i = 0; i < N; i++) {
        jit[i] = Math.random();
        const ix = i * 3;
        const dx = Math.random() * 2 - 1;
        const dy = Math.random() * 2 - 1;
        const dz = Math.random() * 2 - 1;
        mid[ix] = (src.pts[ix] + tgt.pts[ix]) * 0.5 + dx * 1.1;
        mid[ix + 1] = (src.pts[ix + 1] + tgt.pts[ix + 1]) * 0.5 + dy * 0.8 + 0.6;
        mid[ix + 2] = (src.pts[ix + 2] + tgt.pts[ix + 2]) * 0.5 + dz * 1.1;
      }
      jitRef.current = jit;
      midRef.current = mid;

      // Seed the visible buffer at the source positions.
      positions.set(src.pts);
      if (geomRef.current) {
        (geomRef.current.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
      }
      setActive(true);
    })().catch((err) => {
      console.error("TransformMorph cloud error", err);
      // Failure-safe: never strand the scene with both bodies hidden — revert
      // to the body we were morphing from.
      if (!cancelled) cancelTransform();
    });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, nonce]);

  useFrame((_, delta) => {
    if (phase !== "morphing" || !active) return;
    const geom = geomRef.current;
    const pts = pointsRef.current;
    const src = srcRef.current;
    const tgt = tgtRef.current;
    const mid = midRef.current;
    const jit = jitRef.current;
    if (!geom || !pts || !src || !tgt || !mid || !jit) return;

    tRef.current = Math.min(1, tRef.current + delta / DURATION);
    const t = tRef.current;
    const arc = Math.sin(t * Math.PI);

    const arr = (geom.getAttribute("position") as THREE.BufferAttribute).array as Float32Array;
    for (let i = 0; i < N; i++) {
      const ix = i * 3;
      const iy = ix + 1;
      const iz = ix + 2;
      // Stagger each point's progress so the body dissolves organically (some
      // motes lead, some trail) instead of the whole cloud moving in lockstep.
      const lt = THREE.MathUtils.clamp((t - jit[i] * 0.28) / 0.72, 0, 1);
      const e = lt * lt * (3 - 2 * lt); // smoothstep
      const u = 1 - e;
      // Quadratic Bezier src → scatter-cloud midpoint → target.
      const w0 = u * u;
      const w1 = 2 * u * e;
      const w2 = e * e;
      arr[ix] = w0 * src[ix] + w1 * mid[ix] + w2 * tgt[ix];
      arr[iy] = w0 * src[iy] + w1 * mid[iy] + w2 * tgt[iy];
      arr[iz] = w0 * src[iz] + w1 * mid[iz] + w2 * tgt[iz];
    }
    (geom.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;

    const mat = pts.material as THREE.PointsMaterial;
    mat.color.copy(srcColor.current).lerp(tgtColor.current, t * t * (3 - 2 * t));
    mat.opacity = arc * 0.9 + 0.1;
    mat.size = 0.05 + 0.03 * arc;

    if (t >= 1 && !doneRef.current) {
      doneRef.current = true;
      finishTransform();
    }
  });

  if (phase !== "morphing") return null;
  return (
    <points ref={pointsRef} frustumCulled={false}>
      <bufferGeometry ref={geomRef}>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial
        transparent
        opacity={0}
        depthWrite={false}
        sizeAttenuation
        toneMapped={false}
        blending={THREE.AdditiveBlending}
        size={0.06}
      />
    </points>
  );
}
