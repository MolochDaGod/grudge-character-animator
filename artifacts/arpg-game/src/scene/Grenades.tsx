import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import {
  blasts,
  grenades,
  updateGrenades,
  BLAST_DURATION,
  BLAST_RADIUS,
} from "./grenades";
import { clampDelta } from "./frameMath";

// Pooled renderer for thrown grenades + their explosions. Geometry/materials are
// created once per pool slot and reused; nothing is allocated or disposed at
// throw time, so spamming grenades stays lag-free.
export function Grenades() {
  const grenRefs = useRef<(THREE.Mesh | null)[]>([]);
  const ringRefs = useRef<(THREE.Mesh | null)[]>([]);
  const coreRefs = useRef<(THREE.Mesh | null)[]>([]);
  const lightRefs = useRef<(THREE.PointLight | null)[]>([]);

  useFrame((_, rawDt) => {
    const dt = clampDelta(rawDt);
    updateGrenades(dt);

    for (let i = 0; i < grenades.length; i++) {
      const g = grenades[i];
      const m = grenRefs.current[i];
      if (!m) continue;
      m.visible = g.active;
      if (g.active) {
        m.position.copy(g.pos);
        m.rotation.set(g.spin * 0.6, g.spin, 0);
      }
    }

    for (let i = 0; i < blasts.length; i++) {
      const b = blasts[i];
      const ring = ringRefs.current[i];
      const core = coreRefs.current[i];
      const light = lightRefs.current[i];
      const p = b.active ? b.t / BLAST_DURATION : 1;
      const fade = 1 - p;
      if (ring) {
        ring.visible = b.active;
        if (b.active) {
          ring.position.set(b.pos.x, 0.05, b.pos.z);
          ring.scale.setScalar(0.3 + p * BLAST_RADIUS);
          (ring.material as THREE.MeshBasicMaterial).opacity = fade * 0.85;
        }
      }
      if (core) {
        core.visible = b.active;
        if (b.active) {
          core.position.copy(b.pos);
          core.scale.setScalar(0.4 + p * 2.4);
          (core.material as THREE.MeshBasicMaterial).opacity = fade;
        }
      }
      if (light) {
        light.visible = b.active;
        if (b.active) {
          light.position.set(b.pos.x, b.pos.y + 0.6, b.pos.z);
          light.intensity = fade * 45;
        }
      }
    }
  });

  return (
    <group>
      {grenades.map((_, i) => (
        <mesh
          key={`g${i}`}
          ref={(el) => {
            grenRefs.current[i] = el;
          }}
          visible={false}
          castShadow
        >
          <sphereGeometry args={[0.09, 12, 12]} />
          <meshStandardMaterial color="#3a4a2f" roughness={0.6} metalness={0.3} />
        </mesh>
      ))}
      {blasts.map((_, i) => (
        <group key={`b${i}`}>
          <mesh
            ref={(el) => {
              ringRefs.current[i] = el;
            }}
            rotation-x={-Math.PI / 2}
            visible={false}
          >
            <ringGeometry args={[0.82, 1, 40]} />
            <meshBasicMaterial
              color="#ffae57"
              transparent
              opacity={0}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
          <mesh
            ref={(el) => {
              coreRefs.current[i] = el;
            }}
            visible={false}
          >
            <sphereGeometry args={[1, 16, 16]} />
            <meshBasicMaterial color="#ffd591" transparent opacity={0} depthWrite={false} />
          </mesh>
          <pointLight
            ref={(el) => {
              lightRefs.current[i] = el;
            }}
            color="#ff9b4d"
            distance={11}
            intensity={0}
            visible={false}
          />
        </group>
      ))}
    </group>
  );
}
