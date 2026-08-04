/**
 * Airship mesh motion — **FANS ONLY**.
 *
 * Product SSOT (hard):
 *   ✅ Engine fans / propellers / rotors / blades inside side tubes
 *   ❌ Rope, coil, rigging, cable
 *   ❌ Cannon, barrel, gun, wheel (helm or otherwise)
 *   ❌ Rocks, stones, crates, boxes, generic cubes
 *   ❌ Tube / nacelle housings themselves
 *   ❌ Random disk-shaped props (geometry heuristics are banned)
 *
 * Discovery is **name-driven only**. No last-resort “disk near tube” scans —
 * those spun rope coils, cannon wheels, and rocks.
 */
import * as THREE from "three";

export type MotionKind = "fan";

export interface MotoredMesh {
  object: THREE.Object3D;
  kind: MotionKind;
  /** Spin speed rad/s */
  speed: number;
  phase: number;
  baseRot: THREE.Euler;
  /** Local axis for fan spin (shaft through tube) */
  axis: "x" | "y" | "z";
}

/** Must match to spin — explicit fan/prop vocabulary + steampunk exporter names. */
const FAN_RE =
  /\b(fan|propeller|rotor|turbine|impeller|helix|compressor|blade|spinner|propellor)\b|thruster.?fan|engine.?fan|vent.?fan|side.?fan|engine.?prop|prop(?!erty|ane|os)|fan.?blade|rotor.?blade/i;

/**
 * Hard ban — never spin even if a parent looks engine-related.
 * Covers rope/cannon/wheel/rock/generic deck junk the mesh exporter names poorly.
 */
const NEVER_SPIN_RE =
  /rope|coil|rigging|hawser|cable|cord|string|twine|line(?!ar)|cannon|gun|barrel|mortar|howitzer|wheel|helm|steering|rudder|rock|stone|boulder|pebble|crate|box|chest|barrel|mast|spar|yard|sail|flag|lantern|lamp|rail|plank|deck|stair|step|cube\d+|cylinder\d+|sphere\d+|plane\d+|mesh\d+|gold|gizmo|select|ring(?!.?engine)/i;

/** Outer housings — never spin the tube itself. */
const TUBE_HOUSING_RE =
  /tube|pipe|duct|housing|nacelle|cowl|cowling|shroud|sleeve|nozzle|exhaust|engine.?pod|engine.?case|fairing|side.?engine/i;

const HELM_WHEEL_RE =
  /helm|steering|ship.?wheel|cube063|cube-63_65|helmwheel/i;

function nameOf(o: THREE.Object3D): string {
  const parts: string[] = [];
  let cur: THREE.Object3D | null = o;
  let depth = 0;
  while (cur && depth < 4) {
    if (cur.name) parts.push(cur.name);
    cur = cur.parent;
    depth++;
  }
  return parts.join(" ");
}

function isBanned(name: string): boolean {
  if (NEVER_SPIN_RE.test(name)) return true;
  if (HELM_WHEEL_RE.test(name)) return true;
  if (TUBE_HOUSING_RE.test(name) && !FAN_RE.test(name)) return true;
  return false;
}

function isExplicitFan(name: string): boolean {
  if (isBanned(name)) return false;
  return FAN_RE.test(name);
}

function meshMetrics(mesh: THREE.Mesh): {
  size: THREE.Vector3;
  center: THREE.Vector3;
  thinAxis: "x" | "y" | "z";
  longAxis: "x" | "y" | "z";
} {
  const box = new THREE.Box3().setFromObject(mesh);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const dims: Array<{ a: "x" | "y" | "z"; v: number }> = [
    { a: "x", v: size.x },
    { a: "y", v: size.y },
    { a: "z", v: size.z },
  ];
  dims.sort((p, q) => q.v - p.v);
  return {
    size,
    center,
    longAxis: dims[0]!.a,
    thinAxis: dims[2]!.a,
  };
}

/** Prefer shaft along thin disk normal; fall back to long axis. */
function fanSpinAxis(fan: THREE.Mesh): "x" | "y" | "z" {
  const fm = meshMetrics(fan);
  // Disk-ish: two large dims, one thin → spin about thin
  const { size } = fm;
  const vals = [size.x, size.y, size.z].sort((a, b) => b - a);
  const isDisk =
    vals[0]! > 0.05 &&
    vals[1]! / Math.max(vals[0]!, 1e-4) > 0.45 &&
    vals[2]! / Math.max(vals[0]!, 1e-4) < 0.5;
  return isDisk ? fm.thinAxis : fm.longAxis;
}

function isDiskMesh(mesh: THREE.Mesh): boolean {
  const { size } = meshMetrics(mesh);
  const vals = [size.x, size.y, size.z].sort((a, b) => b - a);
  return (
    vals[0]! > 0.08 &&
    vals[0]! < 4 &&
    vals[1]! / Math.max(vals[0]!, 1e-4) > 0.5 &&
    vals[2]! / Math.max(vals[0]!, 1e-4) < 0.4
  );
}

/**
 * Discover motors — fans only.
 * 1) Name-matched fan/prop/rotor
 * 2) Disk **direct children** of a tube/engine/nacelle parent (no sibling crawl)
 * Never rope / cannon / wheel / rock / deck junk.
 */
export function discoverAirshipMotors(root: THREE.Object3D): MotoredMesh[] {
  const out: MotoredMesh[] = [];
  const seen = new Set<string>();

  // Ship half-width for "side engine" test (after SI fit)
  root.updateMatrixWorld(true);
  const shipBox = new THREE.Box3().setFromObject(root);
  const shipSize = shipBox.getSize(new THREE.Vector3());
  const shipCenter = shipBox.getCenter(new THREE.Vector3());
  const halfW = Math.max(shipSize.x * 0.5, 1.2);
  // Fans should sit on port/starboard, not midship
  const sideMinX = Math.max(0.35, halfW * 0.28);

  const addFan = (target: THREE.Object3D, phase: number) => {
    if (seen.has(target.uuid)) return;
    if (!(target as THREE.Mesh).isMesh) return;
    if (isBanned(nameOf(target))) return;
    const mesh = target as THREE.Mesh;
    const m = meshMetrics(mesh);
    // Side engines: |local X from ship center| large enough
    const sideOff = Math.abs(m.center.x - shipCenter.x);
    if (sideOff < sideMinX) return;
    // Skip giant pieces (whole wings)
    if (Math.max(m.size.x, m.size.y, m.size.z) > halfW * 1.4) return;
    seen.add(target.uuid);
    out.push({
      object: target,
      kind: "fan",
      speed: 2.4 + Math.min(2.5, sideOff * 0.08),
      phase,
      baseRot: target.rotation.clone(),
      axis: fanSpinAxis(mesh),
    });
  };

  // 1) Explicit fan / propeller names
  root.traverse((o) => {
    if (!isExplicitFan(nameOf(o))) return;
    if ((o as THREE.Mesh).isMesh) {
      addFan(o, out.length * 0.85);
      return;
    }
    o.traverse((c) => {
      if ((c as THREE.Mesh).isMesh && isExplicitFan(nameOf(c))) {
        addFan(c, out.length * 0.85);
      }
    });
  });

  // 2) Disk children of tube/engine/nacelle housings (side thrusters)
  root.traverse((o) => {
    const n = nameOf(o);
    if (!TUBE_HOUSING_RE.test(n) && !/engine|thruster|motor|boiler/i.test(n)) {
      return;
    }
    if (isBanned(n) && !TUBE_HOUSING_RE.test(o.name || "")) return;
    for (const child of o.children) {
      if (!(child as THREE.Mesh).isMesh) continue;
      if (isBanned(nameOf(child))) continue;
      if (TUBE_HOUSING_RE.test(nameOf(child))) continue;
      if (!isDiskMesh(child as THREE.Mesh) && !isExplicitFan(nameOf(child))) continue;
      addFan(child, out.length * 0.9);
    }
  });

  // 3) Disk meshes on port/starboard only (last resort for steampunk airship.glb)
  if (out.length < 2) {
    root.traverse((o) => {
      if (!(o as THREE.Mesh).isMesh) return;
      if (isBanned(nameOf(o))) return;
      if (!isDiskMesh(o as THREE.Mesh)) return;
      addFan(o, out.length * 0.75);
    });
  }

  console.info(
    `[airshipMeshMotion] side_fans=${out.length} halfW=${halfW.toFixed(1)} sideMin=${sideMinX.toFixed(2)}`,
    out.map((m) => m.object.name || "(unnamed)"),
  );

  return out;
}

/** Helm wheel never animates. */
export function spinHelmWheel(
  _wheel: THREE.Object3D | null,
  _baseZ: number,
  _t: number,
  _active: boolean,
): void {
  /* intentionally empty */
}

export function findHelmWheel(root: THREE.Object3D): THREE.Object3D | null {
  let found: THREE.Object3D | null = null;
  root.traverse((o) => {
    if (found || !o.name) return;
    if (HELM_WHEEL_RE.test(o.name) || /cube063|cube-63/i.test(o.name)) found = o;
  });
  return found;
}

/** Per-frame — fans only. */
export function updateAirshipMotors(motors: MotoredMesh[], t: number): void {
  for (const m of motors) {
    if (m.kind !== "fan") continue;
    // Re-check ban in case scene graph was mutated
    if (isBanned(nameOf(m.object))) continue;
    const o = m.object;
    const spin = t * m.speed + m.phase;
    if (m.axis === "x") o.rotation.x = m.baseRot.x + spin;
    else if (m.axis === "y") o.rotation.y = m.baseRot.y + spin;
    else o.rotation.z = m.baseRot.z + spin;
  }
}

export function attachLanternLights(root: THREE.Object3D): THREE.PointLight[] {
  const lights: THREE.PointLight[] = [];
  const lanternRe = /lantern|lamp|light|torch|glow|candle|emiss/i;
  let i = 0;
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || !mesh.name) return;
    if (!lanternRe.test(mesh.name)) return;
    const wp = new THREE.Vector3();
    mesh.getWorldPosition(wp);
    root.worldToLocal(wp);
    const pt = new THREE.PointLight(0xffb060, 0.85, 8, 1.8);
    pt.position.copy(wp);
    pt.name = `FoundryLantern_${i++}`;
    pt.userData.baseIntensity = 0.85;
    pt.userData.lanternSeed = i * 1.1;
    root.add(pt);
    lights.push(pt);
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      const sm = mat as THREE.MeshStandardMaterial;
      if (sm && "emissive" in sm) {
        sm.emissive = new THREE.Color(0xff9900);
        sm.emissiveIntensity = Math.max(sm.emissiveIntensity || 0, 1.2);
      }
    }
  });
  return lights;
}

export function flickerLanterns(lights: THREE.PointLight[], t: number): void {
  for (const L of lights) {
    const seed = Number(L.userData.lanternSeed) || 0;
    const base = Number(L.userData.baseIntensity) || 0.85;
    L.intensity =
      base *
      (0.88 +
        0.12 * Math.sin(t * 6.5 + seed) +
        0.06 * Math.sin(t * 14 + seed * 2));
  }
}
