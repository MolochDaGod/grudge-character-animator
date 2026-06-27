import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import { targets, type TargetRT } from "./shooting";

// Practice-range targets. Two kinds (see shooting.ts): "static" plates on a post
// that flash + wobble when struck, and "popup" boards on a base hinge that knock
// flat and auto-raise. All meshes are created once and re-posed every frame from
// the runtime state (advanced by the rig's updateShooting) — nothing allocates
// at hit time. Pop-up knockdown angle is computed here from the phase timer.

const KNOCK_DUR = 0.32;
const RAISE_DUR = 0.5;
const KNOCK_ANGLE = -1.45; // radians: top tips away from the firing line (−Z)

// Smoothstep ease shared by knock/raise so the motion eases in + out.
function ease(u: number): number {
  const c = u < 0 ? 0 : u > 1 ? 1 : u;
  return c * c * (3 - 2 * c);
}

// Current hinge rotation (about local X) for a pop-up given its phase + timer.
function popupTilt(t: TargetRT): number {
  switch (t.phase) {
    case "falling":
      return ease(t.phaseT / KNOCK_DUR) * KNOCK_ANGLE;
    case "down":
      return KNOCK_ANGLE;
    case "rising":
      return (1 - ease(t.phaseT / RAISE_DUR)) * KNOCK_ANGLE;
    default:
      return 0;
  }
}

export function Targets() {
  // Per-target refs: the outer group (slid for moving targets), a hinge group
  // (rotated for pop-up knockdown), and the material whose emissive we punch on
  // a hit flash.
  const rootRefs = useRef<(THREE.Group | null)[]>([]);
  const hingeRefs = useRef<(THREE.Group | null)[]>([]);
  const matRefs = useRef<(THREE.MeshStandardMaterial | null)[]>([]);

  useFrame(() => {
    for (let i = 0; i < targets.length; i++) {
      const t = targets[i];
      const root = rootRefs.current[i];
      const hinge = hingeRefs.current[i];
      const mat = matRefs.current[i];
      // Moving targets: track the live center along its slide axis. (The base
      // Y/Z bake the hinge/post offset, so only the moving axes are updated.)
      if (root && t.def.motion) {
        if (t.def.motion.axis === "x") root.position.x = t.livePos[0];
        else root.position.z = t.livePos[2];
      }
      if (hinge) {
        if (t.def.kind === "popup") {
          hinge.rotation.x = popupTilt(t);
        } else {
          // Static plate: a quick wobble + scale punch on hit, settling to rest.
          const f = t.hitFlash;
          hinge.rotation.z = Math.sin(t.hitFlash * 40) * 0.12 * f;
          const s = 1 + f * 0.12;
          hinge.scale.setScalar(s);
        }
      }
      if (mat) {
        // Emissive ping on every hit (both kinds), fading with hitFlash.
        mat.emissiveIntensity = t.hitFlash * 2.2;
      }
    }
  });

  return (
    <group>
      {targets.map((t, i) => {
        const [x, y, z] = t.def.pos;
        const [, hy] = t.def.half;
        const isPopup = t.def.kind === "popup";
        // Pop-ups hinge at their base; the board is offset up so it stands. Static
        // plates pivot about their own center on a fixed post.
        const hingeY = isPopup ? y - hy : y;
        const boardY = isPopup ? hy : 0;
        return (
          <group
            key={t.def.id}
            position={[x, hingeY, z]}
            ref={(el) => {
              rootRefs.current[i] = el;
            }}
          >
            {/* Support post / base — does not move with the hinge. */}
            {isPopup ? (
              <mesh position={[0, 0.07, 0]} castShadow>
                <boxGeometry args={[1.1, 0.14, 0.5]} />
                <meshStandardMaterial color="#2b3240" roughness={0.9} />
              </mesh>
            ) : (
              <mesh position={[0, -hy + 0.0, 0]} castShadow>
                <cylinderGeometry args={[0.08, 0.1, y, 10]} />
                <meshStandardMaterial color="#2b3240" roughness={0.9} />
              </mesh>
            )}

            <group
              ref={(el) => {
                hingeRefs.current[i] = el;
              }}
            >
              {isPopup ? (
                // Pop-up board: a humanoid silhouette plate facing the firing line.
                <group position={[0, boardY, 0]}>
                  <mesh castShadow>
                    <boxGeometry args={[0.78, 1.3, 0.12]} />
                    <meshStandardMaterial
                      ref={(el) => {
                        matRefs.current[i] = el;
                      }}
                      color="#b54034"
                      emissive="#ffd27a"
                      emissiveIntensity={0}
                      roughness={0.7}
                    />
                  </mesh>
                  {/* Head + scoring center dot for read. */}
                  <mesh position={[0, 0.82, 0.07]} castShadow>
                    <boxGeometry args={[0.4, 0.4, 0.1]} />
                    <meshStandardMaterial color="#b54034" roughness={0.7} />
                  </mesh>
                  <mesh position={[0, 0, 0.075]} rotation-x={0}>
                    <circleGeometry args={[0.16, 20]} />
                    <meshStandardMaterial color="#f4e4c1" roughness={0.6} />
                  </mesh>
                </group>
              ) : (
                // Static plate: concentric scoring rings face the firing line (+Z).
                // rotation-y π flips the disc so the painted face points at the shooter
                // (the cylinder cap alone faces the wrong way from the start camera).
                <group
                  position={[0, boardY, 0]}
                  rotation-x={-Math.PI / 2}
                  rotation-y={Math.PI}
                >
                  <mesh castShadow>
                    <cylinderGeometry args={[0.6, 0.6, 0.1, 28]} />
                    <meshStandardMaterial
                      ref={(el) => {
                        matRefs.current[i] = el;
                      }}
                      color="#d9dde4"
                      emissive="#ffd27a"
                      emissiveIntensity={0}
                      roughness={0.55}
                      metalness={0.2}
                    />
                  </mesh>
                  <mesh position={[0, 0.055, 0]}>
                    <cylinderGeometry args={[0.4, 0.4, 0.02, 28]} />
                    <meshStandardMaterial color="#c0392b" roughness={0.6} />
                  </mesh>
                  <mesh position={[0, 0.065, 0]}>
                    <cylinderGeometry args={[0.16, 0.16, 0.02, 24]} />
                    <meshStandardMaterial color="#f4c542" roughness={0.6} />
                  </mesh>
                </group>
              )}
            </group>
          </group>
        );
      })}
    </group>
  );
}
