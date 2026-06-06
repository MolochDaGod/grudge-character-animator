import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { ANIM_BY_KEY } from "@workspace/game-content";
import { playerFacing, playerPos, throwFx, type ThrowKind } from "./worldStore";

// ── Returning-throw VFX (boomerang) ──────────────────────────────────────────
//
// When the shield-throw / main-hand-throw HUD abilities fire, they bump
// worldStore.throwFx.token (and play the matching baked anim via requestPreview).
// This component watches that token in the frame loop (no React state), and on a
// new request:
//   1. captures the character's world position + facing yaw,
//   2. lays out a ground/air RING centered in front of the character,
//   3. flies the thrown object (a shield disc or a blade) out from the hand,
//      around the ring along a smooth Catmull-Rom spline, and back to the hand.
// It is purely cosmetic for this prototype — no collision/damage. WebGL can't be
// verified in the headless sandbox (no GPU), so this is logic/typecheck-only here.

const FRONT_DIST = 3.2; // ring center distance ahead of the character
const RING_RADIUS = 1.5;
const RING_SEGMENTS = 14; // spline control points sampled around the ring
const WINDUP_FRAC = 0.28; // fraction of the clip the object stays in-hand first
const RELEASE_TAIL = 0.12; // fraction of the clip after the object is back in hand
const DEFAULT_DUR = 2.83;

const KIND_COLOR: Record<ThrowKind, number> = {
  shield: 0x9fb4d8,
  mainhand: 0xe2bd6a,
};

interface ThrowState {
  token: number;
  active: boolean;
  start: number;
  dur: number;
  kind: ThrowKind;
  curve: THREE.CatmullRomCurve3 | null;
  center: THREE.Vector3;
  yaw: number;
}

function durFor(kind: ThrowKind): number {
  const key = kind === "shield" ? "shield_throw" : "mainhand_throw";
  return ANIM_BY_KEY[key]?.duration ?? DEFAULT_DUR;
}

export function ThrowFx() {
  const ringRef = useRef<THREE.Mesh>(null);
  const shieldRef = useRef<THREE.Mesh>(null);
  const bladeRef = useRef<THREE.Mesh>(null);

  const ringMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: 0xbfd0ff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      }),
    [],
  );

  const scratch = useMemo(
    () => ({
      fwd: new THREE.Vector3(),
      right: new THREE.Vector3(),
      pt: new THREE.Vector3(),
      hand: new THREE.Vector3(),
    }),
    [],
  );

  const state = useRef<ThrowState>({
    token: 0,
    active: false,
    start: 0,
    dur: DEFAULT_DUR,
    kind: "shield",
    curve: null,
    center: new THREE.Vector3(),
    yaw: 0,
  });

  const hideAll = () => {
    if (ringRef.current) ringRef.current.visible = false;
    if (shieldRef.current) shieldRef.current.visible = false;
    if (bladeRef.current) bladeRef.current.visible = false;
  };

  const begin = (kind: ThrowKind, now: number) => {
    const s = state.current;
    const yaw = playerFacing.yaw;
    scratch.fwd.set(Math.sin(yaw), 0, Math.cos(yaw));
    scratch.right.set(Math.cos(yaw), 0, -Math.sin(yaw));

    // Hand origin slightly ahead of and above the body root; ring centered ahead.
    scratch.hand.copy(playerPos).addScaledVector(scratch.fwd, 0.4);
    scratch.hand.y = playerPos.y + 0.1;
    s.center.copy(playerPos).addScaledVector(scratch.fwd, FRONT_DIST);
    s.center.y = playerPos.y + 0.4;

    // Build the spline: hand -> around the ring (starting from the near side that
    // faces the player) -> back to hand. CatmullRom smooths the in/out hops.
    const pts: THREE.Vector3[] = [scratch.hand.clone()];
    for (let i = 0; i <= RING_SEGMENTS; i++) {
      const a = -Math.PI / 2 + (i / RING_SEGMENTS) * Math.PI * 2;
      const p = s.center
        .clone()
        .addScaledVector(scratch.right, Math.cos(a) * RING_RADIUS)
        .addScaledVector(scratch.fwd, Math.sin(a) * RING_RADIUS);
      pts.push(p);
    }
    pts.push(scratch.hand.clone());

    s.curve = new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0.5);
    s.kind = kind;
    s.yaw = yaw;
    s.dur = durFor(kind);
    s.start = now;
    s.active = true;

    if (ringRef.current) {
      ringRef.current.position.copy(s.center);
      ringRef.current.rotation.set(-Math.PI / 2, 0, 0);
    }
    const proj = kind === "shield" ? shieldRef.current : bladeRef.current;
    if (proj) {
      const mat = proj.material as THREE.MeshStandardMaterial;
      mat.color.setHex(KIND_COLOR[kind]);
      mat.emissive.setHex(KIND_COLOR[kind]);
    }
  };

  useFrame((frame, delta) => {
    const s = state.current;
    if (throwFx.token !== s.token) {
      s.token = throwFx.token;
      if (throwFx.kind) begin(throwFx.kind, frame.clock.elapsedTime);
    }
    if (!s.active || !s.curve) {
      hideAll();
      return;
    }

    const e = frame.clock.elapsedTime - s.start;
    if (e >= s.dur) {
      s.active = false;
      hideAll();
      return;
    }

    // Ring fades in during wind-up, holds, fades out near the end.
    const ringIn = Math.min(1, e / (s.dur * WINDUP_FRAC));
    const ringOut = Math.min(1, Math.max(0, (s.dur - e) / (s.dur * 0.25)));
    ringMat.opacity = 0.55 * Math.min(ringIn, ringOut);
    if (ringRef.current) ringRef.current.visible = ringMat.opacity > 0.001;

    // Object travel: held in hand during wind-up, then flies the spline and back.
    const proj = s.kind === "shield" ? shieldRef.current : bladeRef.current;
    const other = s.kind === "shield" ? bladeRef.current : shieldRef.current;
    if (other) other.visible = false;
    if (proj) {
      proj.visible = true;
      const startU = s.dur * WINDUP_FRAC;
      const endU = s.dur * (1 - RELEASE_TAIL);
      const u = THREE.MathUtils.clamp((e - startU) / Math.max(0.0001, endU - startU), 0, 1);
      if (e < startU) {
        proj.position.copy(scratch.hand);
      } else {
        s.curve.getPointAt(u, scratch.pt);
        proj.position.copy(scratch.pt);
      }
      // Spin for flair (shield about its face, blade about its long axis).
      if (s.kind === "shield") proj.rotation.y += delta * 18;
      else proj.rotation.x += delta * 22;
    }
  });

  return (
    <group>
      <mesh ref={ringRef} visible={false} material={ringMat}>
        <torusGeometry args={[RING_RADIUS, 0.05, 8, 48]} />
      </mesh>
      <mesh ref={shieldRef} visible={false} castShadow>
        <cylinderGeometry args={[0.42, 0.42, 0.08, 20]} />
        <meshStandardMaterial color={KIND_COLOR.shield} emissive={KIND_COLOR.shield} emissiveIntensity={0.4} metalness={0.6} roughness={0.4} />
      </mesh>
      <mesh ref={bladeRef} visible={false} castShadow>
        <boxGeometry args={[0.07, 0.72, 0.14]} />
        <meshStandardMaterial color={KIND_COLOR.mainhand} emissive={KIND_COLOR.mainhand} emissiveIntensity={0.4} metalness={0.7} roughness={0.3} />
      </mesh>
    </group>
  );
}
