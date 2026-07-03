import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { removeFrostWave, type FrostWaveSpawn } from "../worldStore";

const UP = new THREE.Vector3(0, 1, 0);
const SHOCK_H = 1.5;

export function FrostWaveMesh({
  spawn,
  onDone,
}: {
  spawn: FrostWaveSpawn;
  onDone: () => void;
}) {
  const elapsed = useRef(0);
  const done = useRef(false);

  const ring = useRef<THREE.Mesh>(null);
  const ring2 = useRef<THREE.Mesh>(null);
  const shock = useRef<THREE.Mesh>(null);
  const inst = useRef<THREE.InstancedMesh>(null);
  const haze = useRef<THREE.Points>(null);
  const light = useRef<THREE.PointLight>(null);

  const ice = useMemo(
    () => new THREE.Color(spawn.color).multiplyScalar(1.6),
    [spawn.color],
  );
  const crest = useMemo(
    () => new THREE.Color(spawn.crestColor).multiplyScalar(2.2),
    [spawn.crestColor],
  );

  const spikes = useMemo(
    () =>
      Array.from({ length: 18 }, () => ({
        angle: Math.random() * Math.PI * 2,
        radFrac: 0.15 + Math.random() * 0.85,
        tilt: (Math.random() - 0.5) * 0.5,
        h: 0.5 + Math.random() * 0.9,
      })),
    [],
  );

  const { positions, parts } = useMemo(() => {
    const n = 22;
    const positions = new Float32Array(n * 3);
    const parts = Array.from({ length: n }, () => ({
      angle: Math.random() * Math.PI * 2,
      radFrac: Math.random(),
      y: Math.random(),
      speed: 0.5 + Math.random(),
    }));
    return { positions, parts };
  }, []);

  const shockGeo = useMemo(() => {
    const g = new THREE.CylinderGeometry(1, 1, SHOCK_H, 48, 10, true);
    const pos = g.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const t = (pos.getY(i) + SHOCK_H / 2) / SHOCK_H;
      const b = t < 0.4 ? 1 : THREE.MathUtils.lerp(1, 0.18, (t - 0.4) / 0.6);
      c.copy(crest).multiplyScalar(b);
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    return g;
  }, [crest]);

  const obj = useMemo(() => new THREE.Object3D(), []);
  const quat = useMemo(() => new THREE.Quaternion(), []);
  const tmpDir = useMemo(() => new THREE.Vector3(), []);

  useLayoutEffect(() => {
    if (!inst.current) return;
    inst.current.frustumCulled = false;
    const m = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < spikes.length; i++) inst.current.setMatrixAt(i, m);
    inst.current.instanceMatrix.needsUpdate = true;
  }, [spikes.length]);

  useFrame((_, delta) => {
    if (done.current) return;
    const dt = Math.min(delta, 0.05);
    elapsed.current += dt;
    const k = Math.min(1, elapsed.current / spawn.duration);
    const front = (1 - Math.pow(1 - k, 2)) * spawn.radius;
    const fade = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
    const a = Math.max(0, fade);

    if (ring.current) {
      const s = Math.max(0.001, front);
      ring.current.scale.set(s, s, s);
      (ring.current.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.9;
    }
    if (ring2.current) {
      const s = Math.max(0.001, front * 0.82);
      ring2.current.scale.set(s, s, s);
      (ring2.current.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.5;
    }
    if (shock.current) {
      const s = Math.max(0.001, front * 1.04);
      shock.current.scale.set(s, 1, s);
      (shock.current.material as THREE.MeshBasicMaterial).opacity =
        Math.pow(1 - k, 1.5) * 0.55;
    }
    if (inst.current) {
      for (let i = 0; i < spikes.length; i++) {
        const sp = spikes[i];
        const r = sp.radFrac * spawn.radius;
        const rise = THREE.MathUtils.clamp(
          (front - r) / (spawn.radius * 0.12),
          0,
          1,
        );
        const grow = rise * a;
        const hh = sp.h * 1.2 * grow;
        obj.position.set(
          Math.cos(sp.angle) * r,
          hh * 0.5,
          Math.sin(sp.angle) * r,
        );
        tmpDir
          .set(Math.cos(sp.angle) * sp.tilt, 1, Math.sin(sp.angle) * sp.tilt)
          .normalize();
        quat.setFromUnitVectors(UP, tmpDir);
        obj.quaternion.copy(quat);
        const w = 0.12 + 0.06 * grow;
        obj.scale.set(w, Math.max(0.001, hh), w);
        obj.updateMatrix();
        inst.current.setMatrixAt(i, obj.matrix);
      }
      inst.current.instanceMatrix.needsUpdate = true;
      (inst.current.material as THREE.MeshBasicMaterial).opacity = a;
    }
    if (haze.current) {
      for (let i = 0; i < parts.length; i++) {
        const pt = parts[i];
        pt.y += dt * pt.speed * 0.4;
        if (pt.y > 1) pt.y -= 1;
        const r = pt.radFrac * front;
        positions[i * 3] = Math.cos(pt.angle) * r;
        positions[i * 3 + 1] = pt.y * 1.2;
        positions[i * 3 + 2] = Math.sin(pt.angle) * r;
      }
      haze.current.geometry.attributes.position.needsUpdate = true;
      (haze.current.material as THREE.PointsMaterial).opacity = a * 0.9;
    }
    if (light.current) light.current.intensity = 7 * a;

    if (k >= 1) {
      done.current = true;
      removeFrostWave(spawn.id);
      onDone();
    }
  });

  return (
    <group position={spawn.position.toArray()}>
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
        <ringGeometry args={[0.86, 1.0, 64]} />
        <meshBasicMaterial
          color={crest}
          transparent
          opacity={0}
          side={THREE.DoubleSide}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
      <mesh ref={ring2} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <ringGeometry args={[0.5, 0.9, 64]} />
        <meshBasicMaterial
          color={ice}
          transparent
          opacity={0}
          side={THREE.DoubleSide}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
      <mesh ref={shock} geometry={shockGeo} position={[0, SHOCK_H / 2, 0]}>
        <meshBasicMaterial
          vertexColors
          transparent
          opacity={0}
          side={THREE.DoubleSide}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
      <instancedMesh ref={inst} args={[undefined, undefined, spikes.length]}>
        <coneGeometry args={[0.5, 1, 5]} />
        <meshBasicMaterial
          color={ice}
          transparent
          opacity={0}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </instancedMesh>
      <points ref={haze}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        </bufferGeometry>
        <pointsMaterial
          color={crest}
          size={0.12}
          transparent
          opacity={0}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
      <pointLight ref={light} color={ice} intensity={0} distance={spawn.radius * 2} />
    </group>
  );
}