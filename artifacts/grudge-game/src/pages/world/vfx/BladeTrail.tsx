import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { charAnchors, playerPos } from "../worldStore";

// A glowing ribbon that follows the caster's live weapon tip through a swing,
// leaving a tapered, camera-facing wake with a white-hot leading edge — an anime
// blade arc. Ported from the vfx-sandbox: decoupled from its zustand store +
// `muzzle` singleton; here it reads the live weapon-tip world position published
// by GameCharacter (charAnchors.tip), and self-removes via `onDone` once its
// lifetime elapses. meshBasicMaterial + vertexColors keeps it WebGPU-safe.

/** Centreline samples kept in the ribbon; denser = smoother arc but heavier. */
const SAMPLES = 36;
/** Half-width of the ribbon at the blade tip (tapers to a point at the tail). */
const HALF_WIDTH = 0.34;

const _p = new THREE.Vector3();
const _view = new THREE.Vector3();
const _tan = new THREE.Vector3();
const _perp = new THREE.Vector3();
const _white = new THREE.Color("#ffffff");

export interface BladeSpawn {
  id: number;
  /** Lifetime in seconds. */
  life: number;
  /** Base colour of the arc (the tip burns white-hot toward it). */
  color: string;
}

export function BladeTrail({ spawn, onDone }: { spawn: BladeSpawn; onDone: () => void }) {
  const camera = useThree((s) => s.camera);
  const mesh = useRef<THREE.Mesh>(null);
  const elapsed = useRef(0);
  const done = useRef(false);
  const filled = useRef(false);

  const color = useMemo(() => new THREE.Color(spawn.color).multiplyScalar(2.2), [spawn.color]);

  // Ribbon = SAMPLES * 2 verts (left/right rail). `centers` holds the swept
  // centreline; each frame we offset it sideways (perp to tangent & view) to
  // build the two rails.
  const { geometry, centers, positions, colors } = useMemo(() => {
    const centers = new Float32Array(SAMPLES * 3);
    const positions = new Float32Array(SAMPLES * 2 * 3);
    const colors = new Float32Array(SAMPLES * 2 * 3);
    const indices: number[] = [];
    for (let i = 0; i < SAMPLES - 1; i++) {
      const k = i * 2;
      indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    return { geometry, centers, positions, colors };
  }, []);

  useFrame((_, delta) => {
    if (done.current || !mesh.current) return;
    const dt = Math.min(delta, 0.04);
    elapsed.current += dt;

    // Read the live weapon tip (falls back to a chest-height point on the player
    // when no tip has been published yet).
    if (charAnchors.tipReady) _p.copy(charAnchors.tip);
    else _p.set(playerPos.x, playerPos.y + 1.2, playerPos.z);

    // Push the newest tip position onto the head of the centreline buffer.
    if (!filled.current) {
      for (let i = 0; i < SAMPLES; i++) {
        centers[i * 3] = _p.x;
        centers[i * 3 + 1] = _p.y;
        centers[i * 3 + 2] = _p.z;
      }
      filled.current = true;
    } else {
      for (let i = SAMPLES - 1; i > 0; i--) {
        centers[i * 3] = centers[(i - 1) * 3];
        centers[i * 3 + 1] = centers[(i - 1) * 3 + 1];
        centers[i * 3 + 2] = centers[(i - 1) * 3 + 2];
      }
      centers[0] = _p.x;
      centers[1] = _p.y;
      centers[2] = _p.z;
    }

    const fade = Math.max(0, 1 - elapsed.current / spawn.life);

    for (let i = 0; i < SAMPLES; i++) {
      const cx = centers[i * 3];
      const cy = centers[i * 3 + 1];
      const cz = centers[i * 3 + 2];

      // Tangent from neighbouring samples (forward difference at the ends).
      const a = Math.max(0, i - 1);
      const b = Math.min(SAMPLES - 1, i + 1);
      _tan.set(
        centers[a * 3] - centers[b * 3],
        centers[a * 3 + 1] - centers[b * 3 + 1],
        centers[a * 3 + 2] - centers[b * 3 + 2],
      );
      _view.set(camera.position.x - cx, camera.position.y - cy, camera.position.z - cz);
      _perp.crossVectors(_tan, _view);
      if (_perp.lengthSq() < 1e-8) _perp.set(0, 1, 0);
      else _perp.normalize();

      // Widest at the tip (i=0), tapering to a point at the tail.
      const t = 1 - i / SAMPLES;
      const hw = HALF_WIDTH * t * (0.4 + 0.6 * fade);
      const k = i * 6;
      positions[k] = cx + _perp.x * hw;
      positions[k + 1] = cy + _perp.y * hw;
      positions[k + 2] = cz + _perp.z * hw;
      positions[k + 3] = cx - _perp.x * hw;
      positions[k + 4] = cy - _perp.y * hw;
      positions[k + 5] = cz - _perp.z * hw;

      // White-hot leading edge fading to the spell colour down the tail.
      const heat = Math.pow(t, 1.6);
      const r = color.r + (_white.r * 1.4 - color.r) * heat;
      const g = color.g + (_white.g * 1.4 - color.g) * heat;
      const bl = color.b + (_white.b * 1.4 - color.b) * heat;
      const f = (0.35 + 0.65 * t) * fade * 1.5;
      colors[k] = r * f;
      colors[k + 1] = g * f;
      colors[k + 2] = bl * f;
      colors[k + 3] = r * f;
      colors[k + 4] = g * f;
      colors[k + 5] = bl * f;
    }

    geometry.attributes.position.needsUpdate = true;
    geometry.attributes.color.needsUpdate = true;

    if (elapsed.current >= spawn.life) {
      done.current = true;
      onDone();
    }
  });

  return (
    <mesh ref={mesh} geometry={geometry} frustumCulled={false}>
      <meshBasicMaterial
        vertexColors
        transparent
        side={THREE.DoubleSide}
        depthWrite={false}
        toneMapped={false}
        blending={THREE.AdditiveBlending}
      />
    </mesh>
  );
}
