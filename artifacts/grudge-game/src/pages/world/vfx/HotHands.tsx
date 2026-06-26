import { useEffect, useRef } from "react";
import * as THREE from "three";
import { FireAura, type FireParams } from "./FireAura";

// Re-parents a mini fire aura under a single hand bone. The unified Bip001 rig
// bones carry a large (cm-scale) world scale, so we counter it on the group so
// the flame reads at the param's world-unit size regardless of race/rig scale.
// Ported from the vfx-sandbox; the bone is the live skeleton node published by
// GameCharacter (charAnchors), so the aura rides the hand through animation.
function HandFlame({ bone, params }: { bone: THREE.Object3D; params: FireParams }) {
  const grp = useRef<THREE.Group>(null);

  useEffect(() => {
    const g = grp.current;
    if (!g) return;
    bone.add(g);
    const scale = new THREE.Vector3();
    bone.getWorldScale(scale);
    g.scale.set(1 / (scale.x || 1), 1 / (scale.y || 1), 1 / (scale.z || 1));
    return () => {
      bone.remove(g);
    };
  }, [bone]);

  return (
    <group ref={grp}>
      <FireAura params={params} />
    </group>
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
