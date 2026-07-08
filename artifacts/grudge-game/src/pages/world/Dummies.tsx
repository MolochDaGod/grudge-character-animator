import { useEffect, useRef } from "react";
import { CapsuleCollider, RigidBody, type RapierRigidBody } from "@react-three/rapier";
import { useFrame } from "@react-three/fiber";
import {
  dummyReset,
  registerDummy,
  registerSoftLockTarget,
  unregisterDummy,
  unregisterSoftLockTarget,
} from "./worldStore";

// ── Resettable NPC training dummies ───────────────────────────────────────────
//
// Stand-in targets for the VFX editor's AoE knockback. Each dummy is a DYNAMIC
// capsule Rapier body registered with the dummy registry so SkillVfxOverlay can
// shove it on impact. They tumble when hit; a one-shot reset token (Respawn
// button in the editor) snaps every dummy back to its spawn pose so the next
// test starts clean. Dummies are humanoid-ish (capsule torso + a small head) and
// brightly tinted so the knockback is easy to read.

const DUMMY_COLOR = "#c9a45a";
const DUMMY_HEAD = "#e0c178";
const RAD = 0.35;
const HALF = 0.55; // capsule half-height (cylinder section)
const SPAWN_Y = RAD + HALF + 0.05;

// Spawn grid: two arc rows in front of the player's open testing area.
const SPAWNS: [number, number][] = [
  [-4, -4],
  [-2, -5],
  [0, -5.5],
  [2, -5],
  [4, -4],
  [-3, -7],
  [0, -8],
  [3, -7],
];

function Dummy({ id, x, z }: { id: number; x: number; z: number }) {
  const ref = useRef<RapierRigidBody>(null);
  const tokenRef = useRef(dummyReset.token);

  useEffect(() => {
    const body = ref.current;
    if (!body) return;
    registerDummy(body);
    registerSoftLockTarget(id, () => {
      const t = body.translation();
      return { x: t.x, y: t.y, z: t.z };
    });
    return () => {
      unregisterDummy(body);
      unregisterSoftLockTarget(id);
    };
  }, [id]);

  // Consume the global reset token: teleport home, upright, motionless.
  useFrame(() => {
    if (dummyReset.token === tokenRef.current) return;
    tokenRef.current = dummyReset.token;
    const body = ref.current;
    if (!body) return;
    body.setTranslation({ x, y: SPAWN_Y, z }, true);
    body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
    body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    body.wakeUp();
  });

  return (
    <RigidBody
      ref={ref}
      type="dynamic"
      colliders={false}
      position={[x, SPAWN_Y, z]}
      mass={1.2}
      linearDamping={0.4}
      angularDamping={0.5}
      canSleep
    >
      <CapsuleCollider args={[HALF, RAD]} />
      <mesh castShadow>
        <capsuleGeometry args={[RAD, HALF * 2, 8, 16]} />
        <meshStandardMaterial color={DUMMY_COLOR} roughness={0.8} metalness={0} />
      </mesh>
      <mesh castShadow position={[0, HALF + RAD * 0.8, 0]}>
        <sphereGeometry args={[RAD * 0.7, 16, 12]} />
        <meshStandardMaterial color={DUMMY_HEAD} roughness={0.8} metalness={0} />
      </mesh>
    </RigidBody>
  );
}

export function Dummies() {
  return (
    <>
      {SPAWNS.map(([x, z], i) => (
        <Dummy key={i} id={i} x={x} z={z} />
      ))}
    </>
  );
}
