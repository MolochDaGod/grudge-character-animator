import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import { tracers, flashes, impacts, sparks, smokes, projectiles } from "./shooting";

const _smokeColor = new THREE.Color();
const _projLook = new THREE.Vector3();

// Pooled renderer for hitscan VFX: bullet tracers, muzzle flashes, and ground
// impact marks. Geometry/materials are created once per pool slot and reused;
// nothing is allocated or disposed at fire time, so sustained fire stays
// lag-free. State + lifetimes live in `shooting.ts` (advanced once per frame by
// the rig's `updateShooting`); this component only reads + draws the pools.
const _mid = new THREE.Vector3();

export function Shooting() {
  const tracerRefs = useRef<(THREE.Mesh | null)[]>([]);
  const flashRefs = useRef<(THREE.Mesh | null)[]>([]);
  const impactRefs = useRef<(THREE.Mesh | null)[]>([]);
  const sparkRefs = useRef<(THREE.Mesh | null)[]>([]);
  const smokeRefs = useRef<(THREE.Mesh | null)[]>([]);
  const projRefs = useRef<(THREE.Mesh | null)[]>([]);

  useFrame(() => {
    // Tracers: a thin glowing segment from muzzle to impact, fading over life.
    for (let i = 0; i < tracers.length; i++) {
      const tr = tracers[i];
      const m = tracerRefs.current[i];
      if (!m) continue;
      m.visible = tr.active;
      if (!tr.active) continue;
      const len = _mid.copy(tr.to).sub(tr.from).length();
      _mid.copy(tr.from).add(tr.to).multiplyScalar(0.5);
      m.position.copy(_mid);
      m.lookAt(tr.to);
      m.scale.set(1, 1, Math.max(0.001, len));
      (m.material as THREE.MeshBasicMaterial).opacity =
        Math.max(0, 1 - tr.t / tr.life) * 0.9;
    }

    // Muzzle flashes: a quick bright puff at the barrel.
    for (let i = 0; i < flashes.length; i++) {
      const fl = flashes[i];
      const m = flashRefs.current[i];
      if (!m) continue;
      m.visible = fl.active;
      if (!fl.active) continue;
      const p = fl.t / fl.life;
      m.position.copy(fl.pos);
      m.scale.setScalar(0.18 + p * 0.18);
      (m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - p);
    }

    // Impacts: a flat ring + scorch on the ground that fades out.
    for (let i = 0; i < impacts.length; i++) {
      const im = impacts[i];
      const m = impactRefs.current[i];
      if (!m) continue;
      m.visible = im.active;
      if (!im.active) continue;
      const p = im.t / im.life;
      m.position.set(im.pos.x, 0.02, im.pos.z);
      m.scale.setScalar(0.12 + p * 0.12);
      (m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - p) * 0.85;
    }

    // Sparks: a bright burst at the exact 3D strike point on a target — expands
    // quickly then snaps out (a hot, satisfying pop on impact).
    for (let i = 0; i < sparks.length; i++) {
      const sp = sparks[i];
      const m = sparkRefs.current[i];
      if (!m) continue;
      m.visible = sp.active;
      if (!sp.active) continue;
      const p = sp.t / sp.life;
      m.position.copy(sp.pos);
      m.scale.setScalar(0.1 + p * 0.5);
      (m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - p);
    }

    // Black-powder smoke: soft puffs that balloon out + fade. Fade in fast, then
    // ease out over the long tail so the cloud lingers and dissipates.
    for (let i = 0; i < smokes.length; i++) {
      const sm = smokes[i];
      const m = smokeRefs.current[i];
      if (!m) continue;
      m.visible = sm.active;
      if (!sm.active) continue;
      const p = sm.t / sm.life;
      m.position.copy(sm.pos);
      m.scale.setScalar(sm.size * (1 + p * 4.5));
      const mat = m.material as THREE.MeshBasicMaterial;
      const a = p < 0.12 ? p / 0.12 : 1 - (p - 0.12) / 0.88;
      mat.opacity = Math.max(0, a) * 0.55;
      mat.color.copy(_smokeColor.setScalar(sm.shade));
    }

    // Projectiles (rpg rocket / bow arrow): an elongated body flying along its
    // velocity, rolling about its travel axis. Pointed forward via lookAt(pos+vel).
    for (let i = 0; i < projectiles.length; i++) {
      const pr = projectiles[i];
      const m = projRefs.current[i];
      if (!m) continue;
      m.visible = pr.active;
      if (!pr.active) continue;
      m.position.copy(pr.pos);
      _projLook.copy(pr.pos).add(pr.vel);
      m.lookAt(_projLook);
      m.rotation.z = pr.spin;
      // rpg blasts are chunkier than the slim arrow.
      m.scale.setScalar(pr.blast ? 1 : 0.6);
    }
  });

  return (
    <group>
      {tracers.map((_, i) => (
        <mesh
          key={`t${i}`}
          ref={(el) => {
            tracerRefs.current[i] = el;
          }}
          visible={false}
        >
          {/* Unit-length along local +Z; scaled to the shot distance per frame. */}
          <boxGeometry args={[0.025, 0.025, 1]} />
          <meshBasicMaterial
            color="#fff1b8"
            transparent
            opacity={0}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      ))}
      {flashes.map((_, i) => (
        <mesh
          key={`f${i}`}
          ref={(el) => {
            flashRefs.current[i] = el;
          }}
          visible={false}
        >
          <sphereGeometry args={[1, 8, 8]} />
          <meshBasicMaterial
            color="#ffd066"
            transparent
            opacity={0}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      ))}
      {impacts.map((_, i) => (
        <mesh
          key={`i${i}`}
          ref={(el) => {
            impactRefs.current[i] = el;
          }}
          rotation-x={-Math.PI / 2}
          visible={false}
        >
          <ringGeometry args={[0.5, 1, 18]} />
          <meshBasicMaterial
            color="#ffae57"
            transparent
            opacity={0}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
      ))}
      {sparks.map((_, i) => (
        <mesh
          key={`s${i}`}
          ref={(el) => {
            sparkRefs.current[i] = el;
          }}
          visible={false}
        >
          <icosahedronGeometry args={[1, 0]} />
          <meshBasicMaterial
            color="#fff3c4"
            transparent
            opacity={0}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      ))}
      {smokes.map((_, i) => (
        <mesh
          key={`sm${i}`}
          ref={(el) => {
            smokeRefs.current[i] = el;
          }}
          visible={false}
        >
          {/* Soft low-poly puff; scaled + faded per frame for an expanding cloud. */}
          <sphereGeometry args={[1, 8, 8]} />
          <meshBasicMaterial
            color="#e8e6e0"
            transparent
            opacity={0}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      ))}
      {projectiles.map((_, i) => (
        <mesh
          key={`p${i}`}
          ref={(el) => {
            projRefs.current[i] = el;
          }}
          visible={false}
        >
          {/* Slim body along local +Z (oriented to velocity each frame). */}
          <coneGeometry args={[0.08, 0.6, 8]} />
          <meshStandardMaterial
            color="#3a3a3a"
            emissive="#ff7a1a"
            emissiveIntensity={0.5}
            metalness={0.4}
            roughness={0.5}
          />
        </mesh>
      ))}
    </group>
  );
}
