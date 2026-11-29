import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useSkillEffects } from "../../hooks/useSkillEffects";
import { useEditorStore } from "../../hooks/useEditorStore";
import { useCharacterStore } from "../../hooks/useCharacterStore";
import { aoeImpulse } from "@workspace/game-content";
import { vfxConfigForSkillId } from "../../lib/skillVfxOverrides";

const POOL = 3;
const BURST_COUNT = 48;
const MAX_BURST = 96;
const BURST_LIFE = 0.9;

type Burst = {
  t: number;
  count: number;
  color: THREE.Color;
  positions: Float32Array;
  velocities: Float32Array;
  anchor: THREE.Vector3;
} | null;

/**
 * In-scene skill particles + AoE blast ring. Subscribes to useSkillEffects.active
 * and editorStore impact explosions — replaces the DOM-only placeholder for bursts.
 */
export function SkillVfxBurst({ modelObj }: { modelObj: THREE.Object3D | null }) {
  const active = useSkillEffects((s) => s.active);
  const explosionToken = useEditorStore((s) => s.impactLab.explosionToken);
  const currentAnim = useCharacterStore((s) => s.currentAnim);
  const raceColor = useCharacterStore((s) => s.selectedRace.color);
  const pointsRef = useRef<THREE.Points>(null);
  const burstsRef = useRef<Burst[]>(Array.from({ length: POOL }, () => null));
  const ringRef = useRef<THREE.Mesh>(null);
  const ringLifeRef = useRef(0);
  const prevExplosionRef = useRef(explosionToken);
  const prevSkillRef = useRef<string | null>(null);
  const prevAnimRef = useRef<string | null>(null);

  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(MAX_BURST * POOL * 3), 3));
    g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(MAX_BURST * POOL * 3), 3));
    return g;
  }, []);

  const material = useMemo(
    () =>
      new THREE.PointsMaterial({
        size: 0.06,
        vertexColors: true,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [],
  );

  useEffect(() => () => {
    geometry.dispose();
    material.dispose();
  }, [geometry, material]);

  function spawnBurst(color: string, anchor: THREE.Vector3, count = BURST_COUNT) {
    const slots = burstsRef.current;
    let idx = slots.findIndex((s) => s === null);
    if (idx === -1) idx = 0;
    const n = Math.min(MAX_BURST, Math.max(8, count));
    const positions = new Float32Array(n * 3);
    const velocities = new Float32Array(n * 3);
    const c = new THREE.Color(color);
    for (let i = 0; i < n; i++) {
      positions[i * 3] = anchor.x + (Math.random() - 0.5) * 0.2;
      positions[i * 3 + 1] = anchor.y + Math.random() * 0.4;
      positions[i * 3 + 2] = anchor.z + (Math.random() - 0.5) * 0.2;
      const sp = 1.2 + Math.random() * 2;
      const th = Math.random() * Math.PI * 2;
      const ph = Math.random() * Math.PI;
      velocities[i * 3] = Math.sin(ph) * Math.cos(th) * sp;
      velocities[i * 3 + 1] = Math.abs(Math.cos(ph)) * sp * 0.8 + 0.5;
      velocities[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * sp;
    }
    slots[idx] = { t: 0, count: n, color: c, positions, velocities, anchor: anchor.clone() };
  }

  function chestAnchor(): THREE.Vector3 {
    const out = new THREE.Vector3(0, 1.1, 0);
    if (!modelObj) return out;
    const names = ["Bip001_Spine2", "Bip001_Spine1", "Bip001_Spine"];
    for (const n of names) {
      const bone = modelObj.getObjectByName(n);
      if (bone) {
        bone.getWorldPosition(out);
        return out;
      }
    }
    modelObj.getWorldPosition(out);
    return out;
  }

  useEffect(() => {
    if (!active || active.id === prevSkillRef.current) return;
    prevSkillRef.current = active.id;
    const vfx = vfxConfigForSkillId(active.skillId);
    const burstColor =
      vfx && vfx.impact.enabled
        ? vfx.impact.color
        : vfx && vfx.cast.enabled
          ? vfx.cast.color
          : active.color;
    const count = vfx ? Math.round(24 + vfx.impact.size * 120) : BURST_COUNT;
    const delayMs = vfx?.castTimeMs ?? 280;
    const hit = window.setTimeout(() => {
      spawnBurst(burstColor, chestAnchor(), Math.min(MAX_BURST, Math.max(16, count)));
      if (vfx && vfx.ground.enabled && vfx.aoe.radius > 0) {
        ringLifeRef.current = 0.65;
        useEditorStore.getState().patchImpactLab({
          aoeRadius: vfx.aoe.radius,
          showAoeRing: true,
        });
      }
    }, Math.max(0, delayMs));
    return () => window.clearTimeout(hit);
  }, [active, modelObj]);

  // Race-tab Attack/Cast (and any combat clip) must spark even when no class
  // skill is bound — dwarf/elf used to play silent T-poses with zero VFX.
  useEffect(() => {
    if (!currentAnim) return;
    const key = `${currentAnim.file}|${currentAnim.name}`;
    if (key === prevAnimRef.current) return;
    prevAnimRef.current = key;
    const n = (currentAnim.name || "").toLowerCase();
    const combat =
      currentAnim.category === "combat" ||
      /attack|cast|slash|shot|punch|death|cleave|combo/.test(n);
    if (!combat) return;
    if (active && Date.now() - active.firedAt < 250) return;
    const death = /death/.test(n);
    const cast = /cast|staff|magic/.test(n);
    const color = death ? "#fb7185" : cast ? "#c084fc" : raceColor || "#fbbf24";
    spawnBurst(color, chestAnchor(), death ? 64 : 40);
    ringLifeRef.current = 0.45;
  }, [currentAnim, modelObj, raceColor, active]);

  useEffect(() => {
    if (explosionToken === prevExplosionRef.current) return;
    prevExplosionRef.current = explosionToken;
    const lab = useEditorStore.getState().impactLab;
    if (!lab.lastExplosion) return;
    const anchor = chestAnchor();
    anchor.x += lab.lastExplosion.x;
    anchor.z += lab.lastExplosion.z;
    spawnBurst("#ff7b3d", anchor);
    ringLifeRef.current = 0.65;

    if (lab.ragdollOnExplosion && modelObj) {
      const pos = modelObj.position;
      const imp = aoeImpulse(anchor.x, anchor.z, pos.x, pos.z, 1, {
        radius: lab.aoeRadius,
        impulse: lab.aoeImpulse,
        up: lab.aoeUp,
        falloff: lab.falloff,
      });
      if (imp && !useCharacterStore.getState().isRagdoll) {
        useCharacterStore.getState().triggerDeath();
      }
    }
  }, [explosionToken, modelObj]);

  useFrame((_, delta) => {
    const posAttr = geometry.attributes.position as THREE.BufferAttribute;
    const colAttr = geometry.attributes.color as THREE.BufferAttribute;
    const slots = burstsRef.current;
    let offset = 0;
    const d = Math.min(delta, 0.05);

    for (let s = 0; s < POOL; s++) {
      const burst = slots[s];
      if (!burst) continue;
      burst.t += d;
      if (burst.t > BURST_LIFE) {
        slots[s] = null;
        continue;
      }
      const fade = 1 - burst.t / BURST_LIFE;
      for (let i = 0; i < burst.count; i++) {
        const bi = i * 3;
        burst.positions[bi] += burst.velocities[bi] * d;
        burst.positions[bi + 1] += burst.velocities[bi + 1] * d;
        burst.positions[bi + 2] += burst.velocities[bi + 2] * d;
        burst.velocities[bi + 1] -= 2.5 * d;
        const pi = (offset + i) * 3;
        posAttr.array[pi] = burst.positions[bi];
        posAttr.array[pi + 1] = burst.positions[bi + 1];
        posAttr.array[pi + 2] = burst.positions[bi + 2];
        colAttr.array[pi] = burst.color.r * fade;
        colAttr.array[pi + 1] = burst.color.g * fade;
        colAttr.array[pi + 2] = burst.color.b * fade;
      }
      offset += burst.count;
    }
    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
    material.opacity = 0.7 + Math.sin(performance.now() * 0.01) * 0.1;

    if (ringRef.current) {
      const lab = useEditorStore.getState().impactLab;
      if (ringLifeRef.current > 0 && lab.lastExplosion) {
        ringLifeRef.current -= d;
        ringRef.current.visible = lab.showAoeRing;
        const anchor = chestAnchor();
        anchor.x += lab.lastExplosion.x;
        anchor.z += lab.lastExplosion.z;
        ringRef.current.position.copy(anchor);
        const scale = lab.aoeRadius * (1 + (0.65 - ringLifeRef.current) * 0.35);
        ringRef.current.scale.setScalar(scale);
        const mat = ringRef.current.material as THREE.MeshBasicMaterial;
        mat.opacity = Math.max(0, ringLifeRef.current / 0.65) * 0.55;
      } else {
        ringRef.current.visible = false;
      }
    }
  });

  return (
    <group>
      <points ref={pointsRef} geometry={geometry} material={material} frustumCulled={false} />
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.92, 1, 48]} />
        <meshBasicMaterial color="#ff7b3d" transparent opacity={0.5} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
    </group>
  );
}

