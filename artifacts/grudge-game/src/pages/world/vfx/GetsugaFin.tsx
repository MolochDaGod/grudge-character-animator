import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import {
  removeGetsuga,
  requestSkillVfx,
  type GetsugaSpawn,
} from "../worldStore";
import { vfxProfileForCatalogEntry, vfxCatalogById } from "@workspace/game-content";

function crescentShape(R: number, maxThick: number, half: number): THREE.Shape {
  const N = 40;
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= N; i++) {
    const a = -half + (2 * half * i) / N;
    pts.push(new THREE.Vector2(Math.cos(a) * R, Math.sin(a) * R));
  }
  for (let i = N; i >= 0; i--) {
    const a = -half + (2 * half * i) / N;
    const t = maxThick * Math.cos((a / half) * (Math.PI / 2));
    const ri = R - t;
    pts.push(new THREE.Vector2(Math.cos(a) * ri, Math.sin(a) * ri));
  }
  return new THREE.Shape(pts);
}

const COLUMN_TOP = -0.45;
const COLUMN_BOTTOM = -1.5;
const COLUMN_COUNT = 48;

function GetsugaFinMesh({ spawn }: { spawn: GetsugaSpawn }) {
  const group = useRef<THREE.Group>(null);
  const fin = useRef<THREE.Group>(null);
  const motes = useRef<THREE.Points>(null);
  const phase = useRef<"charge" | "launch">("charge");
  const elapsed = useRef(0);

  const color = useMemo(() => new THREE.Color(spawn.color), [spawn.color]);
  const coreColor = useMemo(
    () => color.clone().lerp(new THREE.Color("#ffffff"), 0.55).multiplyScalar(1.6),
    [color],
  );

  const geo = useMemo(() => {
    const shape = crescentShape(1.0, 0.16, (138 * Math.PI) / 180);
    const g = new THREE.ExtrudeGeometry(shape, {
      depth: 0.05,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.015,
      bevelSegments: 2,
      steps: 1,
    });
    g.center();
    return g;
  }, []);
  const glowGeo = useMemo(() => {
    const shape = crescentShape(1.06, 0.26, (141 * Math.PI) / 180);
    const g = new THREE.ExtrudeGeometry(shape, {
      depth: 0.02,
      bevelEnabled: false,
      steps: 1,
    });
    g.center();
    return g;
  }, []);
  const coreMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: coreColor,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    [coreColor],
  );
  const glowMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.4,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    [color],
  );

  const column = useMemo(() => {
    const positions = new Float32Array(COLUMN_COUNT * 3);
    const speeds = new Float32Array(COLUMN_COUNT);
    const phases = new Float32Array(COLUMN_COUNT);
    const span = COLUMN_TOP - COLUMN_BOTTOM;
    for (let i = 0; i < COLUMN_COUNT; i++) {
      positions[i * 3 + 0] = (Math.random() - 0.5) * 0.16;
      positions[i * 3 + 1] = COLUMN_BOTTOM + Math.random() * span;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 0.16;
      speeds[i] = 0.7 + Math.random() * 0.9;
      phases[i] = Math.random() * Math.PI * 2;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    return { geom: g, positions, speeds, phases };
  }, []);
  const columnMat = useMemo(
    () =>
      new THREE.PointsMaterial({
        color: coreColor,
        size: 0.1,
        sizeAttenuation: true,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    [coreColor],
  );

  useEffect(
    () => () => {
      geo.dispose();
      glowGeo.dispose();
      coreMat.dispose();
      glowMat.dispose();
      column.geom.dispose();
      columnMat.dispose();
    },
    [geo, glowGeo, coreMat, glowMat, column, columnMat],
  );

  const motion = useMemo(() => {
    const origin = spawn.origin.clone();
    const target = spawn.target.clone();
    const dir = target.clone().sub(origin);
    const dist = dir.length() || 1;
    dir.normalize();
    const yaw = Math.atan2(dir.x, dir.z);
    return { pos: origin, dir, dist, target, yaw };
  }, [spawn]);

  useFrame((_, delta) => {
    if (!group.current || !fin.current) return;
    const dt = Math.min(delta, 0.04);
    elapsed.current += dt;
    const m = motion;

    if (elapsed.current > 6) {
      removeGetsuga(spawn.id);
      return;
    }

    group.current.rotation.set(0, m.yaw, 0);

    if (motes.current && columnMat.opacity > 0.001) {
      const sc = fin.current.scale.x || 1;
      motes.current.scale.setScalar(sc);
      const span = COLUMN_TOP - COLUMN_BOTTOM;
      const pos = column.positions;
      for (let i = 0; i < COLUMN_COUNT; i++) {
        let y = pos[i * 3 + 1] + column.speeds[i] * dt;
        if (y > COLUMN_TOP) y = COLUMN_BOTTOM + ((y - COLUMN_TOP) % span);
        pos[i * 3 + 1] = y;
        const sway = column.phases[i] + elapsed.current * 4;
        pos[i * 3 + 0] = Math.cos(sway) * 0.06;
        pos[i * 3 + 2] = Math.sin(sway) * 0.06;
      }
      column.geom.attributes.position.needsUpdate = true;
    }

    if (phase.current === "charge") {
      const charge = Math.max(0.01, spawn.charge);
      const e = Math.min(1, elapsed.current / charge);
      const bob = Math.sin(elapsed.current * 6) * 0.06;
      group.current.position.set(m.pos.x, m.pos.y + bob, m.pos.z);
      const sc =
        spawn.scale * (0.2 + 0.8 * e) * (1 + 0.05 * Math.sin(elapsed.current * 20));
      fin.current.scale.setScalar(sc);
      fin.current.rotation.z += dt * (6 - 4 * e);
      coreMat.opacity = 0.5 + 0.5 * e;
      glowMat.opacity = 0.3 * e;
      columnMat.opacity = 0.9 * e;
      if (elapsed.current >= charge) phase.current = "launch";
      return;
    }

    m.pos.addScaledVector(m.dir, spawn.travelSpeed * dt);
    group.current.position.copy(m.pos);
    fin.current.scale.setScalar(spawn.scale);
    fin.current.rotation.z += dt * 10;
    const traveled = m.pos.clone().sub(spawn.origin).dot(m.dir);
    const frac = traveled / m.dist;
    coreMat.opacity = THREE.MathUtils.clamp(1 - Math.max(0, frac - 0.7) / 0.3, 0, 1);
    glowMat.opacity = 0.4 * coreMat.opacity;
    columnMat.opacity = Math.max(0, columnMat.opacity - dt * 4);

    if (traveled >= m.dist - 0.2 || frac > 1.4) {
      const entry = vfxCatalogById("getsuga_slash");
      if (entry) {
        const cfg = vfxProfileForCatalogEntry(entry);
        requestSkillVfx(cfg, m.target, m.dir);
      }
      removeGetsuga(spawn.id);
    }
  });

  return (
    <group ref={group}>
      <group ref={fin}>
        <mesh geometry={geo} material={coreMat} />
        <mesh geometry={glowGeo} material={glowMat} scale={1.18} />
        <pointLight color={color} intensity={4} distance={6} />
      </group>
      <points ref={motes} geometry={column.geom} material={columnMat} />
    </group>
  );
}

export function GetsugaFins({ spawns }: { spawns: GetsugaSpawn[] }) {
  return (
    <>
      {spawns.map((g) => (
        <GetsugaFinMesh key={g.id} spawn={g} />
      ))}
    </>
  );
}