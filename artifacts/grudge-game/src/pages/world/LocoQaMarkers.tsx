import { Html } from "@react-three/drei";
import { LOCO_QA_ZONES } from "./locoQa";

// Floating zone labels over the locomotion QA course. Cosmetic only — no physics.

export function LocoQaMarkers() {
  return (
    <>
      {LOCO_QA_ZONES.map((z) => (
        <group key={z.id} position={[z.pos[0], z.pos[1] + 1.6, z.pos[2]]}>
          <mesh>
            <sphereGeometry args={[0.12, 12, 12]} />
            <meshStandardMaterial color="#5eead4" emissive="#0d9488" emissiveIntensity={0.6} />
          </mesh>
          <Html
            center
            distanceFactor={14}
            style={{
              pointerEvents: "none",
              userSelect: "none",
              whiteSpace: "nowrap",
              padding: "2px 8px",
              borderRadius: 4,
              background: "rgba(0,0,0,0.72)",
              border: "1px solid rgba(94,234,212,0.35)",
              color: "#ccfbf1",
              fontSize: 11,
              fontWeight: 600,
              letterSpacing: "0.04em",
              textTransform: "uppercase",
            }}
          >
            {z.label}
          </Html>
        </group>
      ))}
    </>
  );
}