import { useRef, useSyncExternalStore } from "react";
import type { ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import {
  getEffectLibraryPendingId,
  subscribeEffectLibrary,
} from "./worldStore";
import { deployCatalogEffect, resolveClickDeployTarget } from "./fantasyVfx";

const CLICK_DRAG_PX = 6;

/**
 * Invisible floor pick surface for Effect Library click-to-deploy.
 * Only raycasts while a catalog effect is armed in point/click mode.
 */
export function EffectDeploySurface() {
  const pendingId = useSyncExternalStore(
    subscribeEffectLibrary,
    getEffectLibraryPendingId,
  );
  const down = useRef<{ x: number; y: number } | null>(null);

  const onPointerDown = (e: ThreeEvent<PointerEvent>) => {
    if (!pendingId) return;
    down.current = { x: e.nativeEvent.clientX, y: e.nativeEvent.clientY };
  };

  const onPointerUp = (e: ThreeEvent<PointerEvent>) => {
    if (!pendingId) return;
    const start = down.current;
    down.current = null;
    if (!start) return;
    const dx = e.nativeEvent.clientX - start.x;
    const dy = e.nativeEvent.clientY - start.y;
    if (Math.hypot(dx, dy) > CLICK_DRAG_PX) return;
    e.stopPropagation();

    const hit = new THREE.Vector3().copy(e.point);
    const { target, point } = resolveClickDeployTarget(hit);
    deployCatalogEffect(pendingId, target, point);
  };

  return (
    <mesh
      rotation={[-Math.PI / 2, 0, 0]}
      position={[0, 0.03, 0]}
      visible={false}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      raycast={pendingId ? undefined : () => null}
    >
      <planeGeometry args={[140, 140]} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} />
    </mesh>
  );
}