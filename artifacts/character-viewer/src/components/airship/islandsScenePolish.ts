/**
 * Polish for interdimensional_floating_islands.glb
 *
 * Pink junk: user confirmed untextured birds on shared/plane meshes — kill by
 * material color (pink/magenta), thin billboards with no map, and material
 * named "nature"/"material" on thin sky planes (not water/grass/cloud/cliff).
 *
 * Water: force blue water color (never green scroll "up" the fall).
 * Waterfalls: additive looping_waterfall_bones_animation.glb at fall sites.
 * Bob: only compact small rock islands — never rope/cable/long thin props.
 */
import * as THREE from "three";
import { createGltfLoader } from "../../lib/gltfLoader";

export interface IslandsAnimState {
  waterMats: THREE.MeshStandardMaterial[];
  grassMats: THREE.MeshStandardMaterial[];
  cloudMats: THREE.MeshStandardMaterial[];
  waterfallMixers: THREE.AnimationMixer[];
  bobbers: {
    obj: THREE.Object3D;
    baseY: number;
    phase: number;
    amp: number;
    speed: number;
  }[];
  hiddenBirds: number;
  waterfallCount: number;
}

const WATERFALL_URL =
  "/assets/world/airship/looping_waterfall_bones_animation.glb";

function matName(m: THREE.Material): string {
  return (m.name || "").toLowerCase();
}

function isPinkOrMagenta(c: THREE.Color): boolean {
  const { r, g, b } = c;
  // Hot magenta / fuchsia (classic missing-texture fillers)
  if (r > 0.65 && b > 0.55 && g < 0.5) return true;
  if (r > 0.75 && g < 0.45 && b > 0.45) return true;
  if (r > 0.85 && g < 0.55 && b > 0.7) return true;
  // Pale lavender / soft pink bird decoys (user screenshot 2026-08-02)
  // High R+B, mid G, not pure grey/white, not warm wood/skin
  if (r > 0.7 && b > 0.55 && g > 0.45 && g < 0.82) {
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const sat = max > 1e-4 ? (max - min) / max : 0;
    // pastel pink: enough saturation, not brown (R>>B), not pure sky blue (B>>R)
    if (sat > 0.12 && r >= g * 0.95 && b >= g * 0.85 && r > 0.72) return true;
  }
  // Very light pink/white-magenta (r≈b high, g lower)
  if (r > 0.88 && b > 0.8 && g > 0.55 && g < 0.88 && r - g > 0.05) return true;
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
  return thin < 0.12 && mid > 0.12 && long > 0.12 && mid / Math.max(thin, 1e-4) > 6;
}

/** Rope / cable / chain — long thin, must never bob */
function isRopeLike(geo: THREE.BufferGeometry, worldScale: THREE.Vector3): boolean {
  if (!geo.boundingBox) geo.computeBoundingBox();
  const bb = geo.boundingBox;
  if (!bb || bb.isEmpty()) return false;
  const size = new THREE.Vector3();
  bb.getSize(size);
  size.multiply(worldScale);
  const vals = [size.x, size.y, size.z].sort((a, b) => a - b);
  const a = vals[0]!;
  const c = vals[2]!;
  // very long and skinny
  return c > 1.2 && a < 0.35 && c / Math.max(a, 1e-4) > 8;
}

/**
 * Hide pink / untextured bird decoys.
 * If multi-primitive shares materials, we make pink materials fully invisible
 * so the rest of the mesh can stay.
 */
export function stripUntexturedBirds(root: THREE.Object3D): number {
  let hidden = 0;
  const worldScale = new THREE.Vector3();
  const killedMats = new Set<THREE.Material>();

  // Pass 1: kill pink/magenta materials AND hide meshes that use them
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    let anyPink = false;
    for (const mat of mats) {
      if (!mat) continue;
      const sm = mat as THREE.MeshStandardMaterial & { color?: THREE.Color };
      if (sm.color && isPinkOrMagenta(sm.color)) {
        anyPink = true;
        if (!killedMats.has(mat)) {
          sm.visible = false;
          sm.opacity = 0;
          sm.transparent = true;
          sm.depthWrite = false;
          killedMats.add(mat);
          hidden++;
        }
      }
    }
    if (anyPink) {
      mesh.visible = false;
      // colliders layer — camera does not enable bit 1 (see warlordsEra/layers.ts)
      mesh.layers.set(1);
    }
  });
  // Pass 2: hide whole thin untextured planes (birds) — not water/grass/cloud
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry || !mesh.visible) return;
    const name = `${mesh.name} ${mesh.parent?.name || ""}`.toLowerCase();
    if (/bird|crow|eagle|gull|wing|feather|flock|pigeon|sparrow|raven|fowl/i.test(name)) {
      mesh.visible = false;
      hidden++;
      return;
    }

    mesh.getWorldScale(worldScale);
    if (!isThinBillboard(mesh.geometry, worldScale)) return;

    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    let protectedMat = false;
    let noMap = true;
    for (const mat of mats) {
      if (!mat) continue;
      const n = matName(mat);
      if (/water|grass|cloud|cliff|wood|metal|crystal|forest|steel|gold|glass/.test(n)) {
        protectedMat = true;
      }
      const sm = mat as THREE.MeshStandardMaterial;
      if (sm.map || sm.emissiveMap || sm.alphaMap || sm.normalMap) noMap = false;
    }
    if (protectedMat) return;

    // nature / generic material on thin sky planes = bird flock junk
    const natureLike = mats.some((m) => {
      const n = matName(m);
      return n === "nature" || n === "material" || n === "" || n.includes("bird");
    });
    if (noMap || natureLike) {
      mesh.visible = false;
      hidden++;
    }
  });

  return hidden;
}

/** Force water materials blue (not green) + collect anim targets */
export function buildIslandsAnimState(root: THREE.Object3D): IslandsAnimState {
  const waterMats: THREE.MeshStandardMaterial[] = [];
  const grassMats: THREE.MeshStandardMaterial[] = [];
  const cloudMats: THREE.MeshStandardMaterial[] = [];
  const seen = new Set<THREE.Material>();
  const WATER_BLUE = new THREE.Color(0x1a7ab8);

  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (!mat || seen.has(mat)) continue;
      seen.add(mat);
      const sm = mat as THREE.MeshStandardMaterial;
      if (!("color" in sm)) continue;
      const n = matName(sm);
      if (n.includes("water")) {
        // Force water-colored blue — kill green tint from source atlas
        sm.color.copy(WATER_BLUE);
        sm.emissive = new THREE.Color(0x0a3a55);
        sm.emissiveIntensity = 0.12;
        sm.metalness = 0.05;
        sm.roughness = 0.25;
        sm.transparent = true;
        sm.opacity = 0.82;
        sm.depthWrite = false;
        sm.side = THREE.DoubleSide;
        // Don't scroll UV "up the fall" on cliff water — only horizontal foam drift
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

  // Bob: compact small rock islands only (Cube* with boxy AABB, not rope)
  const bobbers: IslandsAnimState["bobbers"] = [];
  const worldScale = new THREE.Vector3(1, 1, 1);
  root.traverse((o) => {
    const name = (o.name || "").toLowerCase();
    if (!name.startsWith("cube")) return;
    if (/rope|cord|cable|chain|line|string|hang|pole|mast|rail/i.test(name)) return;

    const mesh = o as THREE.Mesh;
    // Prefer leaf meshes
    if (mesh.isMesh && mesh.geometry) {
      mesh.getWorldScale(worldScale);
      if (isRopeLike(mesh.geometry, worldScale)) return;
    }

    const box = new THREE.Box3().setFromObject(o);
    if (box.isEmpty()) return;
    const size = box.getSize(new THREE.Vector3());
    const max = Math.max(size.x, size.y, size.z);
    const min = Math.min(size.x, size.y, size.z);
    // small rocks: 0.6–5 m, not skinny
    if (max < 0.6 || max > 5.5) return;
    if (max / Math.max(min, 1e-4) > 5) return; // elongated = rope/prop

    bobbers.push({
      obj: o,
      baseY: o.position.y,
      phase: Math.random() * Math.PI * 2,
      amp: 0.06 + Math.random() * 0.1,
      speed: 0.4 + Math.random() * 0.5,
    });
  });
  bobbers.sort((a, b) => a.amp - b.amp);
  const limited = bobbers.slice(0, 28);

  return {
    waterMats,
    grassMats,
    cloudMats,
    waterfallMixers: [],
    bobbers: limited,
    hiddenBirds: 0,
    waterfallCount: 0,
  };
}

/** Find tall water meshes (falls) and attach looping waterfall bones GLB */
export async function attachWaterfallAddons(
  root: THREE.Object3D,
  scene: THREE.Scene,
  state: IslandsAnimState,
): Promise<void> {
  const falls: { center: THREE.Vector3; height: number; width: number }[] = [];

  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || !mesh.visible) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const isWater = mats.some((m) => m && matName(m).includes("water"));
    if (!isWater) return;

    const box = new THREE.Box3().setFromObject(mesh);
    if (box.isEmpty()) return;
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    // Vertical-ish water sheet = waterfall
    if (size.y < 1.2) return;
    if (size.y < size.x * 0.55 && size.y < size.z * 0.55) return;
    falls.push({
      center,
      height: size.y,
      width: Math.max(size.x, size.z),
    });
  });

  // Dedupe nearby falls
  const picked: typeof falls = [];
  for (const f of falls) {
    if (picked.some((p) => p.center.distanceTo(f.center) < 2.5)) continue;
    picked.push(f);
    if (picked.length >= 6) break;
  }

  if (!picked.length) {
    console.info("[Islands] no tall water meshes for waterfall addons");
    return;
  }

  try {
    const loader = await createGltfLoader();
    const gltf = await loader.loadAsync(WATERFALL_URL);
    for (const site of picked) {
      // SkeletonUtils clone via gltf.scene clone
      const fx = gltf.scene.clone(true);
      fx.name = "waterfall_bones_addon";
      // Scale to fall height
      fx.updateMatrixWorld(true);
      const fbox = new THREE.Box3().setFromObject(fx);
      const fsize = fbox.getSize(new THREE.Vector3());
      const fh = Math.max(fsize.y, 0.5);
      const sc = (site.height * 1.05) / fh;
      fx.scale.setScalar(sc);
      fx.position.copy(site.center);
      // Center on fall
      fx.updateMatrixWorld(true);
      const fbox2 = new THREE.Box3().setFromObject(fx);
      const fc = fbox2.getCenter(new THREE.Vector3());
      fx.position.add(site.center.clone().sub(fc));

      fx.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.frustumCulled = false;
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        for (const mat of mats) {
          if (!mat) continue;
          const sm = mat as THREE.MeshStandardMaterial;
          sm.transparent = true;
          sm.depthWrite = false;
          sm.side = THREE.DoubleSide;
          if (sm.color) sm.color.set(0x7ec8ff);
          if (sm.opacity !== undefined) sm.opacity = Math.min(sm.opacity, 0.85);
        }
      });

      scene.add(fx);
      if (gltf.animations?.length) {
        const mixer = new THREE.AnimationMixer(fx);
        for (const clip of gltf.animations) {
          const a = mixer.clipAction(clip);
          a.setLoop(THREE.LoopRepeat, Infinity);
          a.play();
        }
        state.waterfallMixers.push(mixer);
      }
      state.waterfallCount++;
    }
    console.info(
      `[Islands] waterfall addons=${state.waterfallCount} from ${WATERFALL_URL}`,
    );
  } catch (e) {
    console.warn("[Islands] waterfall GLB failed", e);
  }
}

export function updateIslandsAnim(state: IslandsAnimState, t: number, dt: number): void {
  // Water: gentle horizontal drift only — not vertical "climbing the fall"
  for (const m of state.waterMats) {
    if (m.map) {
      m.map.wrapS = m.map.wrapT = THREE.RepeatWrapping;
      m.map.offset.x = (m.map.offset.x + dt * 0.035) % 1;
      // tiny Y only for foam, not full fall climb
      m.map.offset.y = (m.map.offset.y + dt * 0.012) % 1;
    }
    m.emissiveIntensity = 0.1 + Math.sin(t * 1.2) * 0.04;
  }

  for (const m of state.grassMats) {
    if (m.map) {
      m.map.wrapS = m.map.wrapT = THREE.RepeatWrapping;
      m.map.offset.x = Math.sin(t * 0.85) * 0.012;
      m.map.offset.y = Math.cos(t * 0.7) * 0.01;
    }
  }

  for (const m of state.cloudMats) {
    if (m.map) {
      m.map.wrapS = m.map.wrapT = THREE.RepeatWrapping;
      m.map.offset.x = (m.map.offset.x + dt * 0.006) % 1;
    }
    m.opacity = 0.5 + Math.sin(t * 0.25) * 0.08;
  }

  for (const b of state.bobbers) {
    b.obj.position.y = b.baseY + Math.sin(t * b.speed + b.phase) * b.amp;
  }

  for (const mix of state.waterfallMixers) {
    mix.update(dt);
  }
}
