/**
 * Visual line + hook head for the spear grab-throw (wall_grab / spear_grab skill).
 * Procedural stand-in until a real projectile mesh is authored.
 */
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { grabThrowLive, isGrabThrowActive } from "./grabThrowStore";

export function SpearGrabVfx() {
  const lineRef = useRef<THREE.Line>(null);
  const headRef = useRef<THREE.Mesh>(null);
  const lineObj = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(6), 3));
    const mat = new THREE.LineBasicMaterial({
      color: 0xffcc55,
      transparent: true,
      opacity: 0.92,
      depthTest: true,
    });
    const line = new THREE.Line(g, mat);
    line.visible = false;
    line.frustumCulled = false;
    return line;
  }, []);

  useFrame(() => {
    const line = lineRef.current ?? lineObj;
    const head = headRef.current;
    if (!head) return;
    const show =
      isGrabThrowActive() &&
      (grabThrowLive.phase === "fly" ||
        grabThrowLive.phase === "pull" ||
        grabThrowLive.phase === "cast");
    line.visible = show;
    head.visible = show || grabThrowLive.phase === "throw";
    if (!show && grabThrowLive.phase !== "throw") return;

    const geo = line.geometry;
    const pos = geo.getAttribute("position") as THREE.BufferAttribute;
    pos.setXYZ(0, grabThrowLive.originX, grabThrowLive.originY, grabThrowLive.originZ);
    pos.setXYZ(1, grabThrowLive.projX, grabThrowLive.projY, grabThrowLive.projZ);
    pos.needsUpdate = true;
    geo.computeBoundingSphere();

    head.position.set(grabThrowLive.projX, grabThrowLive.projY, grabThrowLive.projZ);
  });

  return (
    <group>
      <primitive object={lineObj} ref={lineRef} />
      <mesh ref={headRef} visible={false}>
        <sphereGeometry args={[0.09, 10, 10]} />
        <meshStandardMaterial color="#ffe08a" emissive="#c9a227" emissiveIntensity={0.65} />
      </mesh>
    </group>
  );
}
