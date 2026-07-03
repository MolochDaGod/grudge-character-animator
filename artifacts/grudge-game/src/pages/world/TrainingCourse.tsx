import { useEffect } from "react";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { registerWater, unregisterWater, type WaterVolume } from "./worldStore";

// ── Locomotion QA course ─────────────────────────────────────────────────────
//
// Labelled test structures for the /world movement harness (parkour, climb,
// ledges, swim pool). Walls are ordinary fixed colliders — GameCharacter's
// horizontal wall probe picks them up with no extra registry. The swim pool
// registers a water volume (non-solid) for buoyancy + swim locomotion.

type Block = {
  pos: [number, number, number];
  /** Full extents (width, height, depth) in metres. */
  size: [number, number, number];
  color: string;
};

const HALF = (s: [number, number, number]): [number, number, number] => [
  s[0] / 2,
  s[1] / 2,
  s[2] / 2,
];

// Course origin (course-local coords are offset by this).
const OX = -22;
const OZ = -2;

const WALL = "#3a3350";
const WALL_HI = "#473d63";
const LEDGE = "#574a73";

const BLOCKS: Block[] = [
  // Tall climb wall (jump at it while holding G to latch and scale).
  { pos: [OX, 3, OZ - 4], size: [6, 6, 0.6], color: WALL_HI },

  // Wall-run corridor: two parallel walls with a runnable gap between them.
  { pos: [OX - 3.2, 2, OZ + 4], size: [0.6, 4, 10], color: WALL },
  { pos: [OX + 3.2, 2, OZ + 4], size: [0.6, 4, 10], color: WALL },

  // Stepped ledges climbing up beside the corridor (landing targets).
  { pos: [OX + 6.5, 0.5, OZ + 1], size: [3, 1, 3], color: LEDGE },
  { pos: [OX + 8.5, 1.25, OZ + 4], size: [3, 2.5, 3], color: LEDGE },
  { pos: [OX + 10.5, 2.25, OZ + 7], size: [3, 4.5, 3], color: LEDGE },
];

// Dedicated swim QA pool (right of spawn) — rim blocks + registered water volume.
const POOL_CENTER: [number, number, number] = [10, 0, 0];
const POOL_HALF: [number, number, number] = [4, 0.15, 4];
const POOL_SURFACE_Y = 0.4;

const POOL_RIM: Block[] = [
  { pos: [10, 0.25, -4.2], size: [8.4, 0.5, 0.4], color: "#2a4a6e" },
  { pos: [10, 0.25, 4.2], size: [8.4, 0.5, 0.4], color: "#2a4a6e" },
  { pos: [6.2, 0.25, 0], size: [0.4, 0.5, 8.4], color: "#2a4a6e" },
  { pos: [13.8, 0.25, 0], size: [0.4, 0.5, 8.4], color: "#2a4a6e" },
];

const POOL_WATER_VOL: WaterVolume = {
  minX: POOL_CENTER[0] - POOL_HALF[0],
  maxX: POOL_CENTER[0] + POOL_HALF[0],
  minY: -0.6,
  maxY: 1.8,
  minZ: POOL_CENTER[2] - POOL_HALF[2],
  maxZ: POOL_CENTER[2] + POOL_HALF[2],
};

function PoolWaterVolume() {
  useEffect(() => {
    registerWater(POOL_WATER_VOL);
    return () => unregisterWater(POOL_WATER_VOL);
  }, []);
  return null;
}

export function TrainingCourse() {
  return (
    <>
      <PoolWaterVolume />
      <RigidBody type="fixed" colliders={false}>
        {BLOCKS.map((b, i) => (
          <group key={i}>
            <mesh position={b.pos} castShadow receiveShadow>
              <boxGeometry args={b.size} />
              <meshStandardMaterial color={b.color} roughness={0.95} metalness={0} />
            </mesh>
            <CuboidCollider args={HALF(b.size)} position={b.pos} />
          </group>
        ))}
        {POOL_RIM.map((b, i) => (
          <group key={`pool-rim-${i}`}>
            <mesh position={b.pos} castShadow receiveShadow>
              <boxGeometry args={b.size} />
              <meshStandardMaterial color={b.color} roughness={0.85} metalness={0.05} />
            </mesh>
            <CuboidCollider args={HALF(b.size)} position={b.pos} />
          </group>
        ))}
      </RigidBody>
      {/* Water surface plane (visual only — swim volume drives physics). */}
      <mesh position={[POOL_CENTER[0], POOL_SURFACE_Y - 0.02, POOL_CENTER[2]]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[POOL_HALF[0] * 2, POOL_HALF[2] * 2]} />
        <meshStandardMaterial
          color="#3f72a4"
          transparent
          opacity={0.62}
          roughness={0.2}
          metalness={0.1}
        />
      </mesh>
    </>
  );
}