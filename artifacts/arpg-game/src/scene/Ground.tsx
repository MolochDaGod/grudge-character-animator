import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import { playerPos } from "./worldRefs";

// Simple lab ground: a large matte plane plus a subtle grid so locomotion and
// turning read clearly. Receives shadows from the character.
export function Ground() {
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[200, 200]} />
        <meshStandardMaterial color="#1c2128" roughness={1} metalness={0} />
      </mesh>
      <gridHelper
        args={[200, 200, 0x3a4250, 0x272d36]}
        position={[0, 0.001, 0]}
      />
    </group>
  );
}

// Ground reticle that tracks the character's feet. Previously this was a static
// ring pinned to the world origin, so once the character walked off it read as a
// second, abandoned "circle" — this follows the player (ignoring jump height) so
// it stays a single spatial reference under the body.
export function PlayerMarker() {
  const ref = useRef<THREE.Mesh>(null);
  useFrame(() => {
    const m = ref.current;
    if (!m) return;
    m.position.set(playerPos.x, 0.02, playerPos.z);
  });
  return (
    <mesh ref={ref} rotation-x={-Math.PI / 2} position={[0, 0.02, 0]}>
      <ringGeometry args={[0.42, 0.5, 48]} />
      <meshBasicMaterial
        color="#f97316"
        side={THREE.DoubleSide}
        transparent
        opacity={0.55}
        depthWrite={false}
      />
    </mesh>
  );
}
