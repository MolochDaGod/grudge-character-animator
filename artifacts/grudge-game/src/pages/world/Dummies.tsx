import { useEffect, useRef } from "react";
import { CapsuleCollider, CuboidCollider, RigidBody, useRapier, type RapierRigidBody } from "@react-three/rapier";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { attackDuration, SHADOW_LUNGE } from "@workspace/game-content";
import { createDummyMotionTrack, probeDummyImpacts, type DummyMotionTrack } from "./combatImpact";
import {
  clashBlinkPulse,
  dummyAttackLungeT,
  dummyStunTilt,
  fireEnvironmentalImpact,
  getDummyCombat,
  isDummyClashBlink,
  isDummyStunned,
  registerDummyBody,
  startDummyAttack,
  stunDummy,
  tickDummyCombat,
  tryResolveBlockOnDummy,
  tryResolveParryOnDummy,
  unregisterDummyBody,
} from "./parryStore";
import {
  dummyReset,
  playerPos,
  registerDummy,
  registerSoftLockTarget,
  unregisterDummy,
  unregisterSoftLockTarget,
} from "./worldStore";

const DUMMY_COLOR = "#c9a45a";
const DUMMY_HEAD = "#e0c178";
const STUN_COLOR = "#8a7a5a";
const STUN_HEAD = "#a89870";
const CLASH_FLASH = "#fff8e0";
const RAD = 0.35;
const HALF = 0.55;
const SPAWN_Y = RAD + HALF + 0.05;
const ATTACK_RANGE = 4.2;
const ATTACK_COOLDOWN_S = 2.8;
const LUNGE_DIST = 0.85;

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

/** Arena boundary walls so knockback can slam dummies into solid geometry. */
const ARENA_WALLS: { pos: [number, number, number]; half: [number, number, number]; color: string }[] = [
  { pos: [0, 1.5, -10.5], half: [7, 1.5, 0.35], color: "#3a3350" },
  { pos: [-7.2, 1.5, -6], half: [0.35, 1.5, 5.5], color: "#473d63" },
  { pos: [7.2, 1.5, -6], half: [0.35, 1.5, 5.5], color: "#473d63" },
  { pos: [0, 2.8, -6], half: [5.5, 0.25, 0.25], color: "#574a73" },
];

function Dummy({ id, x, z }: { id: number; x: number; z: number }) {
  const { rapier, world } = useRapier();
  const ref = useRef<RapierRigidBody>(null);
  const visualRef = useRef<THREE.Group>(null);
  const windupRef = useRef<THREE.Mesh>(null);
  const stunRingRef = useRef<THREE.Mesh>(null);
  const tokenRef = useRef(dummyReset.token);
  const nextAttackRef = useRef(1.2 + id * 0.35);
  const motionRef = useRef<DummyMotionTrack>(createDummyMotionTrack());

  useEffect(() => {
    const body = ref.current;
    if (!body) return;
    registerDummy(body);
    registerDummyBody(id, body);
    registerSoftLockTarget(id, () => {
      const t = ref.current?.translation();
      return t ? { x: t.x, y: t.y, z: t.z } : { x, y: SPAWN_Y, z };
    });
    return () => {
      unregisterDummy(body);
      unregisterDummyBody(id);
      unregisterSoftLockTarget(id);
    };
  }, [id, x, z]);

  useFrame((_, delta) => {
    if (dummyReset.token !== tokenRef.current) {
      tokenRef.current = dummyReset.token;
      const body = ref.current;
      if (body) {
        body.setTranslation({ x, y: SPAWN_Y, z }, true);
        body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
        body.setLinvel({ x: 0, y: 0, z: 0 }, true);
        body.setAngvel({ x: 0, y: 0, z: 0 }, true);
        body.wakeUp();
      }
      stunDummy(id, 0);
      motionRef.current = createDummyMotionTrack();
      nextAttackRef.current = 1.5 + id * 0.2;
    }

    const now = performance.now();
    const body = ref.current;
    const visual = visualRef.current;
    if (!body || !visual) return;

    tickDummyCombat(id, delta, now);

    const t = body.translation();
    const lv = body.linvel();
    const contact = { x: (t.x + playerPos.x) * 0.5, y: t.y + 1.0, z: (t.z + playerPos.z) * 0.5 };
    tryResolveParryOnDummy(id, contact, now);
    tryResolveBlockOnDummy(id, contact, now);

    const hSpeed = Math.hypot(lv.x, lv.z) || 0.0001;
    const ray = new rapier.Ray({ x: t.x, y: t.y + 0.2, z: t.z }, { x: lv.x / hSpeed, y: 0, z: lv.z / hSpeed });
    const wallHit = world.castRay(ray, 1.1, true, undefined, undefined, undefined, body);
    const impact = probeDummyImpacts(
      { x: t.x, y: t.y, z: t.z, vx: lv.x, vy: lv.y, vz: lv.z },
      motionRef.current,
      SPAWN_Y,
      now,
      wallHit !== null,
    );
    if (impact) {
      const wallNx = impact.kind === "wall" ? -lv.x / hSpeed : undefined;
      const wallNz = impact.kind === "wall" ? -lv.z / (Math.hypot(lv.x, lv.z) || 1) : undefined;
      fireEnvironmentalImpact(id, impact.kind, impact, impact.power, wallNx, wallNz, now);
    }

    const stunned = isDummyStunned(id, now);
    const combat = getDummyCombat(id);

    if (!stunned && !combat.attacking) {
      nextAttackRef.current -= delta;
      const dx = playerPos.x - x;
      const dz = playerPos.z - z;
      const dist = Math.hypot(dx, dz);
      if (nextAttackRef.current <= 0 && dist < ATTACK_RANGE && dist > 0.6) {
        startDummyAttack(id, now);
        nextAttackRef.current = ATTACK_COOLDOWN_S + attackDuration() * 0.5;
      }
    }

    const lungeT = dummyAttackLungeT(id);
    const tilt = dummyStunTilt(id, now);
    visual.rotation.x = tilt;

    const blink = isDummyClashBlink(id, now);
    const pulse = clashBlinkPulse(id, now);
    const squash = 1 - pulse;
    const stretch = 1 + pulse * 0.6;
    visual.scale.set(stretch, squash, stretch);

    if (lungeT > 0 && !stunned) {
      const dx = playerPos.x - t.x;
      const dz = playerPos.z - t.z;
      const len = Math.hypot(dx, dz) || 1;
      visual.position.set((dx / len) * LUNGE_DIST * lungeT, 0, (dz / len) * LUNGE_DIST * lungeT);
    } else {
      visual.position.set(0, 0, 0);
    }

    const showWindup =
      combat.attacking &&
      combat.attackElapsed >= 0 &&
      combat.attackElapsed < SHADOW_LUNGE.windup;
    if (windupRef.current) windupRef.current.visible = showWindup;
    if (stunRingRef.current) {
      stunRingRef.current.visible = stunned;
      if (stunned) stunRingRef.current.rotation.z += delta * 2.4;
    }

    visual.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const mat = node.material;
      if (!(mat instanceof THREE.MeshStandardMaterial)) return;
      const isHead = node.position.y > 0.5;
      if (blink) {
        const flicker = Math.sin(now * 0.045) > 0 ? 1 : 0.35;
        mat.color.setStyle(CLASH_FLASH);
        mat.emissive.setHex(0xffaa44);
        mat.emissiveIntensity = 0.65 * flicker;
      } else {
        mat.color.setStyle(stunned ? (isHead ? STUN_HEAD : STUN_COLOR) : isHead ? DUMMY_HEAD : DUMMY_COLOR);
        mat.emissive.setHex(stunned ? 0x332200 : 0x000000);
        mat.emissiveIntensity = stunned ? 0.35 : 0;
      }
    });
  });

  return (
    <RigidBody
      ref={ref}
      type="dynamic"
      colliders={false}
      position={[x, SPAWN_Y, z]}
      mass={1.2}
      linearDamping={0.35}
      angularDamping={0.5}
      canSleep
      userData={{ targetId: id, selectable: "hostile" }}
    >
      <CapsuleCollider args={[HALF, RAD]} />
      <group ref={visualRef} userData={{ targetId: id, selectable: "hostile" }}>
        <mesh castShadow userData={{ targetId: id, selectable: "hostile" }}>
          <capsuleGeometry args={[RAD, HALF * 2, 8, 16]} />
          <meshStandardMaterial color={DUMMY_COLOR} roughness={0.8} metalness={0} />
        </mesh>
        <mesh castShadow position={[0, HALF + RAD * 0.8, 0]} userData={{ targetId: id, selectable: "hostile" }}>
          <sphereGeometry args={[RAD * 0.7, 16, 12]} />
          <meshStandardMaterial color={DUMMY_HEAD} roughness={0.8} metalness={0} />
        </mesh>
        <mesh ref={windupRef} visible={false} position={[0, HALF + RAD * 1.6, 0]}>
          <sphereGeometry args={[0.12, 8, 8]} />
          <meshBasicMaterial color="#ff6b35" transparent opacity={0.85} />
        </mesh>
        <mesh ref={stunRingRef} visible={false} position={[0, HALF + RAD * 2.1, 0]}>
          <torusGeometry args={[0.18, 0.04, 8, 16]} />
          <meshBasicMaterial color="#ffe14a" transparent opacity={0.9} />
        </mesh>
      </group>
    </RigidBody>
  );
}

function DummyArenaWalls() {
  return (
    <RigidBody type="fixed" colliders={false}>
      {ARENA_WALLS.map((w, i) => (
        <group key={i}>
          <mesh position={w.pos} castShadow receiveShadow>
            <boxGeometry args={[w.half[0] * 2, w.half[1] * 2, w.half[2] * 2]} />
            <meshStandardMaterial color={w.color} roughness={0.95} metalness={0} />
          </mesh>
          <CuboidCollider args={w.half} position={w.pos} />
        </group>
      ))}
    </RigidBody>
  );
}

export function Dummies() {
  return (
    <>
      <DummyArenaWalls />
      {SPAWNS.map(([x, z], i) => (
        <Dummy key={i} id={i} x={x} z={z} />
      ))}
    </>
  );
}