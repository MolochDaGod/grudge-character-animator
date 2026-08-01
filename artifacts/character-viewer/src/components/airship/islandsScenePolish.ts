/**
 * Runtime polish for interdimensional_floating_islands.glb
 * - Kill untextured bird/decoy planes (pink junk)
 * - Tag water / grass / cloud for animation
 * - Soft bob on floating island roots
 */
import * as THREE from "three";

export interface IslandsAnimState {
  waterMats: THREE.MeshStandardMaterial[];
  grassMats: THREE.MeshStandardMaterial[];
  cloudMats: THREE.MeshStandardMaterial[];
  /** nodes to bob gently */
  bobbers: { obj: THREE.Object3D; baseY: number; phase: number; amp: number; speed: number }[];
  hiddenBirds: number;
}

function matName(m: THREE.Material): string {
  return (m.name || "").toLowerCase();
}

function isPinkOrMagenta(c: THREE.Color): boolean {
  // Magenta/pink untextured decoys (not earth/rock/wood)
  const r = c.r;
  const g = c.g;
  const b = c.b;
  // classic missing-texture pink OR bright magenta bird fillers
  if (r > 0.75 && g < 0.45 && b > 0.55) return true;
  if (r > 0.85 && g < 0.55 && b > 0.75) return true;
  // hot pink
  if (r > 0.9 && g < 0.4 && b > 0.5) return true;
  return false;
}

function isThinBillboard(geo: THREE.BufferGeometry, worldScale: THREE.Vector3): boolean {
  if (!geo.boundingBox) geo.computeBoundingBox();
  const bb = geo.boundingBox;
  if (!bb || bb.isEmpty()) return false;
  const size = new THREE.Vector3();
  bb.getSize(size);
  size.multiply(worldScale);
  const vals = [size.x, size.y, size.z].sort((a, b) => a - b);
  const thin = vals[0]!;
  const mid = vals[1]!;
  const long = vals[2]!;
  // paper-thin plane with some area
  return thin < 0.08 && mid > 0.15 && long > 0.15 && mid / Math.max(thin, 1e-4) > 8;
}

/**
 * Hide untextured bird/decoy meshes (planes with no map, pink fillers).
 * Do NOT hide water/grass/cloud just for being untextured.
 */
export function stripUntexturedBirds(root: THREE.Object3D): number {
  let hidden = 0;
  const worldScale = new THREE.Vector3();

  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;

    const name = (mesh.name || mesh.parent?.name || "").toLowerCase();
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    if (!mats.length || !mats[0]) return;

    // Explicit bird naming
    if (/bird|crow|eagle|gull|wing|feather|flock|pigeon|sparrow|raven|fowl/i.test(name)) {
      mesh.visible = false;
      hidden++;
      return;
    }

    mesh.getWorldScale(worldScale);
    const thin = isThinBillboard(mesh.geometry, worldScale);

    let allNoMap = true;
    let anyPink = false;
    let anyProtected = false;

    for (const mat of mats) {
      if (!mat) continue;
      const n = matName(mat);
      if (/water|grass|cloud|cliff|wood|metal|crystal|forest|steel|gold|glass/.test(n)) {
        anyProtected = true;
      }
      const sm = mat as THREE.MeshStandardMaterial;
      const hasMap = !!(sm.map || sm.emissiveMap || sm.alphaMap || sm.normalMap);
      if (hasMap) allNoMap = false;
      if (sm.color && isPinkOrMagenta(sm.color)) anyPink = true;
      // Material named "material" on thin planes = sketchfab filler birds often
      if (n === "material" || n === "nature") {
        if (!hasMap && thin) {
          /* candidate */
        }
      }
    }

    if (anyProtected && !anyPink) return;

    // Pink untextured = kill
    if (anyPink && allNoMap) {
      mesh.visible = false;
      hidden++;
      return;
    }

    // Thin billboards with NO texture = birds/decals that look broken
    if (thin && allNoMap) {
      // Keep if clearly water/cloud by mat name
      if (mats.some((m) => /water|cloud|grass/.test(matName(m)))) return;
      mesh.visible = false;
      hidden++;
    }
  });

  return hidden;
}

/** Collect materials + island bobbers for ambient animation */
export function buildIslandsAnimState(root: THREE.Object3D): IslandsAnimState {
  const waterMats: THREE.MeshStandardMaterial[] = [];
  const grassMats: THREE.MeshStandardMaterial[] = [];
  const cloudMats: THREE.MeshStandardMaterial[] = [];
  const seen = new Set<THREE.Material>();

  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (!mat || seen.has(mat)) continue;
      seen.add(mat);
      const sm = mat as THREE.MeshStandardMaterial;
      if (!sm.isMeshStandardMaterial && !sm.isMeshPhysicalMaterial) continue;
      const n = matName(sm);
      if (n.includes("water")) {
        sm.transparent = true;
        sm.opacity = Math.min(sm.opacity ?? 1, 0.88);
        sm.depthWrite = false;
        sm.side = THREE.DoubleSide;
        waterMats.push(sm);
      } else if (n.includes("grass")) {
        grassMats.push(sm);
      } else if (n.includes("cloud")) {
        sm.transparent = true;
        sm.depthWrite = false;
        cloudMats.push(sm);
      }
    }
  });

  // Bob: mid-size Cube island roots (not tiny props)
  const bobbers: IslandsAnimState["bobbers"] = [];
  root.traverse((o) => {
    const n = (o.name || "").toLowerCase();
    // Sketchfab island chunks are mostly Cube.*
    if (!/^cube/i.test(o.name || "")) return;
    if (!o.children?.length && !(o as THREE.Mesh).isMesh) return;
    // only groups with some volume
    const box = new THREE.Box3().setFromObject(o);
    if (box.isEmpty()) return;
    const size = box.getSize(new THREE.Vector3());
    const max = Math.max(size.x, size.y, size.z);
    if (max < 1.5 || max > 45) return;
    // skip if it's a huge root container
    if (n.includes("root") || n.includes("scene")) return;
    bobbers.push({
      obj: o,
      baseY: o.position.y,
      phase: Math.random() * Math.PI * 2,
      amp: 0.08 + Math.random() * 0.12,
      speed: 0.35 + Math.random() * 0.45,
    });
  });
  // Cap bobbers for perf
  bobbers.sort((a, b) => b.amp - a.amp);
  const limited = bobbers.slice(0, 24);

  return {
    waterMats,
    grassMats,
    cloudMats,
    bobbers: limited,
    hiddenBirds: 0,
  };
}

/** Per-frame ambient motion */
export function updateIslandsAnim(state: IslandsAnimState, t: number, dt: number): void {
  for (const m of state.waterMats) {
    // Scroll water UV if map exists; else pulse opacity/emissive
    if (m.map) {
      m.map.wrapS = m.map.wrapT = THREE.RepeatWrapping;
      m.map.offset.y = (m.map.offset.y + dt * 0.12) % 1;
      m.map.offset.x = (m.map.offset.x + dt * 0.04) % 1;
      m.map.needsUpdate = true;
    }
    if (m.normalMap) {
      m.normalMap.wrapS = m.normalMap.wrapT = THREE.RepeatWrapping;
      m.normalMap.offset.y = (m.normalMap.offset.y + dt * 0.1) % 1;
    }
    m.emissive = m.emissive || new THREE.Color(0x0a2030);
    m.emissiveIntensity = 0.08 + Math.sin(t * 1.4) * 0.04;
  }

  for (const m of state.grassMats) {
    // Wind: slight hue pulse + map offset if present
    if (m.map) {
      m.map.wrapS = m.map.wrapT = THREE.RepeatWrapping;
      m.map.offset.x = Math.sin(t * 0.7) * 0.01;
      m.map.offset.y = Math.cos(t * 0.55) * 0.008;
    }
    const base = 0.02;
    m.emissiveIntensity = base + Math.sin(t * 2.1) * 0.015;
  }

  for (const m of state.cloudMats) {
    if (m.map) {
      m.map.wrapS = m.map.wrapT = THREE.RepeatWrapping;
      m.map.offset.x = (m.map.offset.x + dt * 0.008) % 1;
    }
    m.opacity = 0.55 + Math.sin(t * 0.3) * 0.08;
  }

  for (const b of state.bobbers) {
    b.obj.position.y = b.baseY + Math.sin(t * b.speed + b.phase) * b.amp;
  }
}
