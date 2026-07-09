import { useLayoutEffect, useRef } from "react";
import { createPortal, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { FireAura, type FireParams } from "./FireAura";

// Re-parents a mini fire aura under a single hand bone via R3F portal (avoids
// double-scene parenting that made flames invisible). Counter-scales the Bip001
// cm-scale rig so the flame reads at param world-unit size.
function HandFlame({ bone, params }: { bone: THREE.Object3D; params: FireParams }) {
  const grp = useRef<THREE.Group>(null);
  const scale = useRef(new THREE.Vector3());

  useLayoutEffect(() => {
    bone.updateWorldMatrix(true, false);
    bone.getWorldScale(scale.current);
    const s = scale.current;
    if (grp.current) {
      grp.current.scale.set(1 / (s.x || 1), 1 / (s.y || 1), 1 / (s.z || 1));
    }
  }, [bone]);

  useFrame(() => {
    if (!grp.current) return;
    bone.getWorldScale(scale.current);
    const s = scale.current;
    grp.current.scale.set(1 / (s.x || 1), 1 / (s.y || 1), 1 / (s.z || 1));
  });

  return createPortal(
    <group ref={grp}>
      <FireAura params={params} />
    </group>,
    bone,
  );
}

export function HotHands({
  bones,
  params,
}: {
  bones: THREE.Object3D[];
  params: FireParams;
}) {
  return (
    <>
      {bones.map((bone, i) => (
        <HandFlame key={bone.uuid ?? i} bone={bone} params={params} />
      ))}
    </>
  );
}
