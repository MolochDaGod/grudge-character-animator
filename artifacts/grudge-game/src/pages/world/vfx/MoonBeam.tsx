import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { removeMoonBeam, type MoonBeamSpawn } from "../worldStore";

export function MoonBeamMesh({
  spawn,
  onDone,
}: {
  spawn: MoonBeamSpawn;
  onDone: () => void;
}) {
  const elapsed = useRef(0);
  const done = useRef(false);

  const outer = useRef<THREE.Mesh>(null);
  const core = useRef<THREE.Mesh>(null);
  const ring = useRef<THREE.Mesh>(null);
  const motes = useRef<THREE.Points>(null);
  const light = useRef<THREE.PointLight>(null);

  const beam = useMemo(
    () => new THREE.Color(spawn.color).multiplyScalar(1.8),
    [spawn.color],
  );
  const coreCol = useMemo(
    () => new THREE.Color(spawn.coreColor).multiplyScalar(2.6),
    [spawn.coreColor],
  );

  const { positions, parts } = useMemo(() => {
    const n = 28;
    const positions = new Float32Array(n * 3);
    const parts = Array.from({ length: n }, () => ({
      angle: Math.random() * Math.PI * 2,
      rad: Math.random() * spawn.radius * 0.9,
      y: Math.random(),
      speed: 0.4 + Math.random() * 0.8,
    }));
    return { positions, parts };
  }, [spawn.radius]);

  useFrame((_, delta) => {
    if (done.current) return;
    const dt = Math.min(delta, 0.05);
    elapsed.current += dt;
    const k = Math.min(1, elapsed.current / spawn.duration);
    const strike = Math.min(1, k / 0.12);
    const fade = k < 0.65 ? 1 : 1 - (k - 0.65) / 0.35;
    const vis = Math.max(0, Math.min(strike, fade));

    if (outer.current) {
      (outer.current.material as THREE.MeshBasicMaterial).opacity = 0.4 * vis;
    }
    if (core.current) {
      const flick = 0.85 + Math.sin(elapsed.current * 40) * 0.1;
      (core.current.material as THREE.MeshBasicMaterial).opacity = 0.9 * vis * flick;
    }
    if (ring.current) {
      const s = 0.4 + (1 - Math.pow(1 - k, 2)) * spawn.radius * 3;
      ring.current.scale.set(s, s, s);
      (ring.current.material as THREE.MeshBasicMaterial).opacity = 0.8 * vis;
    }
    if (motes.current) {
      for (let i = 0; i < parts.length; i++) {
        const pt = parts[i];
        pt.y -= dt * pt.speed * 0.5;
        if (pt.y < 0) pt.y += 1;
        positions[i * 3] = Math.cos(pt.angle) * pt.rad;
        positions[i * 3 + 1] = pt.y * spawn.height;
        positions[i * 3 + 2] = Math.sin(pt.angle) * pt.rad;
      }
      motes.current.geometry.attributes.position.needsUpdate = true;
      (motes.current.material as THREE.PointsMaterial).opacity = vis;
    }
    if (light.current) light.current.intensity = 9 * vis;

    if (k >= 1) {
      done.current = true;
      removeMoonBeam(spawn.id);
      onDone();
    }
  });

  return (
    <group position={spawn.position.toArray()}>
      <mesh ref={outer} position={[0, spawn.height / 2, 0]}>
        <cylinderGeometry args={[spawn.radius * 0.7, spawn.radius, spawn.height, 28, 1, true]} />
        <meshBasicMaterial
          color={beam}
          transparent
          opacity={0}
          side={THREE.DoubleSide}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
      <mesh ref={core} position={[0, spawn.height / 2, 0]}>
        <cylinderGeometry args={[spawn.radius * 0.28, spawn.radius * 0.4, spawn.height, 20, 1, true]} />
        <meshBasicMaterial
          color={coreCol}
          transparent
          opacity={0}
          side={THREE.DoubleSide}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]}>
        <ringGeometry args={[0.2, 1.2, 48]} />
        <meshBasicMaterial
          color={coreCol}
          transparent
          opacity={0}
          side={THREE.DoubleSide}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
      <points ref={motes}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        </bufferGeometry>
        <pointsMaterial
          color={beam}
          size={0.1}
          transparent
          opacity={0}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
      <pointLight ref={light} color={beam} intensity={0} distance={spawn.height * 1.5} />
    </group>
  );
}