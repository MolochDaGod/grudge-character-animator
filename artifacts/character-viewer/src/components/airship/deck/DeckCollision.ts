/**
 * Deck + ship collision via three-mesh-bvh (best tool for static mesh raycasts).
 *
 * Pattern from arpg-game CollisionWorld + three-mesh-bvh-pathfinding skill:
 *   - install BVH once
 *   - build boundsTree on static ship / deck meshes
 *   - groundY() downward ray for feet / FootIkRig
 *   - surface tags on userData for walk/stairs
 *
 * No Rapier required for Foundry cinema; visual mesh = collider.
 */
import * as THREE from "three";
import {
  acceleratedRaycast,
  computeBoundsTree,
  disposeBoundsTree,
  StaticGeometryGenerator,
  MeshBVH,
} from "three-mesh-bvh";
import { buildDeckColliderGroup } from "./DeckPhysics";

let patched = false;

export function installBvh(): void {
  if (patched) return;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (THREE.BufferGeometry.prototype as any).computeBoundsTree = computeBoundsTree;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (THREE.BufferGeometry.prototype as any).disposeBoundsTree = disposeBoundsTree;
  THREE.Mesh.prototype.raycast = acceleratedRaycast;
  patched = true;
}

export type SurfaceTag = "walk" | "stairs" | "crow" | "helm" | "prop" | "block";

const _down = new THREE.Vector3(0, -1, 0);
const _origin = new THREE.Vector3();
const _flat = new THREE.Vector3();

/** Names that should never be walk colliders (spinning fans, characters, VFX). */
const SKIP_MESH_RE =
  /fan|propeller|rotor|blade|lantern|lamp|sky|cloud|water|ocean|character|pirate|crew|skinned|helper|gizmo|ring.?select/i;

function tagFromName(name: string): SurfaceTag {
  const n = name.toLowerCase();
  if (/stair|step|ramp|ladder/.test(n)) return "stairs";
  if (/crow|nest|platform/.test(n)) return "crow";
  if (/helm|wheel|pedestal/.test(n)) return "helm";
  if (/cannon|mast|rail|barrel|crate|rock|rope|coil/.test(n)) return "prop";
  return "walk";
}

function readSurfaceTag(obj: THREE.Object3D): SurfaceTag {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    const ud = cur.userData as { surface?: SurfaceTag; collider?: string };
    if (ud.surface) return ud.surface;
    if (ud.collider === "stairs") return "stairs";
    if (ud.collider === "crow") return "crow";
    if (ud.collider === "helm_pad") return "helm";
    if (ud.collider === "deck") return "walk";
    if (cur.name) {
      const t = tagFromName(cur.name);
      if (t !== "walk") return t;
    }
    cur = cur.parent;
  }
  return "walk";
}

export interface GroundHit {
  y: number;
  point: THREE.Vector3;
  normal: THREE.Vector3;
  surface: SurfaceTag;
  object: THREE.Object3D;
}

/**
 * BVH-backed collision world for The Grudge deck + ship hull.
 */
export class DeckCollisionWorld {
  private raycaster = new THREE.Raycaster();
  readonly meshes: THREE.Mesh[] = [];
  /** Invisible stepped colliders for stairs if ship mesh lacks walkable tris. */
  readonly helperRoot: THREE.Group;
  /**
   * Single merged BVH mesh for FootIK (three-player-controller raycasts
   * `intersectObject(collider, false)` — non-recursive — so must be one mesh).
   * Pattern: StaticGeometryGenerator + MeshBVH from footIK / playerController.
   */
  readonly mergedCollider: THREE.Mesh | null;
  private disposed = false;

  constructor(shipRoot: THREE.Object3D | null, options?: { includeHelpers?: boolean }) {
    installBvh();
    this.raycaster.firstHitOnly = true;

    this.helperRoot = new THREE.Group();
    this.helperRoot.name = "DeckCollisionHelpers";

    if (options?.includeHelpers !== false) {
      const helpers = buildDeckColliderGroup();
      helpers.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.userData.surface = (m.userData.collider as string) === "stairs"
          ? "stairs"
          : (m.userData.collider as string) === "crow"
            ? "crow"
            : "walk";
        m.visible = false;
      });
      this.helperRoot.add(helpers);
      this.ingestRoot(helpers, true);
    }

    if (shipRoot) {
      shipRoot.updateWorldMatrix(true, true);
      this.ingestRoot(shipRoot, false);
    }

    // Merge static walkables into one BVH collider for FootIK sole probes
    this.mergedCollider = this.buildMergedCollider();
    if (this.mergedCollider) {
      this.helperRoot.add(this.mergedCollider);
    }

    console.info(
      `[DeckCollision] meshes=${this.meshes.length} merged=${!!this.mergedCollider} (BVH + FootIK)`,
    );
  }

  private buildMergedCollider(): THREE.Mesh | null {
    if (this.meshes.length === 0) return null;
    try {
      // Prefer helper deck/stairs (clean walk planes) + large ship hull pieces
      const sources = this.meshes.filter((m) => {
        const tag = readSurfaceTag(m);
        return tag === "walk" || tag === "stairs" || tag === "crow" || tag === "helm";
      });
      const use = sources.length > 0 ? sources : this.meshes;
      const group = new THREE.Group();
      const pos = new THREE.Vector3();
      const quat = new THREE.Quaternion();
      const scl = new THREE.Vector3();
      // Bake each source's world transform into a proxy mesh (FootIK needs one mesh)
      for (const m of use) {
        m.updateWorldMatrix(true, false);
        m.matrixWorld.decompose(pos, quat, scl);
        const proxy = new THREE.Mesh(m.geometry);
        proxy.position.copy(pos);
        proxy.quaternion.copy(quat);
        proxy.scale.copy(scl);
        group.add(proxy);
      }
      group.updateMatrixWorld(true);
      const gen = new StaticGeometryGenerator(group);
      gen.attributes = ["position"];
      const geo = gen.generate();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (geo as any).boundsTree = new MeshBVH(geo);
      const mesh = new THREE.Mesh(
        geo,
        new THREE.MeshBasicMaterial({ visible: false }),
      );
      mesh.name = "DeckMergedBVHCollider";
      mesh.visible = false;
      mesh.userData.surface = "walk";
      mesh.userData.mergedCollider = true;
      group.clear();
      return mesh;
    } catch (e) {
      console.warn("[DeckCollision] merge failed", e);
      return null;
    }
  }

  private ingestRoot(root: THREE.Object3D, force: boolean): void {
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || !m.geometry) return;
      if ((m as THREE.SkinnedMesh).isSkinnedMesh) return;
      if (!force && SKIP_MESH_RE.test(m.name || "") && !m.userData.collider) return;
      // Skip tiny junk
      if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
      const bb = m.geometry.boundingBox;
      if (bb) {
        const s = new THREE.Vector3();
        bb.getSize(s);
        const max = Math.max(s.x, s.y, s.z);
        if (!force && max < 0.08) return;
      }
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      if (!(m.geometry as any).boundsTree) {
        try {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (m.geometry as any).computeBoundsTree();
        } catch {
          return;
        }
      }
      if (!m.userData.surface) {
        m.userData.surface = tagFromName(m.name || root.name || "walk");
      }
      this.meshes.push(m);
    });
  }

  /**
   * Highest surface under (x,z). `fromY` = start slightly above feet/hips.
   */
  groundY(x: number, z: number, fromY = 2): number | null {
    const hit = this.groundHit(x, z, fromY);
    return hit ? hit.y : null;
  }

  groundHit(x: number, z: number, fromY = 2): GroundHit | null {
    if (this.disposed || this.meshes.length === 0) return null;
    const startY = fromY + 4;
    _origin.set(x, startY, z);
    this.raycaster.set(_origin, _down);
    this.raycaster.far = startY + 8;
    const hits = this.raycaster.intersectObjects(this.meshes, false);
    if (!hits.length) return null;
    const h = hits[0]!;
    // Prefer walkable surfaces over pure props when close in Y
    let best = h;
    for (let i = 0; i < Math.min(hits.length, 6); i++) {
      const cand = hits[i]!;
      const tag = readSurfaceTag(cand.object);
      if (tag === "walk" || tag === "stairs" || tag === "crow" || tag === "helm") {
        best = cand;
        break;
      }
    }
    const normal = best.face
      ? best.face.normal
          .clone()
          .transformDirection(best.object.matrixWorld)
          .normalize()
      : new THREE.Vector3(0, 1, 0);
    return {
      y: best.point.y,
      point: best.point.clone(),
      normal,
      surface: readSurfaceTag(best.object),
      object: best.object,
    };
  }

  /**
   * FootIkRig GroundRay adapter: (x,y,z) → ground height under sample.
   * y is the current foot/sample height used as ray origin offset.
   */
  makeGroundRay(): (x: number, y: number, z: number) => number | null {
    return (x, y, z) => this.groundY(x, z, y + 0.15);
  }

  /** Horizontal wall probe (block props / rails). */
  wallHit(
    x: number,
    y: number,
    z: number,
    dirX: number,
    dirZ: number,
    maxDist = 0.55,
  ): number | null {
    const len = Math.hypot(dirX, dirZ);
    if (len < 1e-5) return null;
    _flat.set(dirX / len, 0, dirZ / len);
    _origin.set(x, y + 0.9, z);
    this.raycaster.set(_origin, _flat);
    this.raycaster.far = maxDist;
    const hits = this.raycaster.intersectObjects(this.meshes, false);
    if (!hits.length) return null;
    return hits[0]!.distance;
  }

  dispose(): void {
    this.disposed = true;
    for (const m of this.meshes) {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (m.geometry as any).disposeBoundsTree?.();
      } catch {
        /* */
      }
    }
    this.meshes.length = 0;
    this.helperRoot.clear();
  }
}
