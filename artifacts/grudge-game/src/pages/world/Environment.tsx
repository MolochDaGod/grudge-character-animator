import { useEffect, useRef } from "react";
import { BallCollider, CuboidCollider, RigidBody, type RapierRigidBody } from "@react-three/rapier";
import { registerProp, unregisterProp } from "./worldStore";

// Solid world structures (caves + entryways) with BLOCK-PERFECT physics: every
// visual box is paired with a fixed CuboidCollider whose half-extents exactly
// match the mesh's full size, so the player capsule collides with walls exactly
// where they appear. Entryways are simply GAPS left in the wall layout — the
// player walks through the opening because no collider spans it.

const STONE = "#332e47";
const STONE_LIT = "#3c365a";

interface Block {
  /** World-space center of the box. */
  pos: [number, number, number];
  /** Full box dimensions [width(x), height(y), depth(z)] (collider = half these). */
  size: [number, number, number];
  /** Yaw rotation about Y (radians). */
  rotY?: number;
  color?: string;
}

// One wall/pillar/lintel: a box mesh + a fixed collider sharing the exact same
// transform and extents (collider args are HALF the mesh's box size).
function Wall({ pos, size, rotY = 0, color = STONE }: Block) {
  const [w, h, d] = size;
  return (
    <RigidBody type="fixed" colliders={false} position={pos} rotation={[0, rotY, 0]}>
      <CuboidCollider args={[w / 2, h / 2, d / 2]} />
      <mesh castShadow receiveShadow>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial color={color} roughness={1} metalness={0} />
      </mesh>
    </RigidBody>
  );
}

// Rotate a local offset (dx,dz) about a center (cx,cz) by `yaw`.
function rot(cx: number, cz: number, dx: number, dz: number, yaw: number): [number, number] {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return [cx + dx * c - dz * s, cz + dx * s + dz * c];
}

// A square cave chamber: back + two side walls, and a FRONT wall split into two
// segments leaving a central doorway (the entryway). The door faces local +z,
// then the whole chamber is rotated by `yaw`.
function buildCave(cx: number, cz: number, yaw: number): Block[] {
  const R = 4; // interior half-extent
  const T = 0.7; // wall thickness
  const H = 3.8; // wall height
  const doorW = 2.6; // entryway width
  const fullW = 2 * R + T; // front/back span (covers the corners)
  const segW = (fullW - doorW) / 2; // each front segment beside the doorway
  const wallY = H / 2;
  const out: Block[] = [];
  const place = (dx: number, dz: number, size: [number, number, number]) => {
    const [x, z] = rot(cx, cz, dx, dz, yaw);
    out.push({ pos: [x, wallY, z], size, rotY: yaw });
  };
  place(0, -R, [fullW, H, T]); // back wall
  place(-R, 0, [T, H, 2 * R + T]); // left wall
  place(R, 0, [T, H, 2 * R + T]); // right wall
  const segOff = doorW / 2 + segW / 2;
  place(-segOff, R, [segW, H, T]); // front-left of doorway
  place(segOff, R, [segW, H, T]); // front-right of doorway
  return out;
}

// A freestanding gateway: two pillars + a lintel overhead. The player passes
// THROUGH the central gap (the lintel sits above capsule height).
function buildArch(cx: number, cz: number, yaw: number): Block[] {
  const gap = 2.8;
  const pillar = 0.9;
  const H = 3.4;
  const lintelH = 0.8;
  const out: Block[] = [];
  const place = (dx: number, dz: number, size: [number, number, number], y: number) => {
    const [x, z] = rot(cx, cz, dx, dz, yaw);
    out.push({ pos: [x, y, z], size, rotY: yaw, color: STONE_LIT });
  };
  const off = gap / 2 + pillar / 2;
  place(-off, 0, [pillar, H, pillar], H / 2); // left pillar
  place(off, 0, [pillar, H, pillar], H / 2); // right pillar
  place(0, 0, [gap + pillar * 2, lintelH, pillar], H + lintelH / 2); // lintel
  return out;
}

// World layout. Doorways face roughly toward the spawn (+z) so the player can
// see and walk into them.
const STRUCTURES: Block[] = [
  ...buildCave(0, -14, 0),
  ...buildCave(-15, -7, Math.PI * 0.18),
  ...buildCave(15, -9, -Math.PI * 0.16),
  ...buildArch(0, -5, 0),
  ...buildArch(9, 1, -Math.PI * 0.25),
  ...buildArch(-9, 1, Math.PI * 0.25),
];

// ── Dynamic sandbox props ────────────────────────────────────────────────────
// Crates + boulders are dynamic Rapier bodies the force-blast (push/pull) can
// shove around. Each registers its body with the worldStore prop registry on
// mount so the blast logic can iterate live bodies without React wiring.
const CRATE = "#6b4f2a";
const CRATE_LIT = "#7d5e33";
const BOULDER = "#4a4756";

function useRegisterProp() {
  const ref = useRef<RapierRigidBody>(null);
  useEffect(() => {
    const body = ref.current;
    if (!body) return;
    registerProp(body);
    return () => unregisterProp(body);
  }, []);
  return ref;
}

// A wooden crate: a dynamic cube the player can shove with push/pull.
function Crate({ pos, size = 1, color = CRATE }: { pos: [number, number, number]; size?: number; color?: string }) {
  const ref = useRegisterProp();
  const h = size / 2;
  return (
    <RigidBody ref={ref} type="dynamic" colliders={false} position={pos} mass={2} canSleep>
      <CuboidCollider args={[h, h, h]} />
      <mesh castShadow receiveShadow>
        <boxGeometry args={[size, size, size]} />
        <meshStandardMaterial color={color} roughness={1} metalness={0} />
      </mesh>
    </RigidBody>
  );
}

// A stone boulder: a heavier dynamic sphere (needs more force to move).
function Boulder({ pos, radius = 0.7 }: { pos: [number, number, number]; radius?: number }) {
  const ref = useRegisterProp();
  return (
    <RigidBody ref={ref} type="dynamic" colliders={false} position={pos} mass={5} canSleep>
      <BallCollider args={[radius]} />
      <mesh castShadow receiveShadow>
        <sphereGeometry args={[radius, 20, 16]} />
        <meshStandardMaterial color={BOULDER} roughness={1} metalness={0} />
      </mesh>
    </RigidBody>
  );
}

interface PropSpec {
  kind: "crate" | "boulder";
  pos: [number, number, number];
  size?: number;
  color?: string;
}

// Scattered in the open area in front of spawn so they're easy to test on.
const PROPS: PropSpec[] = [
  { kind: "crate", pos: [-3, 0.5, 2], color: CRATE_LIT },
  { kind: "crate", pos: [-2, 0.5, 3.2] },
  { kind: "crate", pos: [-2.4, 1.5, 2.6], color: CRATE_LIT },
  { kind: "crate", pos: [3, 0.5, 2.4] },
  { kind: "crate", pos: [4, 0.45, 3.4], size: 0.9, color: CRATE_LIT },
  { kind: "crate", pos: [2.4, 0.5, 4] },
  { kind: "boulder", pos: [0, 0.7, 4.5] },
  { kind: "boulder", pos: [-5, 0.7, 5] },
  { kind: "boulder", pos: [5.5, 0.7, 5.2], size: 0.85 },
];

export function Environment() {
  return (
    <>
      {STRUCTURES.map((b, i) => (
        <Wall key={i} {...b} />
      ))}
      {PROPS.map((p, i) =>
        p.kind === "crate" ? (
          <Crate key={`p${i}`} pos={p.pos} size={p.size} color={p.color} />
        ) : (
          <Boulder key={`p${i}`} pos={p.pos} radius={p.size} />
        ),
      )}
    </>
  );
}
