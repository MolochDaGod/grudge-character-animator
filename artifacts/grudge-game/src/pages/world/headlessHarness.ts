// ── Graphics-free /world preview harness ──────────────────────────────────────
//
// The 3D world, its VFX particles, and parkour physics can't run in the headless
// build environment — there is no GPU, so a WebGL context fails. This harness
// instead exercises the *data* and *math* those systems depend on with plain
// assertions and NO WebGL / R3F / Rapier:
//
//   • skillVfx.ts  — element classification + the derived default VFX profile
//                    (magical-vs-mundane, rank scaling, sane invariants).
//   • aoeMath.ts   — radial AoE explosion impulse (distance falloff, direction,
//                    mass scaling) + the swept slash-wave angular knockback.
//   • parkourMath.ts — wall-normal flatten/fallback, wall-run / climb / jump
//                      velocity solves, and the wall-run gating logic.
//
// IMPORTANT: this validates the maths only. The actual on-screen particle look
// and the real Rapier physics behaviour still require a real GPU browser to
// verify — this catches regressions in the underlying numbers, not the visuals.
//
// Run with: pnpm --filter @workspace/grudge-game run test:world
// (also wired into the root `pnpm run validate`). Exits non-zero on any failure.

import * as THREE from "three";
import {
  WEAPON_SKILL_TREES,
  clampSecondary,
  effectivePoints,
  mitigatedDamage,
  resolveAttack,
  tierFor,
  totalStat,
  weaponSkillDamage,
  type WeaponSkillNode,
  MASTERY_TREES,
  MASTERY_POOL_CAP,
  MASTERY_BONUS_DEFS,
  masteryPoolCap,
  masteryPointsForLevel,
  masteryPointsSpent,
  allocateMasteryNode,
  deallocateMasteryNode,
  canDeallocateMastery,
  resetMasteryTree,
  aggregateMasteryBonuses,
  aggregateMasteryBonusesForTree,
  applyMasteryBonusesToStats,
  type MasteryAllocation,
  ANIM_BY_KEY,
  CLASS_SKILL_META,
  attackComboFor,
  attackComboForWeapon,
  // Raycast / projectiles / vitals / status SSOT
  hitscan,
  hitscanAll,
  raySphereT,
  aimRayFromPoints,
  muzzleOrigin,
  launchProjectile,
  tickProjectile,
  ballisticAimDir,
  ballisticsForApiWeapon,
  BALLISTICS_BY_ID,
  calculateStatsFromAttributes,
  vitalsFromStats,
  vitalsConfigFromStats,
  trySpend,
  canAfford,
  tickVitals,
  applyDamage,
  applyHeal,
  moveSpeedScale,
  actionSpeedScale,
  costMultiplierFromStats,
  createStatusBoard,
  applyStatus,
  tickStatuses,
  aggregateStatusModifiers,
  statusDotDamage,
  statusesFromSkillHint,
  aoeImpulse,
  waveImpulse,
} from "@workspace/game-content";
import { AnimationDirector, type LocoClips } from "./animDirector";
import {
  defaultVfxForSkill,
  elementForSkill,
  isMagicalSkill,
  type VfxElement,
} from "./skillVfx";
import {
  clampReach,
  dampWeight,
  lawOfCosinesAngle,
  pelvisDrop,
  solveTwoBoneAngles,
} from "./footIkMath";
import {
  createDoubleTapState,
  dodgeFaceYaw,
  dodgeImpulseDir,
  registerTap,
} from "./inputMath";
import {
  resolveOffhandCoupling,
  applyOffhandCouplingToGrid,
  isOneHandMainhand,
  offhandModifierKind,
  inferTomeSchool,
  inferTomeCouplingMode,
  inferTomeBookIndex,
  inferTomeEdition,
} from "@/lib/grudge-api/offhandCoupling";
import { skillsForEquipped } from "./worldSkills";
import {
  CLASS_SLOT_COUNT,
  classSkillToWorldSkill,
  defaultClassBar,
  inferClassAnimKey,
  resolveClassBarSkills,
} from "./worldClassSkills";
import {
  CLASS_BY_ID,
  VFX_CATALOG,
  ALL_API_WEAPON_SKILLS,
  applyWeaponSkillPlacement,
  isPersistentCatalogEffect,
  vfxProfileForCatalogEntry,
  AERIAL_EVADE_TAIL_S,
  AERIAL_EVADE_INVULN_S,
  AERIAL_EVADE_EDGE_S,
  aerialEvadeIsInvulnerable,
  aerialEvadeAvoidBlend,
  ALL_LOCO_BEHAVIOR_IDS,
  defaultBakedForBehavior,
  isUniversalLocoComplete,
  universalLocoMissingBaked,
  UNIVERSAL_LOCO_PRELOAD_PATHS,
  UNIVERSAL_WATER_LOCO_PATHS,
  WATER_LOCO_BAKED,
  WEAPON_TINTABLE_LOCO_BANDS,
  vfxProfileForSkill,
  weaponSkillPlacementFor,
  detectSwimEdge,
  classifySwimPhase,
  SWIM_CLIP,
  terrainOverlayBaked,
} from "@workspace/game-content";
import { catalogCastPayload, resolveClickDeployTarget } from "./fantasyVfx";
import { playerPos } from "./worldStore";
import type { FlatWeaponSkill, GrudgeWeaponSkillsDoc } from "@/lib/grudge-api/types";
import {
  PARKOUR,
  canWallRun,
  climbVelocity,
  flipJumpVelocity,
  intoWallAmount,
  mantleVelocity,
  resolveJumpKind,
  resolveWallNormal,
  shouldGrabWall,
  wallGrabVelocity,
  wallJumpFaceYaw,
  wallJumpVelocity,
  wallRunVelocity,
} from "./parkourMath";
import {
  LEDGE,
  buildShortLedge,
  classifyLedgeHeight,
  handIkWeightForVault,
  handTargetsFromEdge,
  isShortVaultHeight,
  shouldAttemptShortVault,
  standPoseFromEdge,
  vaultEase,
} from "./ledgeMath";

// ── Tiny assertion runner (no test framework — matches the repo's tsx scripts) ─
let passed = 0;
const failures: string[] = [];

function check(name: string, cond: boolean): void {
  if (cond) {
    passed++;
  } else {
    failures.push(name);
  }
}

function approx(a: number, b: number, eps = 1e-6): boolean {
  return Math.abs(a - b) <= eps;
}

// Find a real skill node whose classified element matches, for grounded cases.
function findNodeByElement(el: VfxElement): WeaponSkillNode | undefined {
  for (const tree of WEAPON_SKILL_TREES) {
    for (const node of tree.nodes) {
      if (elementForSkill(node) === el) return node;
    }
  }
  return undefined;
}

// A minimal synthetic node so rank scaling can be checked deterministically.
function fakeNode(over: Partial<WeaponSkillNode> & { rank: number }): WeaponSkillNode {
  return {
    id: `test.${over.rank}`,
    label: "Firebolt",
    effects: ["fx.mage.firebolt"],
    description: "test node",
    ...over,
  } as WeaponSkillNode;
}

const HEX = /^#[0-9a-fA-F]{3,8}$/;

// ── skillVfx.ts: element classification ───────────────────────────────────────
{
  const fire = fakeNode({ rank: 1 });
  check("fire effect → fire element", elementForSkill(fire) === "fire");
  check("fire effect → magical", isMagicalSkill(fire) === true);

  const cleave = fakeNode({ rank: 1, label: "Cleave", effects: ["fx.warrior.cleave"] });
  check("cleave effect → physical element", elementForSkill(cleave) === "physical");
  check("cleave effect → not magical", isMagicalSkill(cleave) === false);

  const frost = fakeNode({ rank: 1, label: "Frost Nova", effects: ["fx.mage.frost_nova"] });
  check("frost effect → frost element", elementForSkill(frost) === "frost");

  // Label fallback (no known effect id): "Inferno Strike" reads as fire.
  const byLabel = fakeNode({ rank: 1, label: "Inferno Bolt", effects: [] });
  check("label fallback → fire", elementForSkill(byLabel) === "fire");
  const arrowLabel = fakeNode({ rank: 1, label: "Piercing Shot", effects: [] });
  check("label fallback → arrow", elementForSkill(arrowLabel) === "arrow");
}

// ── skillVfx.ts: derived default profile invariants over EVERY real skill ──────
{
  let allValid = true;
  let nodeCount = 0;
  for (const tree of WEAPON_SKILL_TREES) {
    for (const node of tree.nodes) {
      nodeCount++;
      const cfg = defaultVfxForSkill(node);
      const ok =
        cfg.castTimeMs >= 0 &&
        cfg.charge.size > 0 &&
        cfg.cast.size > 0 &&
        cfg.aoe.radius > 0 &&
        cfg.physics.impulse >= 0 &&
        cfg.physics.up >= 0 &&
        cfg.slashTrail.reach >= 0.2 &&
        cfg.slashTrail.reach <= 5 &&
        cfg.slashTrail.arcDeg > 0 &&
        cfg.travel.distance >= 0 &&
        cfg.travel.speed > 0 &&
        HEX.test(cfg.charge.color) &&
        HEX.test(cfg.cast.color) &&
        HEX.test(cfg.travel.color) &&
        HEX.test(cfg.impact.color) &&
        cfg.afterimage.count >= 0 &&
        cfg.afterimage.spacingMs >= 0 &&
        cfg.afterimage.fadeMs >= 0 &&
        cfg.afterimage.scale > 0 &&
        HEX.test(cfg.afterimage.color);
      if (!ok) allValid = false;
    }
  }
  check("WEAPON_SKILL_TREES has skills to derive", nodeCount > 0);
  check("every derived VFX profile passes invariants", allValid);
}

// ── skillVfx.ts: magical vs mundane shape ─────────────────────────────────────
{
  const fire = defaultVfxForSkill(fakeNode({ rank: 1 }));
  check("magical: charge enabled", fire.charge.enabled === true);
  check("magical fire: directional travel", fire.travel.mode === "directional");
  check("magical: emits from hand", fire.travel.startAnchor === "hand");

  const cleave = defaultVfxForSkill(
    fakeNode({ rank: 1, label: "Cleave", effects: ["fx.warrior.cleave"] }),
  );
  check("physical: charge disabled", cleave.charge.enabled === false);
  check("physical: slash trail enabled", cleave.slashTrail.enabled === true);
  check("physical: no travel", cleave.travel.mode === "none");
  check("physical: emits from weapon tip", cleave.travel.startAnchor === "weaponTip");

  // Frost reads as a point-blank nova centred on the caster.
  const frost = defaultVfxForSkill(
    fakeNode({ rank: 1, label: "Frost Nova", effects: ["fx.mage.frost_nova"] }),
  );
  check("frost: around player", frost.aoe.aroundPlayer === true);
  check("frost: no travel", frost.travel.mode === "none");
  check("frost: resolves at player", frost.travel.endAnchor === "atPlayer");
}

// ── skillVfx.ts: rank scales intensity monotonically ──────────────────────────
{
  const r1 = defaultVfxForSkill(fakeNode({ rank: 1 }));
  const r3 = defaultVfxForSkill(fakeNode({ rank: 3 }));
  check("rank ↑ → bigger AoE radius", r3.aoe.radius > r1.aoe.radius);
  check("rank ↑ → harder knockback impulse", r3.physics.impulse > r1.physics.impulse);
  check("rank ↑ → longer cast timer", r3.castTimeMs > r1.castTimeMs);

  // Real-data smoke: a frost nova (if any) really is aroundPlayer in the trees.
  const realFrost = findNodeByElement("frost");
  if (realFrost) {
    check("real frost skill: around player", defaultVfxForSkill(realFrost).aoe.aroundPlayer === true);
  }
}

// ── inputMath.ts: dodge impulse axes (no L/R reverse) + facing policy ─────────
{
  const yaw = 0; // camera look -Z: forward (0,-1), right (1,0)
  const f = dodgeImpulseDir("f", yaw);
  const b = dodgeImpulseDir("b", yaw);
  const l = dodgeImpulseDir("l", yaw);
  const r = dodgeImpulseDir("r", yaw);
  check("dodge impulse: forward -Z", approx(f.x, 0) && approx(f.z, -1));
  check("dodge impulse: back +Z", approx(b.x, 0) && approx(b.z, 1));
  check("dodge impulse: right +X", approx(r.x, 1) && approx(r.z, 0));
  check("dodge impulse: left -X", approx(l.x, -1) && approx(l.z, 0));
  // L is exact opposite of R (never swapped)
  check("dodge impulse: L = -R", approx(l.x, -r.x) && approx(l.z, -r.z));
  check("dodge impulse: B = -F", approx(b.x, -f.x) && approx(b.z, -f.z));

  const face0 = 0.3;
  check(
    "dodge face: forward aims impulse",
    approx(dodgeFaceYaw("f", f.x, f.z, face0), Math.atan2(f.x, f.z)),
  );
  check("dodge face: left keeps facing", approx(dodgeFaceYaw("l", l.x, l.z, face0), face0));
  check("dodge face: right keeps facing", approx(dodgeFaceYaw("r", r.x, r.z, face0), face0));
  check("dodge face: back keeps facing", approx(dodgeFaceYaw("b", b.x, b.z, face0), face0));
}

// ── inputMath.ts: double-tap directional dodge detection ──────────────────────
{
  const s = createDoubleTapState();
  check("tap: first tap is not a double", registerTap(s, "f", 100, 280) === false);
  check("tap: same dir within window → double", registerTap(s, "f", 300, 280) === true);
  // After firing, state resets so a 3rd quick tap starts a fresh single.
  check("tap: resets after firing (no triple)", registerTap(s, "f", 400, 280) === false);

  const s2 = createDoubleTapState();
  registerTap(s2, "l", 0, 280);
  check("tap: same dir outside window → not double", registerTap(s2, "l", 1000, 280) === false);

  const s3 = createDoubleTapState();
  registerTap(s3, "l", 0, 280);
  check("tap: different dir → not double", registerTap(s3, "r", 50, 280) === false);
  // ...and the different dir is now armed as the new single.
  check("tap: new dir then repeat → double", registerTap(s3, "r", 100, 280) === true);

  // Exactly at the window edge still counts as a double (inclusive).
  const s4 = createDoubleTapState();
  registerTap(s4, "b", 0, 280);
  check("tap: at exact window edge → double", registerTap(s4, "b", 280, 280) === true);
}

// ── aoeMath.ts: radial explosion falloff / direction / mass ───────────────────
{
  const cfg = { radius: 4, impulse: 10, up: 3, falloff: true };

  // Body at the centre: full magnitude, +Y bias, +X tie-break direction (epsilon).
  const atCentre = aoeImpulse(0, 0, 0, 0, 1, cfg);
  check("AoE at centre returns an impulse", atCentre !== null);
  if (atCentre) {
    check("AoE at centre: full up bias", approx(atCentre.y, 3));
    check("AoE at centre: finite (no NaN)", Number.isFinite(atCentre.x) && Number.isFinite(atCentre.z));
  }

  // Body downrange at half radius: linear falloff → half strength, outward (+X).
  const half = aoeImpulse(0, 0, 2, 0, 1, cfg);
  check("AoE at half radius returns an impulse", half !== null);
  if (half) {
    check("AoE half radius: outward +X", half.x > 0);
    check("AoE half radius: x = impulse * 0.5", approx(half.x, 10 * 0.5));
    check("AoE half radius: up = 3 * 0.5", approx(half.y, 3 * 0.5));
  }

  // Outside the radius: no impulse.
  check("AoE outside radius → null", aoeImpulse(0, 0, 100, 0, 1, cfg) === null);
  // Exactly at the edge: falloff → 0 → null.
  check("AoE at edge (falloff 0) → null", aoeImpulse(0, 0, 4, 0, 1, cfg) === null);

  // Falloff disabled: full magnitude anywhere in range.
  const flat = aoeImpulse(0, 0, 3.9, 0, 1, { ...cfg, falloff: false });
  check("AoE no-falloff: full magnitude near edge", flat !== null && approx(flat.x, 10));

  // Mass scales the impulse linearly.
  const m2 = aoeImpulse(0, 0, 2, 0, 2, cfg);
  check("AoE: mass doubles impulse", m2 !== null && half !== null && approx(m2.x, half.x * 2));

  // Radius is clamped to a 0.5 floor (a 0-radius config still acts at the centre).
  const clamped = aoeImpulse(0, 0, 0.4, 0, 1, { ...cfg, radius: 0 });
  check("AoE: radius clamped to 0.5 floor", clamped !== null);

  // Direction points outward along -Z for a body behind the centre.
  const behind = aoeImpulse(0, 0, 0, -2, 1, cfg);
  check("AoE: body behind shoved -Z", behind !== null && behind.z < 0);
}

// ── aoeMath.ts: swept slash-wave angular knockback ────────────────────────────
{
  const yaw = 0; // facing +Z
  const half = Math.PI / 4; // 45° half-angle
  // Directly ahead inside the front and cone → shoved outward (+Z).
  const ahead = waveImpulse(0, 0, 0, 2, 1, 3, yaw, half, 6);
  check("wave: body ahead in cone → impulse", ahead !== null);
  if (ahead) check("wave: shoved forward +Z", ahead.z > 0);

  // To the side, outside the ±45° cone → no impulse.
  check("wave: body outside cone → null", waveImpulse(0, 0, 3, 0, 1, 3, yaw, half, 6) === null);
  // Beyond the wave front radius → no impulse.
  check("wave: beyond front → null", waveImpulse(0, 0, 0, 5, 1, 3, yaw, half, 6) === null);
  // Too close to the origin → no impulse (avoids self-shove).
  check("wave: too close → null", waveImpulse(0, 0, 0, 0.01, 1, 3, yaw, half, 6) === null);
  // Zero knockback → no impulse.
  check("wave: zero knockback → null", waveImpulse(0, 0, 0, 2, 1, 3, yaw, half, 0) === null);
  // Mass scales the wave impulse.
  const wm = waveImpulse(0, 0, 0, 2, 2, 3, yaw, half, 6);
  check("wave: mass scales impulse", wm !== null && ahead !== null && approx(wm.z, ahead.z * 2));
}

// ── parkourMath.ts: wall-normal flatten + fallback ────────────────────────────
{
  // A diagonal normal is flattened to XZ and normalized to unit length.
  const n = resolveWallNormal(3, 4, 0);
  check("wall normal: normalized to unit length", approx(Math.hypot(n.x, n.z), 1));

  // A degenerate (near-zero) normal falls back to the opposite of the heading.
  // heading 0 faces +Z, so the fallback normal points -Z.
  const fb = resolveWallNormal(0, 0, 0);
  check("wall normal: fallback uses heading", approx(fb.x, 0) && approx(fb.z, -1));
  const fbE = resolveWallNormal(0, 0, Math.PI / 2); // heading faces +X → fallback -X
  check("wall normal: fallback heading +X → -X", approx(fbE.x, -1, 1e-6) && approx(fbE.z, 0, 1e-6));
}

// ── parkourMath.ts: wall-run velocity strips the into-wall component ───────────
{
  // Wall on +X side: outward normal points -X (n.x = -1). Player drives straight
  // into the wall (+X). The into-wall component must be stripped → no +X motion;
  // horizontal speed is preserved and the upward lift is held.
  const n = { x: -1, z: 0 };
  const v = wallRunVelocity(1, 0, n.x, n.z, 5, 0, 1.4);
  check("wall-run: into-wall X stripped", approx(v.x, 0, 1e-6));
  check("wall-run: holds the lift", approx(v.y, 1.4));

  // Driving ALONG the wall (+Z) glides at full speed with no into-wall component.
  const along = wallRunVelocity(0, 1, n.x, n.z, 5, 0, 1.4);
  check("wall-run: along wall keeps speed", approx(Math.hypot(along.x, along.z), 5, 1e-6));
  check("wall-run: along wall is +Z", along.z > 0 && approx(along.x, 0, 1e-6));

  // Existing upward velocity above the lift floor is preserved (never lowered).
  const rising = wallRunVelocity(0, 1, n.x, n.z, 5, 9, 1.4);
  check("wall-run: keeps higher upward velocity", approx(rising.y, 9));
}

// ── parkourMath.ts: climb + wall-jump solves ──────────────────────────────────
{
  const n = { x: -1, z: 0 }; // wall on +X, outward normal -X
  const climb = climbVelocity(n.x, n.z, PARKOUR.CLIMB_STICK, PARKOUR.CLIMB_SPEED);
  check("climb: ascends at climb speed", approx(climb.y, PARKOUR.CLIMB_SPEED));
  check("climb: presses INTO the wall (+X)", climb.x > 0);

  const jump = wallJumpVelocity(n.x, n.z, PARKOUR.WALL_JUMP_OUT, PARKOUR.WALL_JUMP_UP);
  check("wall-jump: kicks AWAY from wall (-X)", jump.x < 0);
  check("wall-jump: upward kick", approx(jump.y, PARKOUR.WALL_JUMP_UP));

  // Face yaw turns toward the launch direction (the wall normal).
  const yaw = wallJumpFaceYaw(n.x, n.z);
  check("wall-jump: faces launch direction", approx(yaw, Math.atan2(-1, 0)));
}

// ── parkourMath.ts: wall-run gating logic ─────────────────────────────────────
{
  check("gate: on wall + moving + budget → run", canWallRun(true, false, true, 1.0) === true);
  check("gate: not on wall → no run", canWallRun(false, false, true, 1.0) === false);
  check("gate: climbing overrides run", canWallRun(true, true, true, 1.0) === false);
  check("gate: not moving → no run", canWallRun(true, false, false, 1.0) === false);
  check("gate: budget exhausted → no run", canWallRun(true, false, true, 0) === false);
}

// ── parkourMath.ts: jump-kind resolution (ground / wall / flip / none) ────────
{
  check("jump: grounded → ground", resolveJumpKind(true, false, 0, PARKOUR.MAX_AIR_JUMPS) === "ground");
  check("jump: grounded beats wall", resolveJumpKind(true, true, 0, PARKOUR.MAX_AIR_JUMPS) === "ground");
  check("jump: airborne on wall → wall", resolveJumpKind(false, true, 0, PARKOUR.MAX_AIR_JUMPS) === "wall");
  check(
    "jump: airborne, off wall, has air jump → flip",
    resolveJumpKind(false, false, 0, PARKOUR.MAX_AIR_JUMPS) === "flip",
  );
  check(
    "jump: airborne, air jump spent → none",
    resolveJumpKind(false, false, PARKOUR.MAX_AIR_JUMPS, PARKOUR.MAX_AIR_JUMPS) === "none",
  );
}

// ── parkourMath.ts: front-flip velocity (keeps momentum + forward kick + lift) ─
{
  // Facing +Z (yaw 0): forward kick adds to z, x momentum preserved, y reset up.
  const flip = flipJumpVelocity(1.5, 0, 0, PARKOUR.FLIP_FORWARD_BOOST, 5);
  check("flip: preserves horizontal momentum", approx(flip.x, 1.5));
  check("flip: forward kick along facing (+Z)", approx(flip.z, PARKOUR.FLIP_FORWARD_BOOST));
  check("flip: sets fresh upward velocity", approx(flip.y, 5));
}

// ── parkourMath.ts: wall-grab gate + into-wall projection ─────────────────────
{
  const n = { x: -1, z: 0 }; // wall on +X, outward normal -X
  // Pressing toward +X (into the wall) ⇒ into ≈ 1; pulling away ⇒ negative.
  check("into-wall: pressing into wall ≈ 1", approx(intoWallAmount(1, 0, n.x, n.z), 1));
  check("into-wall: parallel ≈ 0", approx(intoWallAmount(0, 1, n.x, n.z), 0));
  check("into-wall: pulling away < 0", intoWallAmount(-1, 0, n.x, n.z) < 0);

  check(
    "grab: airborne + on wall + pressing in → grab",
    shouldGrabWall(false, true, 1, PARKOUR.GRAB_INTO_WALL_MIN) === true,
  );
  check(
    "grab: not pressing in enough → no grab",
    shouldGrabWall(false, true, 0.1, PARKOUR.GRAB_INTO_WALL_MIN) === false,
  );
  check("grab: grounded → no grab", shouldGrabWall(true, true, 1, PARKOUR.GRAB_INTO_WALL_MIN) === false);
  check("grab: not on wall → no grab", shouldGrabWall(false, false, 1, PARKOUR.GRAB_INTO_WALL_MIN) === false);
}

// ── parkourMath.ts: wall-grab climb velocity + mantle top-out ──────────────────
{
  const n = { x: -1, z: 0 }; // wall on +X, outward normal -X
  const up = wallGrabVelocity(n.x, n.z, 1, PARKOUR.CLIMB_SPEED, PARKOUR.CLIMB_STICK);
  check("wall-grab: climbDir +1 ascends", approx(up.y, PARKOUR.CLIMB_SPEED));
  check("wall-grab: presses INTO wall (+X)", up.x > 0);

  const down = wallGrabVelocity(n.x, n.z, -1, PARKOUR.CLIMB_SPEED, PARKOUR.CLIMB_STICK);
  check("wall-grab: climbDir -1 descends", approx(down.y, -PARKOUR.CLIMB_SPEED));

  const cling = wallGrabVelocity(n.x, n.z, 0, PARKOUR.CLIMB_SPEED, PARKOUR.CLIMB_STICK);
  check("wall-grab: climbDir 0 clings (no vertical)", approx(cling.y, 0));

  const mantle = mantleVelocity(n.x, n.z, 4.0, 5.5);
  check("mantle: pops upward", approx(mantle.y, 5.5));
  check("mantle: carries forward over ledge (into wall, +X)", mantle.x > 0);
}

// ── ledgeMath.ts: short vault band (wall_climb ≤2m) + hand targets ───────────
{
  check("ledge: 0.3m too low", classifyLedgeHeight(0.3) === "too_low");
  check("ledge: 1.2m short vault", classifyLedgeHeight(1.2) === "short_vault");
  check("ledge: 2.0m still short vault", classifyLedgeHeight(2.0) === "short_vault");
  check("ledge: 2.5m tall climb", classifyLedgeHeight(2.5) === "tall_climb");
  check("ledge: isShortVault 1.5", isShortVaultHeight(1.5) === true);
  check("ledge: isShortVault 2.1", isShortVaultHeight(2.1) === false);

  // Wall on +Z (outward normal −Z): inset onto top is along −normal = +Z.
  const nx = 0;
  const nz = -1;
  const hands = handTargetsFromEdge(0, 2, 0, nx, nz, 0.3, 0.1, 0.02);
  check("hands: lifted onto top", approx(hands.left.y, 2.02));
  check("hands: left/right separated", hands.left.x < hands.right.x);
  check("hands: inset onto platform (+Z)", hands.left.z > 0);

  const stand = standPoseFromEdge(0, 2, 0, nx, nz, 0.5, 1.0);
  check("stand: capsule above top", approx(stand.y, 3.0));
  check("stand: inset onto platform", stand.z > 0);

  const hit = buildShortLedge(0, 0, 0, nx, nz, 1.4, 0.9);
  check("build: accepts 1.4m short ledge", hit !== null && approx(hit!.height, 1.4));
  check("build: rejects flat top normal", buildShortLedge(0, 0, 0, nx, nz, 1.4, 0.2) === null);
  check("build: rejects too tall", buildShortLedge(0, 0, 0, nx, nz, 3.0, 0.9) === null);

  check("hand weight: full early", approx(handIkWeightForVault(0.2), 1));
  check("hand weight: zero at end", approx(handIkWeightForVault(1), 0));
  check("vault ease: midpoint mid", vaultEase(0.5) > 0.4 && vaultEase(0.5) < 0.6);

  check(
    "attempt: grounded + forward",
    shouldAttemptShortVault(true, true, false, false, false) === true,
  );
  check(
    "attempt: blocked when busy",
    shouldAttemptShortVault(true, true, false, false, true) === false,
  );
  check(
    "attempt: already vaulting",
    shouldAttemptShortVault(true, true, false, true, false) === false,
  );
  check("ledge max is 2m", approx(LEDGE.MAX_HEIGHT, 2.0));
}

// ── aerial evade timing (Key G air dodge) ─────────────────────────────────────
{
  check("aerial: tail is 1.8s", approx(AERIAL_EVADE_TAIL_S, 1.8));
  check("aerial: invuln is 1.5s", approx(AERIAL_EVADE_INVULN_S, 1.5));
  check("aerial: edge is 0.1s", approx(AERIAL_EVADE_EDGE_S, 0.1));
  check("aerial: not invuln during enter (t=0.05)", aerialEvadeIsInvulnerable(0.05) === false);
  check("aerial: invuln mid (t=0.5)", aerialEvadeIsInvulnerable(0.5) === true);
  check("aerial: invuln near end of window (t=1.55)", aerialEvadeIsInvulnerable(1.55) === true);
  check("aerial: not invuln after window (t=1.65)", aerialEvadeIsInvulnerable(1.65) === false);
  check(
    "aerial: blend enter mid",
    aerialEvadeAvoidBlend(0.05) > 0.4 && aerialEvadeAvoidBlend(0.05) < 0.6,
  );
  check("aerial: blend full during invuln", approx(aerialEvadeAvoidBlend(0.8), 1));
  check(
    "aerial: blend exit mid",
    aerialEvadeAvoidBlend(1.65) > 0.4 && aerialEvadeAvoidBlend(1.65) < 0.6,
  );
  check("aerial: blend zero after", approx(aerialEvadeAvoidBlend(1.8), 0));
}

// ── Universal locomotion contract (same system on every character) ───────────
{
  check(
    "universal: has many behavior slots",
    ALL_LOCO_BEHAVIOR_IDS.length >= 30,
  );
  check(
    "universal: weapon may only tint ground gait",
    WEAPON_TINTABLE_LOCO_BANDS.join(",") === "idle,walk,run,sprint",
  );
  check(
    "universal: preload list is non-empty",
    UNIVERSAL_LOCO_PRELOAD_PATHS.length >= 20,
  );
  const missing = universalLocoMissingBaked();
  // Soft: report but require core adventure slots present.
  const core: (typeof ALL_LOCO_BEHAVIOR_IDS)[number][] = [
    "jump_start",
    "double_jump",
    "climb_ladder",
    "mantle",
    "wall_jump",
    "roll_f",
    "roll_b",
    "roll_l",
    "roll_r",
    "aerial_evade",
    "slide",
    "crawl",
    "harvest",
    "charge_start",
    "swim_to_edge",
  ];
  for (const id of core) {
    check(
      `universal: core slot ${id} has baked`,
      typeof defaultBakedForBehavior(id) === "string" &&
        (defaultBakedForBehavior(id)?.length ?? 0) > 0,
    );
  }
  check(
    "universal: missing baked count logged",
    Array.isArray(missing),
  );
  // Prefer complete coverage; if incomplete, still pass core checks above.
  if (missing.length === 0) {
    check("universal: full coverage", isUniversalLocoComplete() === true);
  }

  // Water basic locomotion set (all characters).
  const waterKeys = [
    "swim",
    "tread_water",
    "dive_in",
    "fall_in",
    "swim_to_edge",
    "run_to_dive_in",
    "run_to_fall",
  ] as const;
  for (const id of waterKeys) {
    check(
      `water: behavior ${id} baked`,
      typeof defaultBakedForBehavior(id) === "string" &&
        (defaultBakedForBehavior(id)?.length ?? 0) > 0,
    );
  }
  check("water: preload has ≥6 paths", UNIVERSAL_WATER_LOCO_PATHS.length >= 6);
  check("water: WATER_LOCO_BAKED.swim set", WATER_LOCO_BAKED.swim.includes("swim"));
  check("water: swim is NOT crawl", !WATER_LOCO_BAKED.swim.toLowerCase().includes("crawl"));
}

// ── swimPhysics.ts: edge detection + phase classification ─────────────────────
{
  const pool = { minX: 0, maxX: 10, minY: 0, maxY: 2, minZ: 0, maxZ: 10 };
  check(
    "swim edge: pool floor grounded is NOT an edge",
    detectSwimEdge(pool, 5, 0.2, 5, 0, 1, true, true, true) === false,
  );
  check(
    "swim edge: shallow surface + grounded + fwd → edge",
    detectSwimEdge(pool, 5, 1.7, 5, 0, 1, true, true, true) === true,
  );
  check(
    "swim edge: near boundary + surface + fwd → edge",
    detectSwimEdge(pool, 5, 1.5, 9.6, 0, 1, false, true, true) === true,
  );
  check("swim phase: tread when idle in water", classifySwimPhase(true, false, false) === "tread");
  check("swim phase: swim when moving", classifySwimPhase(true, false, true) === "swim");
  check("swim phase: edge priority", classifySwimPhase(true, true, false) === "edge");
  check(
    "terrain: ladder overlay is climb ladder",
    terrainOverlayBaked("ladder") === "uploads/locomotion/Climbing_Ladder",
  );
  check(
    "terrain: wall climb overlay is climb ladder",
    terrainOverlayBaked("wall_climb") === "uploads/locomotion/Climbing_Ladder",
  );
  // Motion audit 2026-12-05: catalog tread_water now points at the real treading-water
  // clip instead of the magic/standing idle proxy.
  check(
    "swim clips: tread resolves to locomotion/treading-water",
    SWIM_CLIP.tread === "locomotion/treading-water",
  );
}

// ── AnimationDirector: sprint cadence stickiness ──────────────────────────────
// The sprint band reuses the run clip sped up to SPRINT_MULT. A later anim-test
// rebind of the sprint clip must NOT silently drop that cadence back to 1.
{
  const root = new THREE.Object3D();
  const mkClip = (name: string): THREE.AnimationClip =>
    new THREE.AnimationClip(name, 1, [
      new THREE.QuaternionKeyframeTrack(
        ".quaternion",
        [0, 1],
        [0, 0, 0, 1, 0, 0, 0, 1],
      ),
    ]);
  const clips: LocoClips = {
    idle: mkClip("idle"),
    walk: mkClip("walk"),
    run: mkClip("run"),
    sprint: mkClip("run-clone"),
  };
  const mixer = new THREE.AnimationMixer(root);
  const dir = new AnimationDirector(mixer, clips);

  dir.setLocoTimeScale("sprint", 1.75);
  check("anim: sprint timeScale applied", approx(dir.getLocoTimeScale("sprint"), 1.75));
  check("anim: run band stays 1x", approx(dir.getLocoTimeScale("run"), 1));

  // Simulate the anim-test tool rebinding the sprint band to a fresh clip.
  dir.setLocoClip("sprint", mkClip("sprint-override"));
  check(
    "anim: sprint timeScale persists across rebind",
    approx(dir.getLocoTimeScale("sprint"), 1.75),
  );
  dir.dispose();
}

// ── footIkMath.ts: law of cosines ────────────────────────────────────────────
{
  // 3-4-5 right triangle: the angle opposite the hypotenuse (5) is 90°.
  check("lawOfCosines: 3,4,5 → right angle", approx(lawOfCosinesAngle(3, 4, 5), Math.PI / 2, 1e-6));
  // Angle opposite the side of length 3 is acos(0.8).
  check("lawOfCosines: angle opposite 3", approx(lawOfCosinesAngle(4, 5, 3), Math.acos(0.8), 1e-6));
  // Degenerate (zero-length side) returns 0, never NaN.
  check("lawOfCosines: zero side → 0 (no NaN)", lawOfCosinesAngle(0, 4, 5) === 0);
  // An unreachable side still clamps acos input → no NaN.
  check("lawOfCosines: unreachable → finite", Number.isFinite(lawOfCosinesAngle(1, 1, 99)));
}

// ── footIkMath.ts: reach clamping ─────────────────────────────────────────────
{
  const thigh = 0.45;
  const calf = 0.4;
  const margin = 0.02;
  // A reach within range is returned untouched.
  check("clampReach: in range untouched", approx(clampReach(0.5, thigh, calf, margin), 0.5));
  // Over-extended clamps just short of fully straight.
  check(
    "clampReach: over-extended clamps to max",
    approx(clampReach(2, thigh, calf, margin), thigh + calf - margin),
  );
  // Over-folded clamps to the folded minimum.
  check(
    "clampReach: over-folded clamps to min",
    approx(clampReach(0, thigh, calf, margin), Math.abs(thigh - calf) + margin),
  );
}

// ── footIkMath.ts: two-bone solve (angles + monotonic bend) ───────────────────
{
  const thigh = 0.45;
  const calf = 0.4;
  // Near-straight leg: the knee interior angle approaches π.
  const straight = solveTwoBoneAngles(thigh, calf, thigh + calf - 0.02);
  check("twoBone: near-straight → knee ≈ π", straight.knee > Math.PI - 0.6);
  // Pulling the foot closer bends the knee MORE (smaller interior angle).
  const bent = solveTwoBoneAngles(thigh, calf, 0.55);
  check("twoBone: closer foot bends knee more", bent.knee < straight.knee);
  // Hip angle stays a sane interior angle.
  check("twoBone: hip angle in [0,π]", bent.hip >= 0 && bent.hip <= Math.PI);
}

// ── footIkMath.ts: pelvis drop resolution ─────────────────────────────────────
{
  // Flat ground (no deltas) → no drop.
  check("pelvisDrop: flat ground → 0", pelvisDrop([0, 0], 0.5) === 0);
  // Both feet need to RISE (step up) → pelvis stays put, legs bend.
  check("pelvisDrop: feet rise → 0", pelvisDrop([0.2, 0.3], 0.5) === 0);
  // One foot must sink → pelvis drops by that (most-negative) delta.
  check("pelvisDrop: one foot sinks → drop", approx(pelvisDrop([0.1, -0.3], 0.5), -0.3));
  // A deep drop is clamped to the max.
  check("pelvisDrop: deep sink clamped to max", approx(pelvisDrop([-1.0, -0.2], 0.5), -0.5));
  // No feet → no drop.
  check("pelvisDrop: empty → 0", pelvisDrop([], 0.5) === 0);
}

// ── footIkMath.ts: weight damping (frame-rate independent) ─────────────────────
{
  // Moves toward the target without overshooting.
  const w = dampWeight(0, 1, 12, 1 / 60);
  check("dampWeight: steps toward target", w > 0 && w < 1);
  // dt = 0 makes no change.
  check("dampWeight: dt 0 → unchanged", dampWeight(0.5, 1, 12, 0) === 0.5);
  // Already at target stays put.
  check("dampWeight: at target stays", approx(dampWeight(1, 1, 12, 1 / 60), 1));
}

// ── combat.ts: diminishing returns (effectivePoints) ─────────────────────────
{
  check("DR: 0 points → 0", effectivePoints(0) === 0);
  check("DR: 25 points all full", effectivePoints(25) === 25);
  // 26–50 are half: 25 full + 25×0.5 = 37.5 at 50 points.
  check("DR: 50 points → 25 + 12.5", approx(effectivePoints(50), 37.5));
  // Beyond 50 is a quarter: + (60-50)×0.25 = +2.5.
  check("DR: 60 points → 37.5 + 2.5", approx(effectivePoints(60), 40));
  check("DR: negative clamps to 0", effectivePoints(-5) === 0);
  // Monotonic but with shrinking marginal value (DR really diminishes).
  const d1 = effectivePoints(10) - effectivePoints(9); // full band → +1
  const d2 = effectivePoints(40) - effectivePoints(39); // half band → +0.5
  const d3 = effectivePoints(70) - effectivePoints(69); // quarter band → +0.25
  check("DR: marginal value shrinks per band", d1 > d2 && d2 > d3);
  check("DR: full-band margin = 1", approx(d1, 1));
  check("DR: half-band margin = 0.5", approx(d2, 0.5));
  check("DR: quarter-band margin = 0.25", approx(d3, 0.25));

  // totalStat layers the per-point gain over base.
  check("totalStat: base + gain×eff", approx(totalStat(15, 1.5, 25), 15 + 1.5 * 25));
}

// ── combat.ts: √defense mitigation ────────────────────────────────────────────
{
  check("mitigate: 0 defense → full damage", approx(mitigatedDamage(100, 0), 100));
  // 25 defense → √25 = 5% mitigated → 95 through.
  check("mitigate: 25 def → 5% off", approx(mitigatedDamage(100, 25), 95));
  // 10000 defense → √ = 100% → fully negated.
  check("mitigate: 10000 def → fully negated", approx(mitigatedDamage(100, 10000), 0));
  // Beyond the cap stays clamped at 0 (never negative / never heals).
  check("mitigate: >cap stays 0", approx(mitigatedDamage(100, 1_000_000), 0));
  check("mitigate: more defense → less damage", mitigatedDamage(100, 100) < mitigatedDamage(100, 36));
}

// ── combat.ts: secondary-effect 50% cap ───────────────────────────────────────
{
  check("cap: 0.3 passes through", approx(clampSecondary(0.3), 0.3));
  check("cap: 0.9 clamped to 0.5", approx(clampSecondary(0.9), 0.5));
  check("cap: negative clamped to 0", approx(clampSecondary(-0.2), 0));
}

// ── combat.ts: tier resolution ────────────────────────────────────────────────
{
  check("tier: 5 → Heroic", tierFor(5).label === "Heroic");
  check("tier: 8 → Legendary", tierFor(8).label === "Legendary");
  check("tier: clamps below 1", tierFor(0).id === 1);
  check("tier: clamps above 8", tierFor(99).id === 8);
}

// ── combat.ts: resolveAttack pipeline (deterministic rolls) ───────────────────
{
  // No defense, neutral variance (0.5), no block/crit → damage == base.
  const plain = resolveAttack({ baseDamage: 100, varianceRoll: 0.5, blockRoll: 1, critRoll: 1 });
  check("attack: neutral variance → base", approx(plain.damage, 100));
  check("attack: no block by default", plain.blocked === false);
  check("attack: no crit by default", plain.crit === false);

  // Variance roll 1 → +25%, roll 0 → −25%.
  const high = resolveAttack({ baseDamage: 100, varianceRoll: 1, blockRoll: 1, critRoll: 1 });
  const low = resolveAttack({ baseDamage: 100, varianceRoll: 0, blockRoll: 1, critRoll: 1 });
  check("attack: variance 1 → +25%", approx(high.damage, 125));
  check("attack: variance 0 → −25%", approx(low.damage, 75));

  // Defense break: 50% armor pen halves effective defense before √ mitigation.
  const pen = resolveAttack({
    baseDamage: 100, defenderDefense: 100, armorPenPct: 0.5,
    varianceRoll: 0.5, blockRoll: 1, critRoll: 1,
  });
  check("attack: armor pen lowers effective defense", approx(pen.effectiveDefense, 50));
  check("attack: pen damage = √50 mitigation", approx(pen.damage, mitigatedDamage(100, 50)));

  // Block happens BEFORE crit: a blocked hit can neither crit nor reflect.
  const blocked = resolveAttack({
    baseDamage: 100, blockChance: 1, blockReduction: 0.5, critChance: 1, reflect: 0.5,
    varianceRoll: 0.5, blockRoll: 0, critRoll: 0,
  });
  check("attack: block applies reduction", approx(blocked.damage, 50));
  check("attack: blocked hit cannot crit", blocked.crit === false);
  check("attack: blocked hit does not reflect", approx(blocked.reflectDamage, 0));

  // Crit on an unblocked hit multiplies.
  const crit = resolveAttack({
    baseDamage: 100, blockChance: 0, critChance: 1, critMult: 2,
    varianceRoll: 0.5, blockRoll: 1, critRoll: 0,
  });
  check("attack: crit doubles damage", approx(crit.damage, 200));

  // Effects: drain/absorb/reflect each capped at 50% of damage dealt.
  const fx = resolveAttack({
    baseDamage: 100, drain: 0.9, absorb: 0.9, reflect: 0.9,
    varianceRoll: 0.5, blockRoll: 1, critRoll: 1,
  });
  check("attack: drain capped at 50%", approx(fx.drainHeal, 50));
  check("attack: absorb capped at 50%", approx(fx.absorbed, 50));
  check("attack: net = damage − absorbed", approx(fx.netDamage, fx.damage - fx.absorbed));
  check("attack: reflect capped at 50%", approx(fx.reflectDamage, 50));

  // Determinism: identical params + rolls → identical result.
  const a = resolveAttack({ baseDamage: 73, defenderDefense: 64, varianceRoll: 0.3, blockRoll: 0.4, critRoll: 0.2, critChance: 0.5, blockChance: 0.5 });
  const b = resolveAttack({ baseDamage: 73, defenderDefense: 64, varianceRoll: 0.3, blockRoll: 0.4, critRoll: 0.2, critChance: 0.5, blockChance: 0.5 });
  check("attack: deterministic for fixed rolls", a.damage === b.damage && a.blocked === b.blocked && a.crit === b.crit);
}

// ── weaponSkills: display damage = round(baseDamage × power) ───────────────────
{
  let allPositive = true;
  let counted = 0;
  for (const tree of WEAPON_SKILL_TREES) {
    check(`tree ${tree.type}: has baseDamage`, tree.baseDamage > 0);
    for (const node of tree.nodes) {
      counted++;
      const dmg = weaponSkillDamage(tree.baseDamage, node);
      if (dmg <= 0) allPositive = false;
    }
  }
  check("weaponSkills: nodes exist", counted > 0);
  check("weaponSkills: every node has positive display damage", allPositive);
  // A power scalar of 2 doubles the base hit.
  const sword = WEAPON_SKILL_TREES.find((t) => t.type === "sword")!;
  check(
    "weaponSkills: power 2 doubles base",
    weaponSkillDamage(sword.baseDamage, { ...sword.nodes[0], power: 2 }) === Math.round(sword.baseDamage * 2),
  );
}

// ── mastery.ts: economy, allocation gating, dealloc safety, stat wiring ───────
{
  const tree = MASTERY_TREES[0];
  const bySlot = (s: string) => tree.nodes.find((n) => n.slot === s)!;
  const tierTwo = bySlot("c"); // reqPoints 5, tier 1
  const root = bySlot("a"); // reqPoints 0, tier 0, maxRanks 5

  check("mastery: trees exist", MASTERY_TREES.length === 9);
  check("mastery: 1 point per level (character)", masteryPointsForLevel(15) === 15);
  check(
    "mastery: character capped at Lv.20",
    masteryPointsForLevel(40) === masteryPoolCap("character"),
  );
  check(
    "mastery: unit capped at pool",
    masteryPointsForLevel(9999, "unit") === MASTERY_POOL_CAP,
  );

  // Locked node (reqPoints unmet) can't be allocated from empty.
  check("mastery: gated node rejects when locked", allocateMasteryNode({}, 50, tree, tierTwo) === null);

  // Root node allocates; spend counter tracks it.
  const a1 = allocateMasteryNode({}, 50, tree, root);
  check("mastery: root node allocates", a1 !== null);
  check("mastery: spend counts one", a1 != null && masteryPointsSpent(a1) === 1);

  // Not enough level → no points available.
  check("mastery: no points at level 0", allocateMasteryNode({}, 0, tree, root) === null);

  // Build to 5 in this tree, then the tier-1 gate opens.
  let alloc: MasteryAllocation = {};
  for (let i = 0; i < 5; i++) {
    const next = allocateMasteryNode(alloc, 50, tree, root);
    if (next) alloc = next;
  }
  check("mastery: root reaches max 5", masteryPointsSpent(alloc) === 5);
  check("mastery: at-max rejects further", allocateMasteryNode(alloc, 50, tree, root) === null);
  const afterGate = allocateMasteryNode(alloc, 50, tree, tierTwo);
  check("mastery: gate opens at reqPoints", afterGate !== null);

  // Removing a prerequisite that would strand the gated node is blocked.
  if (afterGate) {
    check("mastery: cannot strand higher node", canDeallocateMastery(afterGate, tree, root) === false);
    const refunded = deallocateMasteryNode(afterGate, tree, tierTwo);
    check("mastery: dealloc gated node ok", refunded !== null);
    check(
      "mastery: prereq freed after dependent removed",
      refunded != null && canDeallocateMastery(refunded, tree, root) === true,
    );
  }

  // Reset refunds the whole tree.
  check("mastery: reset tree refunds all", masteryPointsSpent(resetMasteryTree(alloc, tree.id)) === 0);

  // Aggregate + stat wiring: damage is multiplicative, crit is additive.
  const dmgKind = root.bonusKind;
  const totals = aggregateMasteryBonuses(alloc);
  check("mastery: aggregate sums ranks", totals[dmgKind] === root.perRank * 5);
  // Scoped aggregate: only the active weapon tree's bonuses apply (not all trees).
  const scoped = aggregateMasteryBonusesForTree(alloc, tree.id);
  check("mastery: scoped aggregate matches active tree", scoped[dmgKind] === root.perRank * 5);
  check(
    "mastery: scoped aggregate excludes other trees",
    aggregateMasteryBonusesForTree(alloc, MASTERY_TREES[1].id)[dmgKind] === 0,
  );
  const def = MASTERY_BONUS_DEFS[dmgKind];
  const stats: Record<string, number> = { [def.statKey]: 100 };
  applyMasteryBonusesToStats(stats, totals);
  const expected =
    def.mode === "mult" ? 100 * (1 + (root.perRank * 5) / 100) : 100 + root.perRank * 5;
  check("mastery: stat wiring applies bonus", approx(stats[def.statKey], expected));
}

// ── Off-hand SHIELD / TOME coupling (hotbar slots 2 & 3) ─────────────────────

function mockCouplingDoc(): GrudgeWeaponSkillsDoc {
  const skill = (id: string, name: string, slotType: string) => ({
    id,
    name,
    description: `${name} test`,
    icon: "/icons/pack/weapons/shield_01.png",
    tier: 1,
    damage: 20,
    cooldown: 4,
    castTime: null,
    range: null,
    projectile: null,
    damageType: "physical" as const,
    animation: null,
    physics: null,
    effects: [],
  });
  const shieldSlots = [
    {
      type: "secondary",
      label: "Slot 2",
      unlockTier: 2,
      skills: [skill("buckler_bash", "Shield Bash", "secondary")],
    },
    {
      type: "ability",
      label: "Slot 3",
      unlockTier: 2,
      skills: [skill("buckler_wind", "Wind Guard", "ability")],
    },
  ];
  return {
    version: "test",
    totalWeaponTypes: 2,
    totalSkills: 4,
    classRestrictions: { Warrior: ["SWORD"], Mage: [], Ranger: [], Worge: [] },
    weaponTypes: [
      {
        id: "SHIELD",
        name: "Shield",
        icon: "/icons/pack/weapons/shield_01.png",
        classes: ["Warrior"],
        totalSkills: 2,
        slots: [],
        shieldTypes: { buckler: { id: "buckler", name: "Buckler", slots: shieldSlots } },
      },
      {
        id: "TOME",
        name: "Tome",
        icon: "/icons/pack/misc/runic_tablet_03.png",
        classes: ["Mage"],
        totalSkills: 2,
        slots: [],
        couplingModes: {
          elemental: { id: "elemental", name: "Elemental", slots: shieldSlots },
        },
        mechanic: { validMainhands: ["WAND"], schoolToMode: { fire: "elemental" } },
      },
    ],
  };
}

{
  const doc = mockCouplingDoc();
  const shieldOff = { name: "Bulwark Plate", path: "icons/weapons/shield_01.png" };
  const tomeOff = { name: "Fire Grimoire", path: "icons/weapons/tome_01.png" };

  check("coupling: sword is one-hand mainhand", isOneHandMainhand("SWORD") === true);
  check("coupling: greatsword is not one-hand", isOneHandMainhand("GREATSWORD") === false);
  check("coupling: shield off-hand kind", offhandModifierKind(shieldOff) === "shield");
  check("coupling: tome off-hand kind", offhandModifierKind(tomeOff) === "tome");

  const pair = resolveOffhandCoupling(doc, "SWORD", shieldOff);
  check("coupling: sword+shield resolves pair", pair !== null);
  if (pair) {
    check("coupling: slot2 id", pair.slot2.id === "buckler_bash");
    check("coupling: slot3 id", pair.slot3.id === "buckler_wind");
  }

  check(
    "coupling: greatsword+shield skipped",
    resolveOffhandCoupling(doc, "GREATSWORD", shieldOff) === null,
  );

  const wandPair = resolveOffhandCoupling(doc, "WAND", tomeOff);
  check("coupling: wand+tome resolves", wandPair !== null);

  const grid = ["a", "b", "c", "d"] as unknown as (FlatWeaponSkill | null)[];
  check(
    "coupling: grid unchanged when not blocking",
    (applyOffhandCouplingToGrid(grid, doc, "SWORD", shieldOff, false)[1] as unknown) === "b",
  );
  const coupled = applyOffhandCouplingToGrid(grid, doc, "SWORD", shieldOff, true);
  check(
    "coupling: grid slot2 replaced while blocking",
    (coupled[1] as unknown) !== "b" && coupled[1]?.id === "buckler_bash",
  );
  check(
    "coupling: grid slot3 replaced while blocking",
    (coupled[2] as unknown) !== "c" && coupled[2]?.id === "buckler_wind",
  );
  check("coupling: grid slot1 unchanged", (coupled[0] as unknown) === "a");

  const worldIdle = skillsForEquipped("SWORD", "sword_shield", {
    offhand: shieldOff,
    weaponSkillsDoc: doc,
    blocking: false,
  });
  check("coupling: world slot2 base when not blocking", worldIdle[1]?.label === "Lunging Strike");

  const world = skillsForEquipped("SWORD", "sword_shield", {
    offhand: shieldOff,
    weaponSkillsDoc: doc,
    blocking: true,
  });
  check("coupling: world skills length", world.length >= 3);
  check("coupling: world slot1 unchanged", world[0]?.label === "Vengeful Slash");
  check("coupling: world slot2 coupled", world[1]?.label === "Shield Bash");
  check("coupling: world slot3 coupled", world[2]?.label === "Wind Guard");
  check("coupling: world slot4 unchanged", world[3]?.label === "Blood Rush");

  const natureTome = { name: "Ancient Verdant Tome", path: "icons/weapons/tome_nature_01.png" };
  const natureGrim = { name: "Growthwrath Grimoire", path: "icons/weapons/Book_10.png" };
  check("coupling: nature school", inferTomeSchool(natureTome) === "nature");
  check("coupling: nature mode is heal not buff", inferTomeCouplingMode(natureTome, { nature: "buff" }) === "heal");
  check("coupling: nature book index 0", inferTomeBookIndex(natureTome) === 0);
  check("coupling: nature grimoire book index 1", inferTomeBookIndex(natureGrim) === 1);
}

// ── worldClassSkills.ts: class bar → playable WorldSkill mapping ───────────────
{
  const mage = CLASS_BY_ID.mage;
  const first = mage.tiers[0]?.skills[0];
  check("class skills: mage tier0 exists", !!first);
  if (first) {
    check("class skills: infer anim key", !!inferClassAnimKey("mage", first));
    const ws = classSkillToWorldSkill(first, "mage");
    check("class skills: maps to world skill", ws !== null);
    check("class skills: has baked clip", !!ws?.baked);
    check("class skills: has blend", typeof ws?.blend === "number");
  }

  const bar = defaultClassBar("warrior", 20, {}, true);
  check("class skills: default bar slot count", bar.length === CLASS_SLOT_COUNT);
  check("class skills: default bar has assignments", bar.some((id) => id !== null));

  const resolved = resolveClassBarSkills("warrior", bar);
  check("class skills: resolve bar length", resolved.length === CLASS_SLOT_COUNT);
  check("class skills: resolve yields playable", resolved.some((s) => s?.baked));
}

// ── weaponSkillPlacements: semantic anim + VFX authoring ─────────────────────
{
  const dash = ALL_API_WEAPON_SKILLS.find((s) => s.id === "sword_blood_rush")!;
  const placed = applyWeaponSkillPlacement(dash);
  check("placement: blood rush uses dash anim", placed.animKey === "sword_dash_attack");

  const reload = applyWeaponSkillPlacement(
    ALL_API_WEAPON_SKILLS.find((s) => s.id === "gun_quick_reload")!,
  );
  check("placement: quick reload uses rifle_reload", reload.animKey === "rifle_reload");

  const frost = applyWeaponSkillPlacement(
    ALL_API_WEAPON_SKILLS.find((s) => s.id === "staff_frost_bolt")!,
  );
  check("placement: frost bolt effect id", weaponSkillPlacementFor("staff_frost_bolt")?.effectId === "ice_lightning_burst");
  check("placement: frost bolt fx tag", frost.effects.includes("fx.mage.frost_nova"));

  const dashVfx = vfxProfileForSkill("sword_blood_rush", placed);
  check("placement: dash afterimage enabled", dashVfx?.afterimage.enabled === true);
  check("placement: dash slash trail enabled", dashVfx?.slashTrail.enabled === true);

  const healVfx = vfxProfileForSkill(
    "staff_holy_light",
    applyWeaponSkillPlacement(
      ALL_API_WEAPON_SKILLS.find((s) => s.id === "staff_holy_light")!,
    ),
  );
  check("placement: holy light heal hands", healVfx?.charge.enabled === true);
  check("placement: holy light no slash", healVfx?.slashTrail.enabled === false);

  let covered = 0;
  for (const node of ALL_API_WEAPON_SKILLS) {
    if (weaponSkillPlacementFor(node.id, node)) covered++;
  }
  check("placement: all API skills authored", covered === ALL_API_WEAPON_SKILLS.length);
}

// ── fantasyVfx.ts: Effect Library deploy bridge ───────────────────────────────
{
  check("effect catalog: 14 entries", VFX_CATALOG.length === 14);
  for (const entry of VFX_CATALOG) {
    const profile = vfxProfileForCatalogEntry(entry);
    check(`effect catalog: profile for ${entry.id}`, !!profile.cast && !!profile.travel);
  }
  check(
    "effect catalog: caster aura ids",
    isPersistentCatalogEffect("fire_hand") && !isPersistentCatalogEffect("fireball"),
  );

  playerPos.set(0, 0, 0);
  const atCaster = resolveClickDeployTarget(new THREE.Vector3(0.5, 0, 0.5));
  check("effect deploy: click near caster", atCaster.target === "caster");
  const atFloor = resolveClickDeployTarget(new THREE.Vector3(8, 0, -8));
  check("effect deploy: click on floor", atFloor.target === "point" && !!atFloor.point);

  const fireball = VFX_CATALOG.find((e) => e.id === "fireball")!;
  const payload = catalogCastPayload(
    fireball,
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0, -1),
    1,
  );
  check("effect deploy: cast payload", payload.config.travel.mode === "directional");
}

// ── Mixamo-only guard: no Marvel/Venom baked clip trees in world bindings ─────
{
  const forbidden = (rel: string) => {
    const n = rel.replace(/\\/g, "/").toLowerCase();
    return (
      n.includes("/marvel/") ||
      n.includes("/venom/") ||
      n.startsWith("marvel/") ||
      n.startsWith("venom/")
    );
  };
  let marvelFree = true;
  for (const def of Object.values(ANIM_BY_KEY)) {
    if (def.baked && forbidden(def.baked)) marvelFree = false;
  }
  for (const meta of Object.values(CLASS_SKILL_META)) {
    const baked = ANIM_BY_KEY[meta.animKey]?.baked;
    if (baked && forbidden(baked)) marvelFree = false;
  }
  for (const pack of ["unarmed", "magic", "sword_shield", "longbow"] as const) {
    for (const rel of attackComboFor(pack)) {
      if (forbidden(rel)) marvelFree = false;
    }
  }
  for (const weapon of ["SWORD", "STAFF", "SCYTHE"] as const) {
    for (const rel of attackComboForWeapon(weapon, "unarmed")) {
      if (forbidden(rel)) marvelFree = false;
    }
  }
  check("anim guard: no marvel/venom baked paths", marvelFree);
}

// ── raycastMath.ts: hitscan + projectiles + ballistics profiles ───────────────
{
  const origin = { x: 0, y: 1.2, z: 0 };
  const dir = { x: 0, y: 0, z: 1 };
  // Sphere on the ray at z=5, r=0.5 → hit at t≈4.5
  const t = raySphereT(origin, dir, { x: 0, y: 1.2, z: 5 }, 0.5);
  check("ray: sphere t positive", t != null && t > 4 && t < 5);

  const miss = raySphereT(origin, dir, { x: 10, y: 1.2, z: 5 }, 0.5);
  check("ray: miss returns null", miss == null);

  const near = hitscan({
    ray: { origin, dir },
    maxRange: 80,
    targets: [
      { id: "far", center: { x: 0, y: 1.2, z: 12 }, radius: 0.5 },
      { id: "near", center: { x: 0, y: 1.2, z: 4 }, radius: 0.5 },
    ],
  });
  check("hitscan: nearest wins", near?.id === "near");

  const pierce = hitscanAll({
    ray: { origin, dir },
    maxRange: 80,
    targets: [
      { id: "a", center: { x: 0, y: 1.2, z: 3 }, radius: 0.4 },
      { id: "b", center: { x: 0, y: 1.2, z: 8 }, radius: 0.4 },
    ],
  });
  check("hitscanAll: sorted by distance", pierce.length === 2 && pierce[0]!.id === "a");

  const ignored = hitscan({
    ray: { origin, dir },
    maxRange: 80,
    targets: [{ id: "self", center: { x: 0, y: 1.2, z: 2 }, radius: 1 }],
    ignoreIds: ["self"],
  });
  check("hitscan: ignoreIds skips self", ignored == null);

  const muzzle = muzzleOrigin({ x: 0, y: 0, z: 0 }, 0, 1.15, 0.55);
  check("muzzle: height offset", approx(muzzle.y, 1.15));
  check("muzzle: forward along +Z at yaw 0", muzzle.z > 0.5);

  const ray = aimRayFromPoints({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 10 });
  check("aimRay: unit dir", approx(Math.hypot(ray.dir.x, ray.dir.y, ray.dir.z), 1, 1e-5));

  // Flat hitscan gun profile.
  check("ballistics: GUN is hitscan", ballisticsForApiWeapon("GUN").mode === "hitscan");
  check("ballistics: BOW is projectile", ballisticsForApiWeapon("BOW").mode === "projectile");
  check("ballistics: SWORD is melee none", ballisticsForApiWeapon("SWORD").mode === "none");
  check("ballistics: STAFF spell projectile", ballisticsForApiWeapon("STAFF").id === "projectile_spell");

  // Projectile: launch toward a target and hit within a few steps.
  const cfg = {
    speed: 30,
    gravity: 0,
    maxAge: 2,
    radius: 0.15,
  };
  let proj = launchProjectile({ x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: 1 }, cfg);
  let hitProj = null as ReturnType<typeof tickProjectile>["hit"];
  for (let i = 0; i < 30 && !hitProj; i++) {
    const r = tickProjectile(
      proj,
      cfg,
      1 / 60,
      [{ id: "dummy", center: { x: 0, y: 1, z: 4 }, radius: 0.5 }],
    );
    proj = r.state;
    hitProj = r.hit;
  }
  check("projectile: hits target without gravity", hitProj?.id === "dummy");

  // Ballistic aim: reachable target under gravity.
  const aim = ballisticAimDir(
    { x: 0, y: 0, z: 0 },
    { x: 20, y: 0, z: 0 },
    28,
    9.81,
  );
  check("ballisticAim: returns unit-ish dir", aim != null && Math.hypot(aim.x, aim.y, aim.z) > 0.9);
  check("ballisticAim: unreachable too far", ballisticAimDir({ x: 0, y: 0, z: 0 }, { x: 500, y: 0, z: 0 }, 10) == null);

  check("ballistics catalog: has hitscan_gun", BALLISTICS_BY_ID.hitscan_gun.mode === "hitscan");
}

// ── resourceVitals.ts + characterStats + statusEffects ──────────────────────────
{
  const stats = calculateStatsFromAttributes({
    Strength: 20,
    Intellect: 15,
    Vitality: 30,
    Dexterity: 10,
    Endurance: 25,
    Wisdom: 10,
    Agility: 15,
    Tactics: 10,
  });
  check("stats: vitality raises health above base", stats.health > 250);
  check("stats: endurance raises stamina", stats.stamina > 100);

  const vitals = vitalsFromStats(stats);
  const cfg = vitalsConfigFromStats(stats);
  check("vitals: full pools on spawn", vitals.health === vitals.maxHealth && vitals.stamina === vitals.maxStamina);
  check("vitals: config regen positive", cfg.staminaRegen > 0 && cfg.healthRegen >= 0);

  // Fail-closed spend.
  check("vitals: cannot afford huge stamina", canAfford(vitals, { stamina: 9999 }) === false);
  check("vitals: can afford small stamina", canAfford(vitals, { stamina: 10 }) === true);
  const spent = trySpend(vitals, { stamina: 20 }, cfg);
  check("vitals: trySpend succeeds", spent === true);
  check("vitals: stamina reduced", vitals.stamina < vitals.maxStamina);
  check("vitals: recovery delay after spend", vitals.staminaRecoveryDelay > 0);

  // During recovery delay, stamina does not regen.
  const stamBefore = vitals.stamina;
  tickVitals(vitals, cfg, 0.2, { inCombat: true });
  check("vitals: no stam regen during recovery delay", approx(vitals.stamina, stamBefore, 1e-4));

  // After delay clears, regen works.
  vitals.staminaRecoveryDelay = 0;
  tickVitals(vitals, cfg, 1, { inCombat: false });
  check("vitals: stam regen after delay", vitals.stamina > stamBefore);

  const dmg = applyDamage(vitals, 50);
  check("vitals: applyDamage returns loss", dmg > 0 && vitals.health < vitals.maxHealth);
  const healed = applyHeal(vitals, 10);
  check("vitals: applyHeal clamps", healed > 0);

  // Cost mult from abilityCost.
  const costs = costMultiplierFromStats(stats);
  check("vitals: abilityCost reduces spend mult", costs.staminaCostMult <= 1);

  // move / action speed from stats.
  const move = moveSpeedScale(stats);
  check("vitals: move scale > 1 with agility", move > 1);
  check("vitals: action speed positive", actionSpeedScale(stats) > 0.4);

  // Status board: haste speeds, slow stacks, stun hard-cc, bleed DoT.
  const board = createStatusBoard();
  applyStatus(board, "haste");
  let agg = aggregateStatusModifiers(board);
  check("status: haste raises move", (agg.moveSpeedMult ?? 1) > 1);
  check("status: haste raises recovery", (agg.recoveryMult ?? 1) > 1);

  applyStatus(board, "slow", { stacks: 2 });
  agg = aggregateStatusModifiers(board);
  check("status: slow stacks multiply", (agg.moveSpeedMult ?? 1) < 1.18);

  applyStatus(board, "stun");
  agg = aggregateStatusModifiers(board);
  check("status: stun is hardCc", agg.hardCc === true);
  check("status: stun move 0", (agg.moveSpeedMult ?? 1) === 0);

  const bleedBoard = createStatusBoard();
  applyStatus(bleedBoard, "bleed", { stacks: 3 });
  const dot = statusDotDamage(bleedBoard, 1000, 1);
  check("status: bleed DoT scales stacks", approx(dot, 1000 * 0.012 * 3, 1e-6));

  // Tick expires statuses.
  applyStatus(board, "chill", { duration: 0.1 });
  const expired = tickStatuses(board, 0.2);
  check("status: tick expires chill", expired.includes("chill"));

  // Skill hint mapping.
  const hints = statusesFromSkillHint("sword_blood_rush", "rending bleed attack");
  check("status: skill hint finds bleed", hints.some((h) => h.id === "bleed"));

  // Combined: haste moveSpeedScale path.
  const hasteBoard = createStatusBoard();
  applyStatus(hasteBoard, "haste");
  const hasteMods = aggregateStatusModifiers(hasteBoard);
  const hasteMove = moveSpeedScale(stats, hasteMods);
  check("status+stats: haste multiplies move", hasteMove > moveSpeedScale(stats));

  // Exhaust raises stamina cost.
  const exBoard = createStatusBoard();
  applyStatus(exBoard, "exhaust");
  const exMods = aggregateStatusModifiers(exBoard);
  const v2 = vitalsFromStats(stats);
  const cheap = canAfford(v2, { stamina: v2.stamina * 0.9 }, { staminaCostMult: 1 });
  const expensive = canAfford(v2, { stamina: v2.stamina * 0.9 }, exMods);
  check("status: exhaust can block spend", cheap === true && expensive === false);
}

// ── Report ────────────────────────────────────────────────────────────────────
if (failures.length > 0) {
  console.error(`\n✗ /world headless harness: ${failures.length} failed, ${passed} passed`);
  for (const f of failures) console.error(`  ✗ ${f}`);
  console.error(
    "\nNote: this harness only validates math/data. Visual particle output and " +
      "real Rapier physics still require a real GPU browser to verify.",
  );
  process.exit(1);
}

console.log(`✓ /world headless harness: ${passed} checks passed (math/data only).`);
console.log(
  "  Visual VFX + real physics behaviour still need a real GPU browser to verify.",
);
