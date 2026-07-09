import { useLayoutEffect, useRef } from "react";
import { createPortal, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { FireAura, type FireParams } from "./FireAura";

// Full-body fire aura parented to the spine/pelvis bone. Counter-scales against
// the Bip001 rig's cm-scale so FireAura reads in world units.
function TorsoFlame({ bone, params }: { bone: THREE.Object3D; params: FireParams }) {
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
    <group ref={grp} position={[0, 0.15, 0]}>
      <FireAura params={params} />
    </group>,
    bone,
  );
}

export function BodyAura({
  bone,
  params,
}: {
  bone: THREE.Object3D;
  params: FireParams;
}) {
  return <TorsoFlame bone={bone} params={params} />;
}