import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { tracers, flashes, impacts, sparks, smokes, projectiles } from "./shooting";

const _smokeColor = new THREE.Color();
const _projLook = new THREE.Vector3();
const _mid = new THREE.Vector3();
const _zAxis = new THREE.Vector3(0, 0, 1);

// Golden-angle per-slot roll so reused billboards don't all face the same way
// (cheap variety without touching the pool data model).
const GOLDEN = 2.39996323;

// Load the VFX sprite sheet (committed under public/vfx, served same-origin off
// the artifact base — no R2 dependency). `TextureLoader.load` returns the
// Texture synchronously and fills it in when the PNG arrives, so this never
// suspends the canvas; meshes simply pop in once their map is ready.
function useVfxTextures() {
  const tex = useMemo(() => {
    const base = import.meta.env.BASE_URL; // e.g. "/arpg-game/"
    const loader = new THREE.TextureLoader();
    const mk = (file: string) => {
      const t = loader.load(`${base}vfx/${file}`);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    };
    return {
      flash: mk("muzzle_flash.png"),
      spark: mk("spark.png"),
      smoke: mk("smoke_puff.png"),
      scorch: mk("scorch.png"),
    };
  }, []);
  useEffect(
    () => () => {
      for (const t of Object.values(tex)) t.dispose();
    },
    [tex],
  );
  return tex;
}

// Pooled renderer for hitscan VFX: bullet tracers, muzzle flashes, hit sparks,
// black-powder smoke, ground scorch, and projectiles. Each pool slot owns its
// mesh + material once and is reused — nothing is allocated/disposed at fire
// time, so sustained fire stays lag-free. Lifetimes live in `shooting.ts`
// (advanced once per frame by the rig's `updateShooting`); this component only
// reads the pools and draws them with real textured sprites.
//
// Bright effects (flash / spark / tracer) draw with AdditiveBlending +
// toneMapped=false and an HDR (>1) color multiplier so the <Bloom> pass in
// LabScene makes them glow. Smoke + scorch are alpha-blended (NormalBlending)
// and stay below the bloom threshold.
export function Shooting() {
  const tex = useVfxTextures();

  const tracerRefs = useRef<(THREE.Mesh | null)[]>([]);
  const flashRefs = useRef<(THREE.Mesh | null)[]>([]);
  const impactRefs = useRef<(THREE.Mesh | null)[]>([]);
  const sparkRefs = useRef<(THREE.Mesh | null)[]>([]);
  const smokeRefs = useRef<(THREE.Mesh | null)[]>([]);
  const projRefs = useRef<(THREE.Mesh | null)[]>([]);

  // Tint the bright pools with HDR (>1) colors once, so the additive sprites
  // push past the bloom threshold and glow warm. (Set imperatively — R3F's
  // `color` prop type only accepts a single ColorRepresentation, not RGB > 1.)
  useEffect(() => {
    const tint = (
      arr: (THREE.Mesh | null)[],
      r: number,
      g: number,
      b: number,
    ) => {
      for (const m of arr) {
        if (m) (m.material as THREE.MeshBasicMaterial).color.setRGB(r, g, b);
      }
    };
    tint(tracerRefs.current, 3.0, 2.2, 1.0);
    tint(flashRefs.current, 2.2, 1.7, 1.1);
    tint(sparkRefs.current, 2.6, 1.5, 0.7);
  }, []);

  useFrame((state) => {
    const cam = state.camera;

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
        Math.max(0, 1 - tr.t / tr.life);
    }

    // Muzzle flashes: a quick bright textured burst at the barrel, billboarded
    // to face the camera with a per-slot roll. Punches large then snaps out.
    for (let i = 0; i < flashes.length; i++) {
      const fl = flashes[i];
      const m = flashRefs.current[i];
      if (!m) continue;
      m.visible = fl.active;
      if (!fl.active) continue;
      const p = fl.t / fl.life;
      m.position.copy(fl.pos);
      m.quaternion.copy(cam.quaternion);
      m.rotateOnAxis(_zAxis, i * GOLDEN);
      m.scale.setScalar(0.55 + p * 0.5);
      (m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - p);
    }

    // Impacts: a textured scorch decal laid flat on the ground that fades out.
    for (let i = 0; i < impacts.length; i++) {
      const im = impacts[i];
      const m = impactRefs.current[i];
      if (!m) continue;
      m.visible = im.active;
      if (!im.active) continue;
      const p = im.t / im.life;
      m.position.set(im.pos.x, 0.02, im.pos.z);
      m.scale.setScalar(0.32 + p * 0.18);
      (m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - p) * 0.95;
    }

    // Sparks: a bright textured burst at the exact 3D strike point — expands
    // quickly then snaps out (a hot, satisfying pop on impact). Billboarded.
    for (let i = 0; i < sparks.length; i++) {
      const sp = sparks[i];
      const m = sparkRefs.current[i];
      if (!m) continue;
      m.visible = sp.active;
      if (!sp.active) continue;
      const p = sp.t / sp.life;
      m.position.copy(sp.pos);
      m.quaternion.copy(cam.quaternion);
      m.rotateOnAxis(_zAxis, i * GOLDEN);
      m.scale.setScalar(0.18 + p * 0.55);
      (m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - p);
    }

    // Black-powder smoke: soft textured puffs that balloon out, drift, + fade.
    // Fade in fast, then ease out over the long tail so the cloud lingers.
    for (let i = 0; i < smokes.length; i++) {
      const sm = smokes[i];
      const m = smokeRefs.current[i];
      if (!m) continue;
      m.visible = sm.active;
      if (!sm.active) continue;
      const p = sm.t / sm.life;
      m.position.copy(sm.pos);
      m.quaternion.copy(cam.quaternion);
      m.rotateOnAxis(_zAxis, i * GOLDEN);
      m.scale.setScalar(sm.size * (1 + p * 4.5));
      const mat = m.material as THREE.MeshBasicMaterial;
      const a = p < 0.12 ? p / 0.12 : 1 - (p - 0.12) / 0.88;
      mat.opacity = Math.max(0, a) * 0.7;
      // Darker grey than the raw texture so it reads as gunsmoke, with a touch
      // of per-puff jitter from `shade`.
      mat.color.copy(_smokeColor.setScalar(0.45 * sm.shade));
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
          {/* Unit-length along local +Z; scaled to the shot distance per frame.
              Additive + HDR color so it reads as a hot, glowing round. */}
          <boxGeometry args={[0.03, 0.03, 1]} />
          <meshBasicMaterial
            color={[3.0, 2.2, 1.0]}
            transparent
            opacity={0}
            blending={THREE.AdditiveBlending}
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
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial
            map={tex.flash}
            color={[2.4, 1.9, 1.2]}
            transparent
            opacity={0}
            blending={THREE.AdditiveBlending}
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
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial
            map={tex.scorch}
            transparent
            opacity={0}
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
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial
            map={tex.spark}
            color={[2.6, 1.6, 0.7]}
            transparent
            opacity={0}
            blending={THREE.AdditiveBlending}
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
          {/* Soft textured puff; billboarded, scaled + faded for a drifting cloud. */}
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial
            map={tex.smoke}
            transparent
            opacity={0}
            depthWrite={false}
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
          {/* Slim body along local +Z (oriented to velocity each frame). The hot
              emissive tip is picked up by the bloom pass. */}
          <coneGeometry args={[0.08, 0.6, 8]} />
          <meshStandardMaterial
            color="#3a3a3a"
            emissive={[3.0, 1.2, 0.3]}
            emissiveIntensity={1.4}
            metalness={0.4}
            roughness={0.5}
            toneMapped={false}
          />
        </mesh>
      ))}
    </group>
  );
}
