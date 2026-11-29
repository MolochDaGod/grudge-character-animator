import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { spellBolts, tickToonSpells } from "./toonSpellVfx";

const _pos = new THREE.Vector3();

export function ToonSpells() {
  const meshes = useRef<(THREE.Mesh | null)[]>([]);

  useFrame((_, dt) => {
    tickToonSpells(dt);
    for (let i = 0; i < spellBolts.length; i++) {
      const b = spellBolts[i];
      const m = meshes.current[i];
      if (!m) continue;
      m.visible = b.active;
      if (!b.active) continue;
      const u = Math.min(1, b.t / b.life);
      _pos.lerpVectors(b.from, b.to, u);
      m.position.copy(_pos);
      const mat = m.material as THREE.MeshBasicMaterial;
      mat.color.setHex(b.color);
      mat.opacity = 1 - u * 0.65;
      const s = 0.18 + (b.color === 0xfde68a ? 0.22 : 0) * u;
      m.scale.setScalar(s);
    }
  });

  return (
    <group>
      {spellBolts.map((_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            meshes.current[i] = el;
          }}
          visible={false}
        >
          <sphereGeometry args={[1, 12, 12]} />
          <meshBasicMaterial
            color={0xffffff}
            transparent
            opacity={1}
            toneMapped={false}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
}
