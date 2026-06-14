import * as THREE from "three";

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

// Hint marker at origin so the player has a spatial reference.
export function OriginRing() {
  return (
    <mesh rotation-x={-Math.PI / 2} position={[0, 0.002, 0]}>
      <ringGeometry args={[0.55, 0.62, 48]} />
      <meshBasicMaterial color="#c2410c" side={THREE.DoubleSide} transparent opacity={0.7} />
    </mesh>
  );
}
