// ── Graphics-free obstacle-course harness ─────────────────────────────────────
//
// The obstacle course renders with WebGL and there is no GPU in the build sandbox,
// so the 3D scene itself can't run here. This harness instead exercises the *math*
// and *data* the traversal + collision + navmesh systems depend on, with plain
// assertions and NO R3F / WebGL:
//
//   • traversalMath.ts — vault arc, easing, AABB containment, volume lookup,
//                        segment projection, monkey-bar axis + alternating grips.
//   • collisionMath.ts — wall-slide projection, vertical resolve (ground snap /
//                        step-up / gravity fall), probe ray angles.
//   • collision.ts     — the REAL CollisionWorld against a tiny box-mesh BVH
//                        (CPU raycasting is GPU-free): ground height, headroom,
//                        and wall-blocked horizontal moves.
//   • navmesh.ts       — buildNavGrid from a synthetic sampler: walkable counting,
//                        headroom gating, and largest-connected-component pruning.
//
// IMPORTANT: this validates the numbers only. The on-screen course, the IK hands,
// and the feel of the moves still need a real GPU browser to verify.
//
// Run with: pnpm --filter @workspace/arpg-game run test:course
// (also wired into the root `pnpm run validate`). Exits non-zero on any failure.

import * as THREE from "three";
import {
  aabbContains,
  aabbContainsXZ,
  barPointAt,
  clamp01,
  easeInOut,
  findVolumeAt,
  monkeyBarAxis,
  monkeyBarHandTargets,
  projectOnSegment,
  vaultLift,
  yawForward,
  type InteractionVolume,
} from "./traversalMath";
import {
  deadzone,
  decayToZero,
  probeAngles,
  recenterStep,
  resolveVertical,
  slideAlongWall,
} from "./collisionMath";
import { buildNavGrid, type NavSample } from "./navmesh";
import { CollisionWorld } from "./collision";
import { createTapState, moveDir, registerTap } from "../../controller/tpsMath";
import {
  plateHitScore,
  popupHitScore,
  rayAabbT,
  resolveShot,
  streakMultiplier,
  ZONE_POINTS,
  type TargetSpec,
} from "../../controller/aimMath";
import { targetAabbAt, targetCenterAt, type TargetDef } from "../shooting";
import {
  spreadDir,
  recoilKick,
  stepProjectile,
  BASE_RECOIL_PITCH,
  BASE_RECOIL_WEAPON,
} from "../../controller/ballistics";

let failures = 0;
let checks = 0;

function ok(cond: boolean, msg: string): void {
  checks++;
  if (!cond) {
    failures++;
    console.error(`  ✗ ${msg}`);
  }
}

function near(a: number, b: number, eps: number, msg: string): void {
  ok(Math.abs(a - b) <= eps, `${msg} (got ${a}, want ≈${b} ±${eps})`);
}

function section(name: string): void {
  console.log(`\n• ${name}`);
}

// ── traversalMath ─────────────────────────────────────────────────────────────
section("traversalMath");
{
  ok(clamp01(-1) === 0 && clamp01(2) === 1 && clamp01(0.3) === 0.3, "clamp01 bounds");
  near(easeInOut(0), 0, 1e-9, "easeInOut(0)=0");
  near(easeInOut(1), 1, 1e-9, "easeInOut(1)=1");
  near(easeInOut(0.5), 0.5, 1e-9, "easeInOut(0.5)=0.5");
  ok(easeInOut(0.25) < 0.25, "easeInOut accelerates from rest");

  // vault arc: 0 at both ends, peak at midpoint.
  near(vaultLift(0, 2), 0, 1e-9, "vaultLift start=0");
  near(vaultLift(1, 2), 0, 1e-9, "vaultLift end=0");
  near(vaultLift(0.5, 2), 2, 1e-9, "vaultLift mid=peak");
  ok(vaultLift(0.5, 2) >= vaultLift(0.25, 2), "vaultLift peaks in the middle");

  // yawForward: yaw 0 → +Z, yaw 90° → +X.
  const f0 = yawForward(0);
  near(f0.x, 0, 1e-9, "yawForward(0).x");
  near(f0.z, 1, 1e-9, "yawForward(0).z");
  const f90 = yawForward(Math.PI / 2);
  near(f90.x, 1, 1e-9, "yawForward(90).x");
  near(f90.z, 0, 1e-9, "yawForward(90).z");

  // ── moveDir: camera-relative basis from the USER's screen vantage ──────────
  // At yaw 0 the follow camera sits behind looking +Z, so: W → into screen (+Z),
  // S → toward camera (-Z), E/D → screen-right (-X), Q/A → screen-left (+X).
  {
    const w = moveDir(0, 1, 0);
    near(w.x, 0, 1e-12, "W into screen at yaw 0 (x)");
    near(w.z, 1, 1e-12, "W into screen at yaw 0 (z=+Z)");
    const s = moveDir(0, -1, 0);
    near(s.z, -1, 1e-12, "S toward camera at yaw 0 (z=-Z)");
    const e = moveDir(1, 0, 0);
    near(e.x, -1, 1e-12, "E strafes screen-right at yaw 0 (x=-X)");
    near(e.z, 0, 1e-12, "E strafe has no forward component at yaw 0");
    const q = moveDir(-1, 0, 0);
    near(q.x, 1, 1e-12, "Q strafes screen-left at yaw 0 (x=+X)");
    ok(e.x === -q.x && e.z === -q.z, "Q and E are opposite strafe axes");
    // A/D remain aliases for Q/E.
    const d = moveDir(1, 0, 0);
    const a = moveDir(-1, 0, 0);
    ok(d.x === e.x && a.x === q.x, "A/D alias Q/E strafe axes");
    // Pure Y-rotation: magnitude is preserved as yaw changes.
    const dq = moveDir(1, 0, Math.PI / 2);
    near(Math.hypot(dq.x, dq.z), 1, 1e-12, "moveDir preserves magnitude under yaw");
  }

  // ── registerTap: single Q/E strafes, double-tap dodges ────────────────────
  {
    const t = createTapState();
    ok(registerTap(t, 1, 0, 280) === false, "single E tap does not dodge (strafe)");
    ok(registerTap(t, 1, 200, 280) === true, "double E tap within window dodges");
    ok(registerTap(t, 1, 400, 280) === false, "3rd quick tap starts a fresh single");
    ok(registerTap(t, -1, 450, 280) === false, "switching to A resets to single");
    const t2 = createTapState();
    registerTap(t2, 1, 0, 280);
    ok(registerTap(t2, 1, 500, 280) === false, "second tap outside window stays single");
    // A reset (blur/detach clears tap state) must drop the pending first tap, so a
    // tap before and after a reset can't pair into a spurious dodge.
    const t3 = createTapState();
    registerTap(t3, 1, 0, 280);
    t3.lastDir = 0;
    t3.lastTime = -Infinity; // mirrors resetInput() clearing the tracker
    ok(registerTap(t3, 1, 100, 280) === false, "tap after reset does not pair with pre-reset tap");
  }

  const vol: InteractionVolume = {
    id: "t",
    kind: "vault",
    pos: [0, 1, 0],
    size: [2, 2, 2],
    yawDeg: 0,
  };
  ok(aabbContains(vol, 0, 1, 0), "aabbContains center");
  ok(aabbContains(vol, 0.9, 1.9, 0.9), "aabbContains inside corner");
  ok(!aabbContains(vol, 1.1, 1, 0), "aabbContains rejects outside X");
  ok(!aabbContains(vol, 0, 2.1, 0), "aabbContains rejects outside Y");
  ok(aabbContainsXZ(vol, 0.9, -0.9) && !aabbContainsXZ(vol, 1.2, 0), "aabbContainsXZ ignores Y");

  const volumes: InteractionVolume[] = [
    vol,
    { id: "c", kind: "crawl", pos: [5, 0.4, 0], size: [2, 0.8, 2], yawDeg: 0 },
  ];
  ok(findVolumeAt(volumes, "vault", 0, 1, 0)?.id === "t", "findVolumeAt matches kind+point");
  ok(findVolumeAt(volumes, "crawl", 0, 1, 0) === null, "findVolumeAt rejects wrong kind at point");
  ok(findVolumeAt(volumes, "crawl", 5, 0.4, 0)?.id === "c", "findVolumeAt finds crawl");

  // segment projection clamps to [0,1].
  near(projectOnSegment(0, 0, 0, 0, 10, 0), 0, 1e-9, "projectOnSegment at A");
  near(projectOnSegment(10, 0, 0, 0, 10, 0), 1, 1e-9, "projectOnSegment at B");
  near(projectOnSegment(5, 0, 0, 0, 10, 0), 0.5, 1e-9, "projectOnSegment mid");
  near(projectOnSegment(-5, 0, 0, 0, 10, 0), 0, 1e-9, "projectOnSegment clamps before A");
  near(projectOnSegment(99, 0, 0, 0, 10, 0), 1, 1e-9, "projectOnSegment clamps past B");

  // monkey bars along +Z (yaw 0), length = size.z = 4, at top of box.
  const bars: InteractionVolume = {
    id: "b",
    kind: "monkeybars",
    pos: [0, 2, 0],
    size: [1, 0.5, 4],
    yawDeg: 0,
  };
  const axis = monkeyBarAxis(bars);
  near(axis.y, 2.25, 1e-9, "monkeyBarAxis top height");
  near(axis.az, -2, 1e-9, "monkeyBarAxis A at -half depth");
  near(axis.bz, 2, 1e-9, "monkeyBarAxis B at +half depth");
  const mid = barPointAt(axis, 0.5);
  near(mid.z, 0, 1e-9, "barPointAt mid = center");
  near(mid.y, 2.25, 1e-9, "barPointAt keeps bar height");

  // alternating grips: opposite hands straddle the body; lead flips with phase.
  const gA = monkeyBarHandTargets(axis, 0.5, 0.0, 0.4);
  ok(gA.right.z > gA.left.z, "phase<0.5 → right hand leads (+Z)");
  const gB = monkeyBarHandTargets(axis, 0.5, 0.6, 0.4);
  ok(gB.left.z > gB.right.z, "phase≥0.5 → left hand leads (+Z)");
  // grips never run past the bar ends.
  const gEnd = monkeyBarHandTargets(axis, 1.0, 0.0, 0.4);
  ok(gEnd.right.z <= axis.bz + 1e-9 && gEnd.left.z <= axis.bz + 1e-9, "grips clamp to bar end");
}

// ── collisionMath ─────────────────────────────────────────────────────────────
section("collisionMath");
{
  // wall facing -Z (normal +Z) blocks a move into +... actually moving toward it.
  // Wall normal points +X; moving in -X (into wall) should lose all -X component.
  const intoWall = slideAlongWall(-1, 0, 1, 0);
  near(intoWall.dx, 0, 1e-9, "slide removes into-wall component");
  near(intoWall.dz, 0, 1e-9, "slide keeps zero parallel");
  // diagonal into a +X wall keeps the Z component, drops the -X push.
  const diag = slideAlongWall(-1, 1, 1, 0);
  near(diag.dx, 0, 1e-9, "diagonal slide drops -X");
  near(diag.dz, 1, 1e-9, "diagonal slide keeps +Z");
  // moving away from the wall is untouched.
  const away = slideAlongWall(1, 0, 1, 0);
  near(away.dx, 1, 1e-9, "moving away unaffected");
  // degenerate normal returns the move unchanged.
  const noN = slideAlongWall(0.5, -0.5, 0, 0);
  ok(noN.dx === 0.5 && noN.dz === -0.5, "zero normal → unchanged");

  // vertical: snap up onto ground within stepUp while grounded.
  const onGround = resolveVertical(1.2, 0, 1.0, 1 / 60, -20, 0.5);
  ok(onGround.grounded && Math.abs(onGround.y - 1.0) < 1e-9, "snap to ground within stepUp");
  // falling toward ground lands exactly on it.
  const land = resolveVertical(1.05, -5, 1.0, 1 / 60, -20, 0.5);
  ok(land.grounded && Math.abs(land.y - 1.0) < 1e-9 && land.velY === 0, "fall lands on ground");
  // ascending (jumping) does NOT snap down/up — keeps rising, stays airborne.
  const rising = resolveVertical(1.0, 5, 1.0, 1 / 60, -20, 0.5);
  ok(!rising.grounded && rising.y > 1.0, "ascending clears ground (no snap)");
  // high in the air just integrates gravity.
  const air = resolveVertical(10, 0, 0, 1 / 60, -20, 0.5);
  ok(!air.grounded && air.velY < 0 && air.y < 10, "airborne accumulates gravity");

  // probe angles: N evenly spaced, starting at 0.
  const pa = probeAngles(4);
  ok(pa.length === 4 && pa[0] === 0, "probeAngles count + start");
  near(pa[1], Math.PI / 2, 1e-9, "probeAngles even spacing");
  ok(probeAngles(0).length === 1, "probeAngles floors at 1");

  // recenterStep: a single step moves PART of the way toward cancelling the
  // residual; with c already applied the residual = intrinsic + c, so the
  // offset converges to -intrinsic (feet midpoint → origin).
  {
    const dt = 1 / 60;
    const k = 12;
    const intrinsic = 0.4; // body authored 0.4 off-center
    let c = 0;
    let residual = intrinsic + c;
    const c1 = recenterStep(c, residual, dt, k);
    ok(c1 < 0 && c1 > -intrinsic, "recenterStep eases toward -intrinsic (partial)");
    // iterate to the fixed point.
    for (let i = 0; i < 600; i++) {
      residual = intrinsic + c;
      c = recenterStep(c, residual, dt, k);
    }
    near(c, -intrinsic, 1e-3, "recenterStep converges to -intrinsic");
    near(intrinsic + c, 0, 1e-3, "feet midpoint settles on the ring origin");
  }
  // a zero residual leaves a centered offset unchanged.
  near(recenterStep(0, 0, 1 / 60, 12), 0, 1e-12, "recenterStep no-op when centered");

  // deadzone: small offsets (a stance's natural hip lean) pass through as 0 so
  // the recenter never drags the planted feet; only the amount past dz leaks.
  const dz = 0.18;
  near(deadzone(0.1, dz), 0, 1e-12, "deadzone ignores a small (in-band) lean");
  near(deadzone(dz, dz), 0, 1e-12, "deadzone is 0 at the edge");
  near(deadzone(0.3, dz), 0.3 - dz, 1e-12, "deadzone leaks only the amount past dz");
  near(deadzone(-0.3, dz), -(0.3 - dz), 1e-12, "deadzone preserves sign");
  // a fully in-band lean produces no recenter motion (feet stay planted).
  near(
    recenterStep(0, deadzone(0.12, dz), 1 / 60, 12),
    0,
    1e-12,
    "recenterStep holds when the lean is inside the deadzone",
  );

  // decayToZero: shrinks magnitude, never flips sign, and converges to 0.
  {
    const d1 = decayToZero(0.5, 1 / 60, 12);
    ok(d1 > 0 && d1 < 0.5, "decayToZero shrinks toward zero");
    let v = -0.3;
    for (let i = 0; i < 600; i++) v = decayToZero(v, 1 / 60, 12);
    near(v, 0, 1e-3, "decayToZero converges to zero");
  }
}

// ── collision.ts (real BVH against a box) ─────────────────────────────────────
section("collision.ts CollisionWorld (box BVH)");
{
  // A 4×1×4 slab centered at y=1 (top surface at y=1.5), plus a tall thin wall at x=3.
  const root = new THREE.Group();

  const slab = new THREE.Mesh(new THREE.BoxGeometry(4, 1, 4));
  slab.position.set(0, 1, 0);
  root.add(slab);

  const wall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4, 4));
  wall.position.set(3, 2, 0);
  root.add(wall);

  root.updateWorldMatrix(true, true);
  const world = new CollisionWorld(root);

  ok(world.meshes.length === 2, "CollisionWorld collected both meshes");

  // ground height over the slab top.
  const gy = world.groundY(0, 0, 5);
  ok(gy !== null && Math.abs((gy as number) - 1.5) < 1e-4, "groundY hits slab top (1.5)");

  // off the slab → no hit → null (caller uses flat plane).
  ok(world.groundY(20, 20, 5) === null, "groundY off-geometry returns null");

  // headroom above the slab top is open (no ceiling) → Infinity.
  ok(world.headroom(0, 0, 1.5) === Infinity, "headroom open above slab");

  // a horizontal move from inside, straight toward the +X wall, is blocked/zeroed
  // (head-on into a flat wall cancels).
  const blocked = world.moveHorizontal(2.4, 2, 0, 1.0, 0, 0.35);
  ok(Math.abs(blocked.dx) < 1e-6 && Math.abs(blocked.dz) < 1e-6, "head-on into wall cancels move");

  // a move parallel to the wall (along Z) near it is preserved.
  const parallel = world.moveHorizontal(2.0, 2, 0, 0, 0.5, 0.35);
  ok(Math.abs(parallel.dz - 0.5) < 1e-6, "parallel move along wall preserved");

  // a move in open space (away from any geometry) is untouched.
  const free = world.moveHorizontal(-10, 2, -10, 0.3, 0.3, 0.35);
  ok(Math.abs(free.dx - 0.3) < 1e-6 && Math.abs(free.dz - 0.3) < 1e-6, "free move untouched");

  world.dispose();
}

// ── navmesh.ts (synthetic sampler) ────────────────────────────────────────────
section("navmesh");
{
  // A 10×10 m area. Walkable floor at y=0 with full headroom everywhere EXCEPT a
  // low-ceiling strip (headroom 1.0 < 1.7 min) at x<2, and a disconnected raised
  // island far away that the flood-fill should prune.
  const sample = (x: number, z: number): NavSample => {
    // disconnected island: high ground at the far +X,+Z corner.
    if (x > 8 && z > 8) return { groundY: 5, headroom: Infinity };
    // low ceiling strip near the -X edge.
    if (x < 2) return { groundY: 0, headroom: 1.0 };
    // void hole in the middle.
    if (x > 4 && x < 5 && z > 4 && z < 5) return { groundY: null, headroom: Infinity };
    return { groundY: 0, headroom: Infinity };
  };

  const grid = buildNavGrid({
    minX: 0,
    maxX: 10,
    minZ: 0,
    maxZ: 10,
    cell: 1,
    sample,
    minHeadroom: 1.7,
    maxStep: 0.6,
  });

  ok(grid.cols === 10 && grid.rows === 10, "navgrid dimensions");
  ok(grid.walkableCount > 0, "navgrid has walkable cells");
  ok(grid.walkableCount < grid.cols * grid.rows, "navgrid blocks some cells");

  // The far island differs in height by 5 (> maxStep) from the main floor, so the
  // largest-component prune must drop it.
  const islandWalkable = grid.walkable.reduce((acc, w, i) => {
    const c = i % grid.cols;
    const r = (i - c) / grid.cols;
    const cx = grid.originX + (c + 0.5) * grid.cell;
    const cz = grid.originZ + (r + 0.5) * grid.cell;
    return acc + (w && cx > 8 && cz > 8 ? 1 : 0);
  }, 0);
  ok(islandWalkable === 0, "disconnected raised island pruned");

  // The low-ceiling strip (x<2, headroom 1.0 < 1.7) must be blocked.
  const lowCeil = grid.walkable.reduce((acc, w, i) => {
    const c = i % grid.cols;
    const cx = grid.originX + (c + 0.5) * grid.cell;
    return acc + (w && cx < 2 ? 1 : 0);
  }, 0);
  ok(lowCeil === 0, "low-headroom strip blocked");

  // Raising the headroom requirement to 0 should now ADMIT the low strip (but it
  // is connected to the main floor, so count grows).
  const grid2 = buildNavGrid({
    minX: 0,
    maxX: 10,
    minZ: 0,
    maxZ: 10,
    cell: 1,
    sample,
    minHeadroom: 0.5,
    maxStep: 0.6,
  });
  ok(grid2.walkableCount > grid.walkableCount, "lowering headroom admits more cells");
}

// ── aimMath (shooting-range hitscan) ─────────────────────────────────────────
section("aimMath");
{
  // rayAabbT: a unit box centered at origin, ray from −Z shooting toward +Z.
  const min = { x: -0.5, y: -0.5, z: -0.5 };
  const max = { x: 0.5, y: 0.5, z: 0.5 };
  const tEnter = rayAabbT({ x: 0, y: 0, z: -5 }, { x: 0, y: 0, z: 1 }, min, max);
  near(tEnter ?? -1, 4.5, 1e-9, "rayAabbT enters the near face at t=4.5");

  // Ray pointing away from the box never hits.
  ok(
    rayAabbT({ x: 0, y: 0, z: -5 }, { x: 0, y: 0, z: -1 }, min, max) === null,
    "rayAabbT misses when pointing away",
  );

  // Ray that passes beside the box misses.
  ok(
    rayAabbT({ x: 5, y: 0, z: -5 }, { x: 0, y: 0, z: 1 }, min, max) === null,
    "rayAabbT misses when offset past the slab",
  );

  // resolveShot: a target floating above the floor is struck before the ground.
  const targets: TargetSpec[] = [
    { id: "near", min: { x: -1, y: 0.5, z: -11 }, max: { x: 1, y: 2.5, z: -9 } },
    { id: "far", min: { x: -1, y: 0.5, z: -21 }, max: { x: 1, y: 2.5, z: -19 } },
  ];
  const eye = { x: 0, y: 1.5, z: 0 };
  const fwd = { x: 0, y: 0, z: -1 };
  const hit = resolveShot(eye, fwd, 0, targets);
  ok(hit.kind === "target" && hit.targetId === "near", "resolveShot picks the nearest target");
  near(hit.dist, 9, 1e-9, "resolveShot returns the near-face distance");

  // A downward shot meets the floor before any target → ground hit.
  const down = resolveShot(eye, { x: 0, y: -1, z: 0 }, 0, targets);
  ok(down.kind === "ground" && down.targetId === null, "resolveShot reads a low shot as ground");

  // Skipping a knocked-down popup: passing only the standing target leaves the
  // far one (or ground/miss) as the result — a down target is simply absent.
  const onlyFar = resolveShot(eye, fwd, 0, [targets[1]]);
  ok(onlyFar.kind === "target" && onlyFar.targetId === "far", "excluded targets are not hit");

  // Nothing in range + horizon-level shot → clean miss placed down-range.
  const miss = resolveShot(eye, fwd, 0, [], 120);
  ok(miss.kind === "miss" && miss.dist === 120, "resolveShot misses cleanly with no targets");
}

// ── Hit-zone scoring + streak multiplier ─────────────────────────────────────
section("scoring");
{
  // Pop-up board: center at (0, 0.85, -7), half [0.45, 0.75, 0.14].
  const pCenter = { x: 0, y: 0.85, z: -7 };
  const pHalf = { x: 0.45, y: 0.75, z: 0.14 };
  // High in the silhouette → head bonus (dy ≥ 0.75 * 0.8 = 0.6).
  const headShot = popupHitScore({ x: 0, y: 0.85 + 0.65, z: -7 }, pCenter, pHalf);
  ok(headShot.zone === "head" && headShot.base === ZONE_POINTS.head, "popup head bonus");
  // Dead center → chest dot bonus.
  const dot = popupHitScore({ x: 0.05, y: 0.9, z: -7 }, pCenter, pHalf);
  ok(dot.zone === "center" && dot.base === ZONE_POINTS.center, "popup center dot");
  // Lower-side torso → plain body.
  const body = popupHitScore({ x: 0.35, y: 0.5, z: -7 }, pCenter, pHalf);
  ok(body.zone === "body" && body.base === ZONE_POINTS.body, "popup body");

  // Static plate: center at (0, 1.5, -11), half [0.62, 0.62, 0.14].
  const plCenter = { x: 0, y: 1.5, z: -11 };
  const plHalf = { x: 0.62, y: 0.62, z: 0.14 };
  const bull = plateHitScore({ x: 0.05, y: 1.52, z: -11 }, plCenter, plHalf);
  ok(bull.zone === "bull" && bull.base === ZONE_POINTS.bull, "plate bullseye");
  const inner = plateHitScore({ x: 0.3, y: 1.5, z: -11 }, plCenter, plHalf);
  ok(inner.zone === "inner" && inner.base === ZONE_POINTS.inner, "plate inner ring");
  const outer = plateHitScore({ x: 0.55, y: 1.5, z: -11 }, plCenter, plHalf);
  ok(outer.zone === "outer" && outer.base === ZONE_POINTS.outer, "plate outer ring");

  // Streak multiplier ramps in steps; resets (1×) when the streak is broken.
  ok(streakMultiplier(0) === 1, "streak 0 → 1×");
  ok(streakMultiplier(3) === 1 && streakMultiplier(4) === 2, "streak 4 → 2×");
  ok(streakMultiplier(8) === 3, "streak 8 → 3×");
  ok(streakMultiplier(12) === 4 && streakMultiplier(99) === 4, "streak 12+ caps at 4×");
}

// ── moving targets (slide path → live AABB) ──────────────────────────────────
section("moving targets");
{
  // A static target's center never moves.
  const stat: TargetDef = { id: "s", kind: "static", pos: [1, 2, -5], half: [0.5, 0.5, 0.1] };
  const c0 = targetCenterAt(stat, 0);
  const c9 = targetCenterAt(stat, 9.3);
  ok(c0[0] === 1 && c0[1] === 2 && c0[2] === -5, "static center at t=0");
  ok(c9[0] === 1 && c9[1] === 2 && c9[2] === -5, "static center unchanged over time");

  // A slider on +X: phase 0 → sin starts at 0 (mid), quarter-cycle → +amplitude.
  const slider: TargetDef = {
    id: "m",
    kind: "popup",
    pos: [0, 1, -10],
    half: [0.45, 0.75, 0.14],
    motion: { axis: "x", amplitude: 6, speed: 0.5 },
  };
  near(targetCenterAt(slider, 0)[0], 0, 1e-9, "slider starts at midpoint");
  // speed 0.5 Hz → quarter cycle (peak) at t = 0.5s.
  near(targetCenterAt(slider, 0.5)[0], 6, 1e-9, "slider reaches +amplitude at quarter cycle");
  near(targetCenterAt(slider, 1.5)[0], -6, 1e-9, "slider reaches −amplitude at 3/4 cycle");
  // Y and Z are never touched by an X slider.
  ok(targetCenterAt(slider, 0.37)[1] === 1 && targetCenterAt(slider, 0.37)[2] === -10, "X slider leaves Y/Z fixed");

  // Phase offset shifts the whole wave: phase π → starts at midpoint heading −X.
  const shifted: TargetDef = { ...slider, id: "m2", motion: { axis: "x", amplitude: 6, speed: 0.5, phase: Math.PI } };
  near(targetCenterAt(shifted, 0.5)[0], -6, 1e-9, "phase π flips the swing direction");

  // The hitscan resolver tracks the LIVE box: a shot down a fixed lane hits the
  // slider only when it has slid into the line of fire.
  const eye = { x: 6, y: 1, z: 0 };
  const fwd = { x: 0, y: 0, z: -1 }; // straight down the x=6 lane
  // At the peak (t=0.5) the slider center is x=6 → box spans [5.55,6.45] → HIT.
  const peakBox = targetAabbAt(slider, 0.5);
  const hitNow = resolveShot(eye, fwd, -1, [peakBox], 120);
  ok(hitNow.kind === "target" && hitNow.targetId === "m", "shot hits slider at the lane edge");
  // At the midpoint (t=0) the slider center is x=0 → box nowhere near x=6 → no
  // target hit (the down-range plane catches it as a clean ground/miss instead).
  const midBox = targetAabbAt(slider, 0);
  const missNow = resolveShot(eye, fwd, -1, [midBox], 120);
  ok(missNow.kind !== "target", "shot down the same lane misses the slider mid-swing");
}

// ── ballistics (spread cones, recoil kicks, projectile arcs) ─────────────────
section("ballistics");
{
  const fwd = { x: 0, y: 0, z: -1 };

  // spreadDeg <= 0 → pin-accurate: the dir is returned unchanged (normalized).
  const exact = spreadDir(fwd, 0, Math.random);
  near(exact.x, 0, 1e-9, "spreadDir(0°) keeps x");
  near(exact.z, -1, 1e-9, "spreadDir(0°) keeps z");

  // Any scattered pellet must stay INSIDE the cone: dot(result, fwd) >= cos(max).
  const maxDeg = 6;
  const cosMax = Math.cos((maxDeg * Math.PI) / 180);
  let worstDot = 1;
  let allUnit = true;
  // Deterministic RNG sweep across the cap disk + azimuth.
  const seq = [0, 0.25, 0.5, 0.75, 0.999];
  for (const u of seq) {
    for (const a of seq) {
      let i = 0;
      const rng = () => (i++ === 0 ? u : a);
      const d = spreadDir(fwd, maxDeg, rng);
      const dot = d.x * fwd.x + d.y * fwd.y + d.z * fwd.z;
      if (dot < worstDot) worstDot = dot;
      if (Math.abs(Math.hypot(d.x, d.y, d.z) - 1) > 1e-6) allUnit = false;
    }
  }
  ok(worstDot >= cosMax - 1e-9, "spreadDir stays within the cone half-angle");
  ok(allUnit, "spreadDir always returns a unit vector");

  // recoilKick scales linearly with recoilScale; pitch is always an upward climb.
  const k1 = recoilKick(1, () => 0.5); // yaw jitter = 0 at rng 0.5
  near(k1.pitch, BASE_RECOIL_PITCH, 1e-12, "recoilKick(1) pitch = base");
  near(k1.weapon, BASE_RECOIL_WEAPON, 1e-12, "recoilKick(1) weapon = base");
  near(k1.yaw, 0, 1e-12, "recoilKick yaw centered at rng 0.5");
  const k2 = recoilKick(2.4, () => 0.5);
  near(k2.pitch, BASE_RECOIL_PITCH * 2.4, 1e-12, "recoilKick scales pitch linearly");
  ok(k2.pitch > k1.pitch, "heavier weapon kicks harder");
  // yaw jitter is symmetric: rng 0 → −max, rng 1 → +max.
  const kLeft = recoilKick(1, () => 0);
  const kRight = recoilKick(1, () => 1);
  ok(kLeft.yaw < 0 && kRight.yaw > 0, "recoil yaw jitter is signed/symmetric");
  // a zero/negative scale yields no kick.
  const k0 = recoilKick(-1, () => 0.5);
  ok(k0.pitch === 0 && k0.weapon === 0, "recoilKick clamps scale at 0");

  // stepProjectile: a flat-fired round drops under gravity and gains downward vel.
  let st = { pos: { x: 0, y: 10, z: 0 }, vel: { x: 0, y: 0, z: -30 } };
  const before = st.pos.y;
  st = stepProjectile(st, 1 / 60, -16);
  ok(st.pos.y < before, "stepProjectile drops the round under gravity");
  ok(st.vel.y < 0, "stepProjectile accumulates downward velocity");
  near(st.pos.z, -0.5, 1e-9, "stepProjectile advances along travel axis");
  // horizontal velocity is untouched by gravity.
  near(st.vel.x, 0, 1e-12, "stepProjectile leaves X velocity unchanged");
  // a stronger gravity drops faster over the same step.
  const soft = stepProjectile({ pos: { x: 0, y: 10, z: 0 }, vel: { x: 0, y: 0, z: 0 } }, 1 / 60, -9);
  const hard = stepProjectile({ pos: { x: 0, y: 10, z: 0 }, vel: { x: 0, y: 0, z: 0 } }, 1 / 60, -16);
  ok(hard.pos.y < soft.pos.y, "stronger gravity drops harder (bow vs rpg)");
}

// ── summary ───────────────────────────────────────────────────────────────────
console.log(`\n${failures === 0 ? "✓ PASS" : "✗ FAIL"} — ${checks - failures}/${checks} checks passed`);
if (failures > 0) process.exit(1);
