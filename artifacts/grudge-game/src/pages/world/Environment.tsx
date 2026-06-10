import { useEffect, useRef } from "react";
import { BallCollider, CuboidCollider, RigidBody, type RapierRigidBody } from "@react-three/rapier";
import { registerProp, unregisterProp } from "./worldStore";
import { BuildingKit } from "./BuildingKit";

// Solid world structures are now the modular building kit (see BuildingKit.tsx) —
// real GLB modules with trimesh colliders, replacing the old primitive boxes.
// This file still owns the dynamic sandbox props (crates + boulders) the
// force-blast pushes around.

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
      <BuildingKit />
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
