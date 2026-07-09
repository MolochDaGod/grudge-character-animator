import { Component, Suspense, useEffect, useMemo } from "react";
import type { ReactNode } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { clone as cloneSkeleton } from "three/examples/jsm/utils/SkeletonUtils.js";

interface FittedGlb {
  holder: THREE.Group;
  clips: THREE.AnimationClip[];
  size: THREE.Vector3;
}

function useFittedGlb(url: string, targetLen: number): FittedGlb {
  const gltf = useGLTF(url, true);
  return useMemo(() => {
    const model = cloneSkeleton(gltf.scene) as THREE.Object3D;
    model.updateWorldMatrix(true, true);
    const box = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const s = targetLen / maxDim;
    model.scale.setScalar(s);
    model.position.set(-center.x * s, -center.y * s, -center.z * s);
    model.traverse((o) => {
      o.frustumCulled = false;
      if ((o as THREE.Mesh).isMesh) o.castShadow = true;
    });
    const holder = new THREE.Group();
    holder.add(model);
    return { holder, clips: gltf.animations ?? [], size: size.multiplyScalar(s) };
  }, [gltf, targetLen]);
}

export interface GlbModelProps {
  url: string;
  targetLen: number;
  play?: boolean;
  spin?: number;
  groundRest?: boolean;
  fallback?: ReactNode;
}

function GlbInner({
  url,
  targetLen,
  play = false,
  spin = 0,
  groundRest = false,
}: GlbModelProps) {
  const { holder, clips, size } = useFittedGlb(url, targetLen);
  const mixer = useMemo(() => new THREE.AnimationMixer(holder), [holder]);

  useEffect(() => {
    if (!play || clips.length === 0) return;
    const action = mixer.clipAction(clips[0]);
    action.reset().setLoop(THREE.LoopRepeat, Infinity).play();
    return () => {
      mixer.stopAllAction();
    };
  }, [mixer, clips, play]);

  useFrame((_, delta) => {
    mixer.update(delta);
    if (spin) holder.rotation.y += delta * spin;
  });

  const y = groundRest ? size.y / 2 : 0;
  return (
    <group position={[0, y, 0]}>
      <primitive object={holder} />
    </group>
  );
}

class ModelBoundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.warn("[world-vfx] GLB failed; using fallback", error);
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export function GlbModel({ fallback = null, ...props }: GlbModelProps) {
  return (
    <ModelBoundary fallback={fallback}>
      <Suspense fallback={fallback}>
        <GlbInner {...props} />
      </Suspense>
    </ModelBoundary>
  );
}