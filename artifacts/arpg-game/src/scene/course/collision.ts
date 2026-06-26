// ── CollisionWorld: raycast/probe collision against the loaded course ────────
//
// arpg-game has NO physics engine — movement is a hand-rolled kinematic
// controller. Rather than bolt on Rapier, collision against the obstacle-course
// GLB is done with accelerated raycasts (three-mesh-bvh): a downward ray finds
// the ground height under the player; short horizontal probes detect walls so the
// controller can slide along them. CPU raycasting is GPU-free, so this is fully
// verifiable in the headless harness (build a box BVH, assert ground/wall hits).

import * as THREE from "three";
import {
  acceleratedRaycast,
  computeBoundsTree,
  disposeBoundsTree,
} from "three-mesh-bvh";
import { slideAlongWall } from "./collisionMath";

// Patch THREE once so meshes with a boundsTree use the BVH-accelerated raycast.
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

const RAY_TOP = 1000; // start downward ground rays this far above the query point
const _down = new THREE.Vector3(0, -1, 0);
const _up = new THREE.Vector3(0, 1, 0);
const _origin = new THREE.Vector3();
const _flat = new THREE.Vector3();
const _camDir = new THREE.Vector3();

export class CollisionWorld {
  private raycaster = new THREE.Raycaster();
  /** Solid meshes (BVH built) the rays test against. */
  readonly meshes: THREE.Mesh[];

  constructor(root: THREE.Object3D) {
    installBvh();
    this.raycaster.firstHitOnly = true;
    const meshes: THREE.Mesh[] = [];
    root.updateWorldMatrix(true, true);
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && m.geometry) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        if (!(m.geometry as any).boundsTree) (m.geometry as any).computeBoundsTree();
        meshes.push(m);
      }
    });
    this.meshes = meshes;
  }

  /** Highest surface height under (x,z), searching downward from `fromY`+top.
   * Returns null when no geometry is hit (the caller falls back to the base
   * plane). */
  groundY(x: number, z: number, fromY = 0): number | null {
    _origin.set(x, fromY + RAY_TOP, z);
    this.raycaster.set(_origin, _down);
    this.raycaster.far = RAY_TOP * 2;
    const hits = this.raycaster.intersectObjects(this.meshes, false);
    if (hits.length === 0) return null;
    return hits[0].point.y;
  }

  /**
   * Camera-collision cast: from the look target `from` toward the desired camera
   * position `to`, return the largest safe distance (≤ the full gap) the camera
   * can sit at without the course geometry clipping between it and the player. A
   * small `skin` keeps the lens off the wall. Returns the full distance when the
   * line of sight is clear.
   */
  cameraCast(from: THREE.Vector3, to: THREE.Vector3, skin = 0.2): number {
    _camDir.subVectors(to, from);
    const full = _camDir.length();
    if (full < 1e-5) return full;
    _camDir.multiplyScalar(1 / full);
    this.raycaster.set(from, _camDir);
    this.raycaster.far = full;
    const hits = this.raycaster.intersectObjects(this.meshes, false);
    if (hits.length === 0) return full;
    return Math.max(0, hits[0].distance - skin);
  }

  /** Vertical clearance above the ground at (x,z): distance from `groundY` up to
   * the next ceiling, or Infinity if open. */
  headroom(x: number, z: number, groundY: number): number {
    _origin.set(x, groundY + 0.05, z);
    this.raycaster.set(_origin, _up);
    this.raycaster.far = 100;
    const hits = this.raycaster.intersectObjects(this.meshes, false);
    if (hits.length === 0) return Infinity;
    return hits[0].point.y - groundY;
  }

  /** Distance to the nearest wall along (dx,dz) from a point at body-center
   * height, or null if clear within `maxDist`. Also returns the hit normal. */
  private probe(
    x: number,
    y: number,
    z: number,
    dx: number,
    dz: number,
    maxDist: number,
  ): { dist: number; nx: number; nz: number } | null {
    const len = Math.hypot(dx, dz);
    if (len < 1e-6) return null;
    _origin.set(x, y, z);
    _flat.set(dx / len, 0, dz / len);
    this.raycaster.set(_origin, _flat);
    this.raycaster.far = maxDist;
    const hits = this.raycaster.intersectObjects(this.meshes, false);
    if (hits.length === 0) return null;
    const h = hits[0];
    let nx = 0;
    let nz = 1;
    if (h.face && h.object) {
      // Transform the face normal into world space (ignore Y for wall sliding).
      const nm = new THREE.Matrix3().getNormalMatrix(h.object.matrixWorld);
      const n = h.face.normal.clone().applyMatrix3(nm).normalize();
      nx = n.x;
      nz = n.z;
    }
    return { dist: h.distance, nx, nz };
  }

  /**
   * Resolve a desired horizontal move at body-center height `y`. If a wall is hit
   * within `radius` along the move direction, the move is projected to slide
   * along the wall (and re-tested once). Returns the allowed (dx,dz).
   */
  moveHorizontal(
    x: number,
    y: number,
    z: number,
    dx: number,
    dz: number,
    radius: number,
  ): { dx: number; dz: number } {
    let mvx = dx;
    let mvz = dz;
    const moveLen = Math.hypot(mvx, mvz);
    if (moveLen < 1e-6) return { dx: 0, dz: 0 };
    const hit = this.probe(x, y, z, mvx, mvz, moveLen + radius);
    if (!hit) return { dx: mvx, dz: mvz };
    const slid = slideAlongWall(mvx, mvz, hit.nx, hit.nz);
    mvx = slid.dx;
    mvz = slid.dz;
    // Re-test the slid vector; if still blocked head-on, cancel that axis.
    const slidLen = Math.hypot(mvx, mvz);
    if (slidLen > 1e-6) {
      const hit2 = this.probe(x, y, z, mvx, mvz, slidLen + radius);
      if (hit2 && hit2.dist < radius * 0.5) return { dx: 0, dz: 0 };
    }
    return { dx: mvx, dz: mvz };
  }

  dispose(): void {
    for (const m of this.meshes) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const g = m.geometry as any;
      if (g.boundsTree && g.disposeBoundsTree) g.disposeBoundsTree();
    }
  }
}
