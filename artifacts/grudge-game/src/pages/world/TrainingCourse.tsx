import { CuboidCollider, RigidBody } from "@react-three/rapier";

// ── Parkour training course ──────────────────────────────────────────────────
//
// A set of fixed, block-perfect structures off to one side of the spawn that
// give the parkour pass (GameCharacter wall detection) something to act on:
//   • a tall flat CLIMB wall (hold Z facing it to scale up),
//   • a narrow CORRIDOR of two parallel walls (run forward between them to wall-
//     run; jump near a wall to wall-jump off it),
//   • a few stepped LEDGES to reach the top of.
//
// Walls are ordinary fixed colliders, so GameCharacter's horizontal wall probe
// (castRayAndGetNormal) picks them up with no extra registry. Geometry/colliders
// are authored 1:1 (each block = one visible mesh + one cuboid collider) so what
// you see is exactly what you collide with. Placed near x≈-22 to stay clear of
// the spawn and the VFX dummies.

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
  // Tall climb wall (face it and hold Z to climb).
  { pos: [OX, 3, OZ - 4], size: [6, 6, 0.6], color: WALL_HI },

  // Wall-run corridor: two parallel walls with a runnable gap between them.
  { pos: [OX - 3.2, 2, OZ + 4], size: [0.6, 4, 10], color: WALL },
  { pos: [OX + 3.2, 2, OZ + 4], size: [0.6, 4, 10], color: WALL },

  // Stepped ledges climbing up beside the corridor (landing targets).
  { pos: [OX + 6.5, 0.5, OZ + 1], size: [3, 1, 3], color: LEDGE },
  { pos: [OX + 8.5, 1.25, OZ + 4], size: [3, 2.5, 3], color: LEDGE },
  { pos: [OX + 10.5, 2.25, OZ + 7], size: [3, 4.5, 3], color: LEDGE },
];

export function TrainingCourse() {
  return (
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
    </RigidBody>
  );
}
