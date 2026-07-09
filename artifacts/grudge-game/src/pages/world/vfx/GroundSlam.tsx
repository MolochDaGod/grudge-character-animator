import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { removeGroundSlam, type GroundSlamSpawn } from "../worldStore";

/** Danger Room–style ground slam: flash disc, shockwave ring, crack arms, debris. */
export function GroundSlamMesh({
  spawn,
  onDone,
}: {
  spawn: GroundSlamSpawn;
  onDone: () => void;
}) {
  const elapsed = useRef(0);
  const done = useRef(false);
  const flash = useRef<THREE.Mesh>(null);
  const ring = useRef<THREE.Mesh>(null);
  const cracks = useRef<THREE.LineSegments>(null);
  const debris = useRef<THREE.Points>(null);
  const streak = useRef<THREE.Mesh>(null);

  const tint = useMemo(() => new THREE.Color(spawn.color), [spawn.color]);

  const crackGeo = useMemo(() => {
    const arms = 8;
    const pts: number[] = [];
    const r = spawn.radius;
    for (let s = 0; s < arms; s++) {
      const base = (s / arms) * Math.PI * 2;
      let rad = 0.12;
      let angle = base + (Math.random() - 0.5) * 0.3;
      const ctrl = [new THREE.Vector3(0, 0.02, 0)];
      const steps = 3 + Math.floor(Math.random() * 2);
      for (let i = 0; i < steps; i++) {
        rad += (r / steps) * (0.65 + Math.random() * 0.7);
        angle += (Math.random() - 0.5) * 0.4;
        const clamped = Math.min(rad, r * 1.1);
        ctrl.push(
          new THREE.Vector3(Math.cos(angle) * clamped, 0.02, Math.sin(angle) * clamped),
        );
      }
      const spline = new THREE.CatmullRomCurve3(ctrl, false, "centripetal", 0.5);
      const samples = spline.getSpacedPoints(16);
      for (let i = 0; i < samples.length - 1; i++) {
        pts.push(samples[i].x, samples[i].y, samples[i].z);
        pts.push(samples[i + 1].x, samples[i + 1].y, samples[i + 1].z);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    return g;
  }, [spawn.radius]);

  const debrisData = useMemo(() => {
    const count = spawn.debrisCount;
    const pos = new Float32Array(count * 3);
    const vel = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const speed = 0.5 + Math.random() * spawn.radius * 0.35;
      vel[i * 3] = Math.cos(a) * speed;
      vel[i * 3 + 1] = 0.7 + Math.random() * 1.1;
      vel[i * 3 + 2] = Math.sin(a) * speed;
    }
    return { pos, vel, count };
  }, [spawn.debrisCount, spawn.radius]);

  useFrame((_, delta) => {
    if (done.current) return;
    elapsed.current += delta;
    const t = elapsed.current;

    const flashM = flash.current;
    if (flashM) {
      const p = Math.min(1, t / 0.25);
      const mat = flashM.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.pow(1 - p, 0.4);
      const s = 1 + p * 1.8;
      flashM.scale.set(s * 0.6, 1, s * 0.6);
    }

    const ringM = ring.current;
    if (ringM) {
      const p = Math.min(1, t / 0.65);
      const eased = 1 - (1 - p) ** 2;
      ringM.scale.setScalar(eased * spawn.radius);
      const mat = ringM.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.9 * (1 - p);
    }

    const crackM = cracks.current;
    if (crackM) {
      const p = Math.min(1, t / 1.2);
      const mat = crackM.material as THREE.LineBasicMaterial;
      mat.opacity = 1 - p;
    }

    const debrisM = debris.current;
    if (debrisM) {
      const { pos, vel, count } = debrisData;
      const dt = Math.min(delta, 0.05);
      for (let i = 0; i < count; i++) {
        vel[i * 3 + 1] -= 5.5 * dt;
        pos[i * 3] += vel[i * 3] * dt;
        pos[i * 3 + 1] += vel[i * 3 + 1] * dt;
        pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
      }
      debrisM.geometry.attributes.position.needsUpdate = true;
      const mat = debrisM.material as THREE.PointsMaterial;
      mat.opacity = Math.max(0, 1 - t / 1);
    }

    const streakM = streak.current;
    if (streakM) {
      const p = Math.min(1, t / 0.2);
      const mat = streakM.material as THREE.MeshBasicMaterial;
      mat.opacity = 1 - p;
      streakM.scale.y = 1 - p * 0.85;
    }

    if (t >= 1.4 && !done.current) {
      done.current = true;
      removeGroundSlam(spawn.id);
      onDone();
    }
  });

  const ringGeo = useMemo(() => {
    const ellipse = new THREE.EllipseCurve(0, 0, 1, 1, 0, Math.PI * 2);
    const pts2d = ellipse.getPoints(48);
    const pts3d = pts2d.map((p) => new THREE.Vector3(p.x, 0, p.y));
    const spline = new THREE.CatmullRomCurve3(pts3d, true, "catmullrom", 0.5);
    return new THREE.TubeGeometry(spline, 64, 0.05, 8, true);
  }, []);

  return (
    <group position={spawn.position}>
      <mesh ref={flash} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.6, 24]} />
        <meshBasicMaterial
          color={tint}
          transparent
          opacity={1}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          side={THREE.DoubleSide}
          toneMapped={false}
        />
      </mesh>
      <mesh ref={ring} geometry={ringGeo}>
        <meshBasicMaterial
          color={tint}
          transparent
          opacity={0.9}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <lineSegments ref={cracks} geometry={crackGeo}>
        <lineBasicMaterial
          color={tint}
          transparent
          opacity={1}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </lineSegments>
      <points ref={debris}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[debrisData.pos, 3]} />
        </bufferGeometry>
        <pointsMaterial
          color={tint}
          size={0.1}
          transparent
          opacity={1}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          sizeAttenuation
          toneMapped={false}
        />
      </points>
      {spawn.meteor && (
        <mesh ref={streak} position={[0, 1.75, 0]}>
          <cylinderGeometry args={[0.04, 0.12, 3.5, 6]} />
          <meshBasicMaterial
            color={tint}
            transparent
            opacity={1}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      )}
    </group>
  );
}