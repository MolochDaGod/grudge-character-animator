import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import type { ClashKind } from "@workspace/game-content";
import { clashVfx } from "./parryStore";
import { EarthquakeBurst, queueEarthquake } from "./vfx/EarthquakeBurst";

const KIND_COLOR: Record<ClashKind, number> = {
  parry: 0xfff4a8,
  block: 0x88c8ff,
  wall: 0xff6040,
  ground: 0xc8a060,
};

interface Burst {
  t: number;
  kind: ClashKind;
  x: number;
  y: number;
  z: number;
  nx: number;
  nz: number;
  power: number;
}

/**
 * Anime clash VFX — cross-flash, speed lines, and earthquake ground rings for
 * parry/block clashes plus wall/ground environmental slams.
 */
export function ClashVfxLayer() {
  const tokenRef = useRef(clashVfx.token);
  const burstRef = useRef<Burst | null>(null);
  const flashRef = useRef<THREE.Mesh>(null);
  const lineRef = useRef<THREE.Mesh>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const ring2Ref = useRef<THREE.Mesh>(null);
  const sparkGeom = useMemo(() => new THREE.BufferGeometry(), []);
  const sparkPos = useMemo(() => new Float32Array(60), []);
  const sparkVel = useRef(new Float32Array(60));
  const pointsRef = useRef<THREE.Points>(null);

  useFrame((_, delta) => {
    if (clashVfx.token !== tokenRef.current) {
      tokenRef.current = clashVfx.token;
      burstRef.current = {
        t: 1,
        kind: clashVfx.kind,
        x: clashVfx.x,
        y: clashVfx.y,
        z: clashVfx.z,
        nx: clashVfx.nx,
        nz: clashVfx.nz,
        power: clashVfx.power,
      };
      if (clashVfx.kind === "ground" || clashVfx.kind === "wall") {
        queueEarthquake(
          clashVfx.x,
          clashVfx.kind === "ground" ? 0.02 : clashVfx.y - 0.5,
          clashVfx.z,
          clashVfx.power,
        );
      }
      const isGround = clashVfx.kind === "ground" || clashVfx.kind === "wall";
      for (let i = 0; i < 20; i++) {
        const o = i * 3;
        sparkPos[o] = clashVfx.x;
        sparkPos[o + 1] = isGround ? 0.08 : clashVfx.y;
        sparkPos[o + 2] = clashVfx.z;
        const a = Math.random() * Math.PI * 2;
        const sp = (2 + Math.random() * 4) * clashVfx.power;
        sparkVel.current[o] = Math.cos(a) * sp;
        sparkVel.current[o + 1] = isGround ? 0.6 + Math.random() * 2.5 : 0.5 + Math.random() * 2;
        sparkVel.current[o + 2] = Math.sin(a) * sp;
      }
      sparkGeom.setAttribute("position", new THREE.BufferAttribute(sparkPos, 3));
      sparkGeom.attributes.position.needsUpdate = true;
    }

    const b = burstRef.current;
    if (!b || b.t <= 0) {
      if (flashRef.current) flashRef.current.visible = false;
      if (lineRef.current) lineRef.current.visible = false;
      if (ringRef.current) ringRef.current.visible = false;
      if (ring2Ref.current) ring2Ref.current.visible = false;
      if (pointsRef.current) pointsRef.current.visible = false;
      return;
    }

    const dur = b.kind === "ground" || b.kind === "wall" ? 1.4 : 0.55;
    b.t -= delta / dur;
    const w = Math.max(0, b.t);
    const color = KIND_COLOR[b.kind];
    const isEnv = b.kind === "ground" || b.kind === "wall";

    if (flashRef.current) {
      flashRef.current.visible = !isEnv || w > 0.5;
      flashRef.current.position.set(b.x, b.y, b.z);
      const squash = 1 + (1 - w) * 0.8 * b.power;
      flashRef.current.scale.set(squash, 0.15 + (1 - w) * 0.5, squash);
      flashRef.current.rotation.y = Math.atan2(b.nx, b.nz);
      (flashRef.current.material as THREE.MeshBasicMaterial).color.setHex(color);
      (flashRef.current.material as THREE.MeshBasicMaterial).opacity = w * 0.85;
    }

    if (lineRef.current) {
      lineRef.current.visible = b.kind === "parry" || b.kind === "block";
      lineRef.current.position.set(b.x, b.y, b.z);
      lineRef.current.rotation.y = Math.atan2(b.nx, b.nz);
      const len = 0.4 + (1 - w) * 2.2 * b.power;
      lineRef.current.scale.set(len, 1, 0.08 + (1 - w) * 0.25);
      (lineRef.current.material as THREE.MeshBasicMaterial).opacity = w;
    }

    if (ringRef.current) {
      const showRing = isEnv || b.kind === "parry";
      ringRef.current.visible = showRing;
      ringRef.current.position.set(b.x, isEnv ? 0.04 : b.y - 0.6, b.z);
      const r = isEnv ? 0.3 + (1 - w) * 3.5 * b.power : 0.5 + (1 - w) * 1.8;
      ringRef.current.scale.setScalar(r);
      (ringRef.current.material as THREE.MeshBasicMaterial).color.setHex(color);
      (ringRef.current.material as THREE.MeshBasicMaterial).opacity = w * (isEnv ? 0.7 : 0.45);
    }

    if (ring2Ref.current) {
      ring2Ref.current.visible = isEnv && w > 0.2;
      ring2Ref.current.position.set(b.x, 0.06, b.z);
      const r2 = 0.15 + (1 - w) * 5 * b.power;
      ring2Ref.current.scale.setScalar(r2);
      (ring2Ref.current.material as THREE.MeshBasicMaterial).opacity = w * 0.35;
    }

    if (pointsRef.current) {
      pointsRef.current.visible = true;
      for (let i = 0; i < 20; i++) {
        const o = i * 3;
        sparkPos[o] += sparkVel.current[o] * delta;
        sparkPos[o + 1] += sparkVel.current[o + 1] * delta;
        sparkPos[o + 2] += sparkVel.current[o + 2] * delta;
        sparkVel.current[o + 1] -= (isEnv ? 6 : 4) * delta;
      }
      sparkGeom.attributes.position.needsUpdate = true;
      (pointsRef.current.material as THREE.PointsMaterial).opacity = w * 0.9;
      (pointsRef.current.material as THREE.PointsMaterial).color.setHex(color);
    }
  });

  return (
    <group>
      <EarthquakeBurst />
      <mesh ref={flashRef} visible={false}>
        <planeGeometry args={[1.2, 1.2]} />
        <meshBasicMaterial color={0xfff4a8} transparent opacity={0.8} side={THREE.DoubleSide} />
      </mesh>
      <mesh ref={lineRef} visible={false}>
        <boxGeometry args={[1, 0.06, 1]} />
        <meshBasicMaterial color={0xffffff} transparent opacity={0.9} />
      </mesh>
      <mesh ref={ringRef} rotation-x={-Math.PI / 2} visible={false}>
        <ringGeometry args={[0.85, 1.05, 32]} />
        <meshBasicMaterial color={0xc8a060} transparent opacity={0.5} side={THREE.DoubleSide} />
      </mesh>
      <mesh ref={ring2Ref} rotation-x={-Math.PI / 2} visible={false}>
        <ringGeometry args={[0.92, 1.0, 24]} />
        <meshBasicMaterial color={0x8a6030} transparent opacity={0.35} side={THREE.DoubleSide} wireframe />
      </mesh>
      <points ref={pointsRef} geometry={sparkGeom} visible={false}>
        <pointsMaterial size={0.1} transparent opacity={0.9} depthWrite={false} />
      </points>
    </group>
  );
}