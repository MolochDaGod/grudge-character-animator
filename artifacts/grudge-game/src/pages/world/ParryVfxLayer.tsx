import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import type { ParryStyle } from "@workspace/game-content";
import { parryVfx } from "./parryStore";

const STYLE_COLOR: Record<ParryStyle, number> = {
  shield: 0x6ec8ff,
  weapon: 0xffa040,
  magic: 0xb06cff,
};

interface Burst {
  t: number;
  style: ParryStyle;
  success: boolean;
  x: number;
  y: number;
  z: number;
}

/**
 * Parry contact VFX — shield flash, weapon spark, or arcane force-field ripple.
 * Listens to `parryVfx.token` bumps from parryStore.
 */
export function ParryVfxLayer() {
  const tokenRef = useRef(parryVfx.token);
  const burstRef = useRef<Burst | null>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const shieldRef = useRef<THREE.Mesh>(null);
  const fieldRef = useRef<THREE.Mesh>(null);
  const sparkGeom = useMemo(() => new THREE.BufferGeometry(), []);
  const sparkPos = useMemo(() => new Float32Array(72), []);
  const sparkVel = useRef(new Float32Array(72));
  const pointsRef = useRef<THREE.Points>(null);

  useFrame((_, delta) => {
    if (parryVfx.token !== tokenRef.current) {
      tokenRef.current = parryVfx.token;
      burstRef.current = {
        t: 1,
        style: parryVfx.style,
        success: parryVfx.success,
        x: parryVfx.x,
        y: parryVfx.y,
        z: parryVfx.z,
      };
      const arch = STYLE_COLOR[parryVfx.style];
      for (let i = 0; i < 24; i++) {
        const o = i * 3;
        sparkPos[o] = parryVfx.x;
        sparkPos[o + 1] = parryVfx.y;
        sparkPos[o + 2] = parryVfx.z;
        const a = Math.random() * Math.PI * 2;
        const sp = parryVfx.success ? 2.8 + Math.random() * 2.2 : 1.2 + Math.random();
        sparkVel.current[o] = Math.cos(a) * sp;
        sparkVel.current[o + 1] = 0.4 + Math.random() * 1.6;
        sparkVel.current[o + 2] = Math.sin(a) * sp;
      }
      sparkGeom.setAttribute("position", new THREE.BufferAttribute(sparkPos, 3));
      sparkGeom.attributes.position.needsUpdate = true;
      if (ringRef.current) {
        ringRef.current.position.set(parryVfx.x, parryVfx.y - 0.5, parryVfx.z);
        (ringRef.current.material as THREE.MeshBasicMaterial).color.setHex(arch);
      }
      if (shieldRef.current) {
        shieldRef.current.position.set(parryVfx.x, parryVfx.y, parryVfx.z);
        (shieldRef.current.material as THREE.MeshBasicMaterial).color.setHex(arch);
      }
      if (fieldRef.current) {
        fieldRef.current.position.set(parryVfx.x, parryVfx.y, parryVfx.z);
        (fieldRef.current.material as THREE.MeshBasicMaterial).color.setHex(arch);
      }
    }

    const b = burstRef.current;
    if (!b || b.t <= 0) {
      if (ringRef.current) ringRef.current.visible = false;
      if (shieldRef.current) shieldRef.current.visible = false;
      if (fieldRef.current) fieldRef.current.visible = false;
      if (pointsRef.current) pointsRef.current.visible = false;
      return;
    }

    b.t -= delta * (b.success ? 2.4 : 3.2);
    const w = Math.max(0, b.t);
    const color = STYLE_COLOR[b.style];

    if (pointsRef.current) {
      pointsRef.current.visible = true;
      for (let i = 0; i < 24; i++) {
        const o = i * 3;
        sparkPos[o] += sparkVel.current[o] * delta;
        sparkPos[o + 1] += sparkVel.current[o + 1] * delta;
        sparkPos[o + 2] += sparkVel.current[o + 2] * delta;
        sparkVel.current[o + 1] -= 4 * delta;
      }
      sparkGeom.attributes.position.needsUpdate = true;
      (pointsRef.current.material as THREE.PointsMaterial).opacity = w * 0.9;
      (pointsRef.current.material as THREE.PointsMaterial).color.setHex(color);
    }

    if (ringRef.current) {
      ringRef.current.visible = true;
      const s = 0.6 + (1 - w) * (b.success ? 2.8 : 1.4);
      ringRef.current.scale.setScalar(s);
      (ringRef.current.material as THREE.MeshBasicMaterial).opacity = w * 0.55;
    }

    if (shieldRef.current) {
      shieldRef.current.visible = b.style === "shield";
      shieldRef.current.scale.setScalar(0.9 + (1 - w) * 0.5);
      (shieldRef.current.material as THREE.MeshBasicMaterial).opacity = w * 0.42;
    }

    if (fieldRef.current) {
      fieldRef.current.visible = b.style === "magic";
      const pulse = 1 + Math.sin((1 - w) * 14) * 0.08;
      fieldRef.current.scale.setScalar((0.7 + (1 - w) * 0.9) * pulse);
      (fieldRef.current.material as THREE.MeshBasicMaterial).opacity = w * 0.35;
    }
  });

  return (
    <group>
      <mesh ref={ringRef} rotation-x={-Math.PI / 2} visible={false}>
        <ringGeometry args={[0.35, 0.55, 32]} />
        <meshBasicMaterial color={0x6ec8ff} transparent opacity={0.5} side={THREE.DoubleSide} />
      </mesh>
      <mesh ref={shieldRef} visible={false}>
        <planeGeometry args={[0.9, 1.1]} />
        <meshBasicMaterial color={0x6ec8ff} transparent opacity={0.4} side={THREE.DoubleSide} />
      </mesh>
      <mesh ref={fieldRef} visible={false}>
        <sphereGeometry args={[0.65, 24, 16]} />
        <meshBasicMaterial color={0xb06cff} transparent opacity={0.3} wireframe />
      </mesh>
      <points ref={pointsRef} geometry={sparkGeom} visible={false}>
        <pointsMaterial size={0.08} transparent opacity={0.9} depthWrite={false} />
      </points>
    </group>
  );
}