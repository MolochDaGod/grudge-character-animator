import {
  forwardRef,
  useImperativeHandle,
  useMemo,
  useRef,
} from "react";
import { useFrame } from "@react-three/fiber";
import type { RapierRigidBody } from "@react-three/rapier";
import * as THREE from "three";
import { fireProductionSkillVfx } from "./fantasyVfx";
import {
  camState,
  getDummyBodies,
  getPropBodies,
  groundSurface,
  playerPos,
  requestGroundSlam,
  skillCast,
  skillVfxCast,
  type SkillVfxCastPayload,
} from "./worldStore";
import { skillNodeById } from "./skillVfx";
import {
  vfxConfigForBaked,
  vfxConfigForSkillId,
  type SkillVfxConfig,
  type StartAnchor,
} from "./skillVfx";
import { aoeImpulse, waveImpulse } from "@workspace/game-content";

// ── In-world weapon-skill VFX runtime ─────────────────────────────────────────
//
// The play-mode VFX seam. NO import of the lab's `useSkillEffects` — this is the
// world's own equivalent: a small pool of self-cleaning event slots driven from
// the `skillVfxCast` singleton. Each cast plays the authored sequence:
//
//   charge (wind-up at the hands during the cast timer)
//     → cast flash (release burst at the player)
//     → travel (a projectile / arrow / spline orb to the target)
//     → impact (burst + ground ring at the landing point)
//     → AoE physics (radial knockback to the dummy bodies, with falloff)
//
// All particles are raw THREE.BufferAttribute point pools (no new library),
// additively blended, integrated in useFrame, and recycled per event — so firing
// the same slot again just reseeds its buffers. A monotonic event id from the
// store means overlapping casts each get an independent lifecycle.

const SLOTS = 6; // max concurrent casts before the oldest is recycled
const CHARGE_COUNT = 36;
const BURST_COUNT = 130;
const TRAIL_COUNT = 26;

const HANDS_Y = 1.15; // chest/hands height above the feet origin
const IMPACT_FADE = 0.85; // seconds for the impact burst to fade
const RING_FADE = 0.7; // seconds for the ground ring to fade
const GRAVITY = -7;
const AFTER_GHOSTS_MAX = 8;

// ── Start-position anchors (where a cast emits from on the caster) ─────────────
// Height above the feet origin and how far forward of it, per anchor. Read
// defensively (older persisted overrides predate these fields) → default "hand".
const START_ANCHOR_Y: Record<StartAnchor, number> = {
  feet: 0.18,
  hand: 1.0,
  chest: HANDS_Y,
  weaponTip: 1.32,
};
const START_ANCHOR_FWD: Record<StartAnchor, number> = {
  feet: 0,
  hand: 0.32,
  chest: 0.18,
  weaponTip: 0.7,
};

function startAnchorOf(cfg: SkillVfxConfig): StartAnchor {
  const a = cfg.travel.startAnchor;
  return a === "feet" || a === "hand" || a === "chest" || a === "weaponTip" ? a : "hand";
}

// Resolve the start (emission) point into `out` from the caster origin + facing.
function resolveStart(
  out: THREE.Vector3,
  origin: THREE.Vector3,
  dir: THREE.Vector3,
  cfg: SkillVfxConfig,
): void {
  const a = startAnchorOf(cfg);
  out
    .copy(origin)
    .addScaledVector(dir, START_ANCHOR_FWD[a])
    .setY(origin.y + START_ANCHOR_Y[a]);
}

// ── Weapon slash crescent (the blade-arc / force-wave) ────────────────────────
const SLASH_SEGMENTS = 56; // angular resolution of the crescent band
const SLASH_INNER = 0.42; // inner/outer radius ratio (a crescent, not a full disc)
const SLASH_Y = 0.12; // height of the crescent above the ground
const WAVE_SPEED = 14; // m/s the wave front sweeps outward (sets its duration)
const WAVE_MIN_DUR = 0.14; // clamp so even a tiny blade-flick is visible
const WAVE_MAX_DUR = 0.5; // clamp so a long wave doesn't linger

const tmpVec = new THREE.Vector3();

// Read the slash params defensively — older persisted overrides predate the
// reach/arc/wave/knockback fields, so fall back to sensible defaults.
function afterimageParams(cfg: SkillVfxConfig): {
  enabled: boolean;
  color: string;
  count: number;
  spacingMs: number;
  fadeMs: number;
  scale: number;
} {
  const a = cfg.afterimage;
  if (!a) {
    return { enabled: false, color: "#fff0c0", count: 0, spacingMs: 50, fadeMs: 350, scale: 0.9 };
  }
  return {
    enabled: a.enabled,
    color: a.color,
    count: typeof a.count === "number" ? Math.max(0, Math.floor(a.count)) : 4,
    spacingMs: typeof a.spacingMs === "number" ? a.spacingMs : 50,
    fadeMs: typeof a.fadeMs === "number" ? a.fadeMs : 350,
    scale: typeof a.scale === "number" ? a.scale : 0.9,
  };
}

function slashParams(cfg: SkillVfxConfig): {
  enabled: boolean;
  color: string;
  reach: number;
  halfAngle: number;
  wave: boolean;
  knockback: number;
} {
  const s = cfg.slashTrail;
  return {
    enabled: s.enabled,
    color: s.color,
    reach: typeof s.reach === "number" ? Math.max(0.2, s.reach) : 1.6,
    halfAngle: THREE.MathUtils.degToRad((typeof s.arcDeg === "number" ? s.arcDeg : 150) / 2),
    wave: typeof s.wave === "boolean" ? s.wave : true,
    knockback: typeof s.knockback === "number" ? s.knockback : 5,
  };
}

// Build a unit crescent band centred on +Z, lying flat in the XZ plane (y=0),
// spanning ±halfAngle. The mesh is scaled to the wave's current radius and
// rotated to face the swing direction, so one geometry serves any reach.
function buildCrescent(halfAngle: number): THREE.BufferGeometry {
  const pos: number[] = [];
  for (let i = 0; i < SLASH_SEGMENTS; i++) {
    const a0 = -halfAngle + (2 * halfAngle * i) / SLASH_SEGMENTS;
    const a1 = -halfAngle + (2 * halfAngle * (i + 1)) / SLASH_SEGMENTS;
    const si0 = Math.sin(a0);
    const ci0 = Math.cos(a0);
    const si1 = Math.sin(a1);
    const ci1 = Math.cos(a1);
    const ix0 = si0 * SLASH_INNER;
    const iz0 = ci0 * SLASH_INNER;
    const ox0 = si0;
    const oz0 = ci0;
    const ix1 = si1 * SLASH_INNER;
    const iz1 = ci1 * SLASH_INNER;
    const ox1 = si1;
    const oz1 = ci1;
    // Two triangles per segment (inner0, outer0, outer1) + (inner0, outer1, inner1).
    pos.push(ix0, 0, iz0, ox0, 0, oz0, ox1, 0, oz1);
    pos.push(ix0, 0, iz0, ox1, 0, oz1, ix1, 0, iz1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  return g;
}

export interface VfxSlotHandle {
  fire: (payload: SkillVfxCastPayload) => void;
}

interface SlotState {
  active: boolean;
  t: number;
  castT: number;
  travelDur: number;
  impactT: number;
  fired: boolean;
  impacted: boolean;
  // Slash crescent / force-wave lifecycle.
  waveT: number; // seconds elapsed since the wave was launched
  waveDur: number; // total wave lifetime (0 = inactive)
  waveReach: number; // metres the front travels
  waveHalf: number; // half-angle of the crescent (radians)
  waveYaw: number; // facing yaw of the swing
  waveKnock: number; // outward impulse magnitude
  waveHit: Set<object>; // dummy bodies already shoved by this wave
  cfg: SkillVfxConfig | null;
  origin: THREE.Vector3;
  dir: THREE.Vector3;
  start: THREE.Vector3; // emission point (start-anchor position)
  end: THREE.Vector3; // impact centre (chest height)
  ground: THREE.Vector3; // impact centre on the ground
  // Afterimage ghost trail during dash/leap skills.
  afterSpawned: number;
  afterNextAt: number;
  afterYaw: number;
  afterGhosts: Array<{
    active: boolean;
    age: number;
    life: number;
    x: number;
    y: number;
    z: number;
    scale: number;
    color: string;
  }>;
}

// Every dynamic body a skill's knockback can shove: the lab dummies AND the
// sandbox props (crates/boulders). The wave's per-body hit Set keys off these
// objects, so any registered body works the same way.
function knockbackTargets(): RapierRigidBody[] {
  return [...getDummyBodies(), ...getPropBodies()];
}

// Apply the radial AoE knockback to every dynamic body inside the radius (lab
// dummies + sandbox props). Matches the force-blast convention:
// impulse = dir * speed * falloff * mass.
function applyAoeImpulse(center: THREE.Vector3, cfg: SkillVfxConfig): void {
  const params = {
    radius: cfg.aoe.radius,
    impulse: cfg.physics.impulse,
    up: cfg.physics.up,
    falloff: cfg.physics.falloff,
  };
  for (const body of knockbackTargets()) {
    const t = body.translation();
    const imp = aoeImpulse(center.x, center.z, t.x, t.z, body.mass() || 1, params);
    if (imp) body.applyImpulse(imp, true);
  }
}

// One reusable VFX event slot: charge pool + burst pool + travel trail + ground
// ring + flash light, all driven by an internal state machine.
const VfxSlot = forwardRef<VfxSlotHandle>(function VfxSlot(_props, ref) {
  const chargePos = useMemo(() => new Float32Array(CHARGE_COUNT * 3), []);
  const chargeBase = useRef(new Float32Array(CHARGE_COUNT * 3)); // orbit seeds
  const burstPos = useMemo(() => new Float32Array(BURST_COUNT * 3), []);
  const burstVel = useRef(new Float32Array(BURST_COUNT * 3));
  const trailPos = useMemo(() => new Float32Array(TRAIL_COUNT * 3), []);

  const chargeGeom = useRef<THREE.BufferGeometry>(null);
  const burstGeom = useRef<THREE.BufferGeometry>(null);
  const trailGeom = useRef<THREE.BufferGeometry>(null);
  const chargePts = useRef<THREE.Points>(null);
  const burstPts = useRef<THREE.Points>(null);
  const trailPts = useRef<THREE.Points>(null);
  const slashMesh = useRef<THREE.Mesh>(null);
  // The crescent geometry is rebuilt only when the arc width changes.
  const slashArc = useRef(-1);
  const ringRef = useRef<THREE.Mesh>(null);
  const flashRef = useRef<THREE.PointLight>(null);
  const travelGroup = useRef<THREE.Group>(null);
  const afterGroup = useRef<THREE.Group>(null);
  const afterMeshes = useRef<(THREE.Mesh | null)[]>([]);

  const st = useRef<SlotState>({
    active: false,
    t: 0,
    castT: 0,
    travelDur: 0,
    impactT: 0,
    fired: false,
    impacted: false,
    waveT: 0,
    waveDur: 0,
    waveReach: 0,
    waveHalf: 0,
    waveYaw: 0,
    waveKnock: 0,
    waveHit: new Set<object>(),
    cfg: null,
    origin: new THREE.Vector3(),
    dir: new THREE.Vector3(0, 0, 1),
    start: new THREE.Vector3(),
    end: new THREE.Vector3(),
    ground: new THREE.Vector3(),
    afterSpawned: 0,
    afterNextAt: 0,
    afterYaw: 0,
    afterGhosts: Array.from({ length: AFTER_GHOSTS_MAX }, () => ({
      active: false,
      age: 0,
      life: 0.35,
      x: 0,
      y: 0,
      z: 0,
      scale: 0.9,
      color: "#fff0c0",
    })),
  });

  useImperativeHandle(ref, () => ({
    fire(payload: SkillVfxCastPayload) {
      const cfg = payload.config;
      const s = st.current;
      s.active = true;
      s.t = 0;
      s.fired = false;
      s.impacted = false;
      s.waveDur = 0;
      s.waveT = 0;
      s.waveHit.clear();
      s.cfg = cfg;
      s.origin.copy(payload.origin);
      s.dir.copy(payload.dir).setY(0);
      if (s.dir.lengthSq() < 1e-6) s.dir.set(0, 0, 1);
      s.dir.normalize();

      s.castT = Math.max(0, cfg.castTimeMs / 1000);
      const travelling = cfg.travel.mode !== "none" && !cfg.aoe.aroundPlayer;
      s.travelDur = travelling
        ? Math.max(0.05, cfg.travel.distance / Math.max(1, cfg.travel.speed))
        : 0;
      s.impactT = s.castT + s.travelDur;

      // Start position (emission point) from the configured anchor.
      resolveStart(s.start, s.origin, s.dir, cfg);

      // End position (impact centre) from the configured end anchor. A
      // non-travelling / around-player cast, or an explicit "atPlayer" end,
      // resolves at the start; "ground" drops the downrange point to the floor;
      // "forward" lands downrange at chest height.
      const endAnchor = cfg.travel.endAnchor ?? "forward";
      const downrange = !cfg.aoe.aroundPlayer && cfg.travel.mode !== "none" && endAnchor !== "atPlayer";
      if (!downrange) {
        s.end.copy(s.start);
      } else if (endAnchor === "ground") {
        s.end.copy(s.origin).addScaledVector(s.dir, cfg.travel.distance).setY(0.12);
      } else {
        s.end.copy(s.origin).addScaledVector(s.dir, cfg.travel.distance).setY(HANDS_Y * 0.6);
      }
      s.ground.set(s.end.x, 0.03, s.end.z);

      // Seed the charge pool: a tight orbit cloud at the hands that contracts.
      for (let i = 0; i < CHARGE_COUNT; i++) {
        const ix = i * 3;
        const a = Math.random() * Math.PI * 2;
        const r = 0.35 + Math.random() * 0.5;
        chargeBase.current[ix] = Math.cos(a) * r;
        chargeBase.current[ix + 1] = (Math.random() - 0.5) * 0.7;
        chargeBase.current[ix + 2] = Math.sin(a) * r;
      }
      // Hide burst/trail/slash until release.
      if (burstPts.current) burstPts.current.visible = false;
      if (trailPts.current) trailPts.current.visible = false;
      if (slashMesh.current) slashMesh.current.visible = false;
      if (ringRef.current) ringRef.current.visible = false;

      const ai = afterimageParams(cfg);
      s.afterSpawned = 0;
      s.afterNextAt = 0;
      s.afterYaw = Math.atan2(s.dir.x, s.dir.z);
      for (const g of s.afterGhosts) g.active = false;
      for (const m of afterMeshes.current) {
        if (m) m.visible = false;
      }
      if (afterGroup.current) afterGroup.current.visible = ai.enabled;
    },
  }));

  // Launch the slash crescent: a glowing blade-arc on the ground in front of the
  // player that expands to `reach` and (when a wave) shoves dummies as it passes.
  const launchWave = (origin: THREE.Vector3, dir: THREE.Vector3, cfg: SkillVfxConfig): void => {
    const sp = slashParams(cfg);
    const s = st.current;
    s.waveReach = sp.reach;
    s.waveHalf = sp.halfAngle;
    s.waveKnock = sp.wave ? sp.knockback : 0;
    s.waveYaw = Math.atan2(dir.x, dir.z); // +Z-centred crescent → face dir
    s.waveDur = THREE.MathUtils.clamp(sp.reach / WAVE_SPEED, WAVE_MIN_DUR, WAVE_MAX_DUR);
    s.waveT = 0;
    s.waveHit.clear();

    const mesh = slashMesh.current;
    if (!mesh) return;
    // Rebuild the crescent geometry only if its arc width changed.
    if (slashArc.current !== sp.halfAngle) {
      mesh.geometry.dispose();
      mesh.geometry = buildCrescent(sp.halfAngle);
      slashArc.current = sp.halfAngle;
    }
    mesh.position.set(origin.x, SLASH_Y, origin.z);
    mesh.rotation.set(0, s.waveYaw, 0);
    mesh.scale.setScalar(0.001);
    mesh.visible = true;
    const mat = mesh.material as THREE.MeshBasicMaterial;
    mat.color.set(sp.color);
    mat.opacity = 1;
  };

  // Shove every body (dummy or sandbox prop) the wave front has just reached
  // (each body hit once).
  const applyWaveImpulse = (origin: THREE.Vector3, frontR: number): void => {
    const s = st.current;
    if (s.waveKnock <= 0) return;
    for (const body of knockbackTargets()) {
      if (s.waveHit.has(body)) continue;
      const t = body.translation();
      const imp = waveImpulse(
        origin.x,
        origin.z,
        t.x,
        t.z,
        body.mass() || 1,
        frontR,
        s.waveYaw,
        s.waveHalf,
        s.waveKnock,
      );
      if (!imp) continue;
      // Each body is shoved only once per wave.
      s.waveHit.add(body);
      body.applyImpulse(imp, true);
    }
  };

  // Seed an outward burst (cast flash or impact) around `center` into burstPos.
  const seedBurst = (center: THREE.Vector3, speed: number): void => {
    const vel = burstVel.current;
    for (let i = 0; i < BURST_COUNT; i++) {
      const ix = i * 3;
      burstPos[ix] = center.x;
      burstPos[ix + 1] = center.y;
      burstPos[ix + 2] = center.z;
      // Random direction on a hemisphere (biased upward).
      const a = Math.random() * Math.PI * 2;
      const up = Math.random();
      const horiz = Math.sqrt(1 - up * up);
      vel[ix] = Math.cos(a) * horiz * speed * (0.5 + Math.random());
      vel[ix + 1] = up * speed * (0.4 + Math.random() * 0.8);
      vel[ix + 2] = Math.sin(a) * horiz * speed * (0.5 + Math.random());
    }
    if (burstGeom.current) {
      (burstGeom.current.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
    }
  };

  useFrame((_, rawDelta) => {
    const s = st.current;
    if (!s.active || !s.cfg) return;
    const cfg = s.cfg;
    const delta = Math.min(rawDelta, 0.05);
    s.t += delta;

    // ── Afterimage ghosts (dash/leap motion trail) ───────────────────────────
    const ai = afterimageParams(cfg);
    if (ai.enabled && s.afterSpawned < ai.count && s.t >= s.afterNextAt) {
      const slot = s.afterGhosts.find((g) => !g.active);
      if (slot) {
        const back = s.afterSpawned * 0.55;
        slot.active = true;
        slot.age = 0;
        slot.life = ai.fadeMs / 1000;
        slot.scale = ai.scale;
        slot.color = ai.color;
        slot.x = s.origin.x - s.dir.x * back;
        slot.y = s.origin.y + 0.95;
        slot.z = s.origin.z - s.dir.z * back;
        s.afterSpawned++;
        s.afterNextAt = s.t + ai.spacingMs / 1000;
      }
    }
    const ag = afterGroup.current;
    if (ag && ai.enabled) {
      ag.visible = true;
      let ghostIdx = 0;
      for (const g of s.afterGhosts) {
        const mesh = afterMeshes.current[ghostIdx];
        ghostIdx++;
        if (!mesh) continue;
        if (!g.active) {
          mesh.visible = false;
          continue;
        }
        g.age += delta;
        const p = Math.min(1, g.age / g.life);
        mesh.visible = true;
        mesh.position.set(g.x, g.y, g.z);
        mesh.rotation.set(0, s.afterYaw, 0);
        mesh.scale.setScalar(g.scale * (1 - p * 0.15));
        const mat = mesh.material as THREE.MeshBasicMaterial;
        mat.color.set(g.color);
        mat.opacity = (1 - p) * 0.55;
        if (p >= 1) {
          g.active = false;
          mesh.visible = false;
        }
      }
    } else if (ag) {
      ag.visible = false;
    }

    // ── Charge wind-up (during the cast timer) ───────────────────────────────
    const charging = s.t < s.castT;
    const cp = chargePts.current;
    if (cfg.charge.enabled && charging && cp) {
      cp.visible = true;
      const prog = s.castT > 0 ? s.t / s.castT : 1; // 0..1 contracts inward
      const shrink = 1 - prog * 0.8;
      const spin = s.t * 5;
      const cx = s.start.x;
      const cy = s.start.y;
      const cz = s.start.z;
      for (let i = 0; i < CHARGE_COUNT; i++) {
        const ix = i * 3;
        const bx = chargeBase.current[ix];
        const bz = chargeBase.current[ix + 2];
        const cos = Math.cos(spin);
        const sin = Math.sin(spin);
        chargePos[ix] = cx + (bx * cos - bz * sin) * shrink;
        chargePos[ix + 1] = cy + chargeBase.current[ix + 1] * shrink;
        chargePos[ix + 2] = cz + (bx * sin + bz * cos) * shrink;
      }
      if (chargeGeom.current) {
        (chargeGeom.current.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
      }
      const mat = cp.material as THREE.PointsMaterial;
      mat.color.set(cfg.charge.color);
      mat.size = cfg.charge.size;
      mat.opacity = 0.4 + 0.6 * prog;
    } else if (cp) {
      cp.visible = false;
    }

    // ── Release: cast flash + start travel/trail ─────────────────────────────
    if (!s.fired && s.t >= s.castT) {
      s.fired = true;
      if (cfg.cast.enabled) {
        tmpVec.copy(s.start);
        seedBurst(tmpVec, 6);
        if (burstPts.current) {
          burstPts.current.visible = true;
          const mat = burstPts.current.material as THREE.PointsMaterial;
          mat.color.set(cfg.cast.color);
          mat.size = cfg.cast.size;
          mat.opacity = 1;
        }
      }
      const flash = flashRef.current;
      if (flash) {
        flash.color.set(cfg.cast.color);
        flash.position.copy(s.start);
        flash.intensity = 8;
      }
      // Weapon slash crescent / force wave — launched at the player on release.
      if (cfg.slashTrail.enabled) {
        launchWave(s.origin, s.dir, cfg);
      }
    }

    // ── Travel (projectile / arrow / spline orb) ─────────────────────────────
    const tg = travelGroup.current;
    const travelling = s.travelDur > 0;
    if (travelling && s.fired && s.t < s.impactT && tg) {
      tg.visible = true;
      const p = (s.t - s.castT) / s.travelDur; // 0..1 along the path
      // Fly from the anchored start to the anchored end (start/end positions).
      tmpVec.lerpVectors(s.start, s.end, p);
      if (cfg.travel.mode === "spline") tmpVec.y += Math.sin(p * Math.PI) * cfg.travel.arc;
      tg.position.copy(tmpVec);
      const head = tg.children[0] as THREE.Mesh | undefined;
      if (head) {
        const mat = head.material as THREE.MeshBasicMaterial;
        mat.color.set(cfg.travel.color);
        const sScale = cfg.travel.mode === "spline" ? 0.22 : 0.17;
        head.scale.setScalar(sScale);
      }
      // Trail: trailing dots behind the head.
      for (let i = 0; i < TRAIL_COUNT; i++) {
        const ix = i * 3;
        const back = (i / TRAIL_COUNT) * 0.9;
        trailPos[ix] = tmpVec.x - s.dir.x * back + (Math.random() - 0.5) * 0.12;
        trailPos[ix + 1] = tmpVec.y + (Math.random() - 0.5) * 0.12;
        trailPos[ix + 2] = tmpVec.z - s.dir.z * back + (Math.random() - 0.5) * 0.12;
      }
      if (trailGeom.current) {
        (trailGeom.current.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
      }
      if (trailPts.current) {
        trailPts.current.visible = true;
        const mat = trailPts.current.material as THREE.PointsMaterial;
        mat.color.set(cfg.travel.color);
        mat.opacity = 1;
      }
    } else if (tg) {
      tg.visible = false;
      if (trailPts.current) trailPts.current.visible = false;
    }

    // ── Impact: burst + ground ring + AoE physics ────────────────────────────
    if (!s.impacted && s.t >= s.impactT) {
      s.impacted = true;
      if (cfg.impact.enabled) {
        seedBurst(s.end, 7 + cfg.aoe.radius);
        if (burstPts.current) {
          burstPts.current.visible = true;
          const mat = burstPts.current.material as THREE.PointsMaterial;
          mat.color.set(cfg.impact.color);
          mat.size = cfg.impact.size;
          mat.opacity = 1;
        }
      }
      const flash = flashRef.current;
      if (flash) {
        flash.color.set(cfg.impact.color);
        flash.position.copy(s.end);
        flash.intensity = 12;
      }
      if (cfg.ground.enabled && ringRef.current) {
        ringRef.current.visible = true;
        ringRef.current.position.copy(s.ground);
        const mat = ringRef.current.material as THREE.MeshBasicMaterial;
        mat.color.set(cfg.ground.color);
        mat.opacity = 0.85;
        ringRef.current.scale.setScalar(0.4);
      }
      if (cfg.ground.enabled && cfg.physics.impulse >= 7) {
        requestGroundSlam(s.ground, {
          color: cfg.ground.color,
          radius: cfg.aoe.radius,
          meteor: cfg.physics.up >= 3,
          debrisCount: Math.round(28 + cfg.aoe.radius * 6),
        });
      }
      applyAoeImpulse(s.end, cfg);
    }

    // ── Burst integration + fades after the release/impact ───────────────────
    const bp = burstPts.current;
    if (bp && bp.visible) {
      const vel = burstVel.current;
      for (let i = 0; i < BURST_COUNT; i++) {
        const ix = i * 3;
        vel[ix + 1] += GRAVITY * delta;
        burstPos[ix] += vel[ix] * delta;
        burstPos[ix + 1] += vel[ix + 1] * delta;
        burstPos[ix + 2] += vel[ix + 2] * delta;
      }
      if (burstGeom.current) {
        (burstGeom.current.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
      }
      const mat = bp.material as THREE.PointsMaterial;
      mat.opacity = Math.max(0, mat.opacity - delta / IMPACT_FADE);
      if (mat.opacity <= 0.01) bp.visible = false;
    }

    // Ground ring shockwave expand + fade.
    const ring = ringRef.current;
    if (ring && ring.visible) {
      ring.scale.setScalar(ring.scale.x + (cfg.aoe.radius * delta) / RING_FADE);
      const mat = ring.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.max(0, mat.opacity - delta / RING_FADE);
      if (mat.opacity <= 0.01) ring.visible = false;
    }

    // Weapon slash crescent: expand the front to `reach`, fade out, and shove
    // dummies as the front sweeps over them.
    const slash = slashMesh.current;
    if (s.waveDur > 0 && slash && slash.visible) {
      s.waveT += delta;
      const p = Math.min(1, s.waveT / s.waveDur);
      // Ease-out so the front shoots out fast then settles.
      const eased = 1 - (1 - p) * (1 - p);
      const frontR = Math.max(0.05, eased * s.waveReach);
      slash.scale.setScalar(frontR);
      const mat = slash.material as THREE.MeshBasicMaterial;
      mat.opacity = (1 - p) * (1 - p); // bright at launch, gone at the end
      applyWaveImpulse(s.origin, frontR);
      if (p >= 1) {
        slash.visible = false;
        s.waveDur = 0;
      }
    }

    // Flash decay.
    const flash = flashRef.current;
    if (flash && flash.intensity > 0) {
      flash.intensity = Math.max(0, flash.intensity - delta * 30);
    }

    // ── Retire the slot once everything has finished ─────────────────────────
    const burstDone = !bp || !bp.visible;
    const ringDone = !ring || !ring.visible;
    const ghostsDone = !s.afterGhosts.some((g) => g.active);
    if (
      s.t > s.impactT + Math.max(IMPACT_FADE, RING_FADE) + 0.1 &&
      burstDone &&
      ringDone &&
      ghostsDone
    ) {
      s.active = false;
      s.cfg = null;
      if (cp) cp.visible = false;
      if (tg) tg.visible = false;
    }
  });

  return (
    <group>
      {/* Charge wind-up cloud (orbits the hands during the cast timer). */}
      <points ref={chargePts} frustumCulled={false} visible={false}>
        <bufferGeometry ref={chargeGeom}>
          <bufferAttribute attach="attributes-position" args={[chargePos, 3]} />
        </bufferGeometry>
        <pointsMaterial
          transparent
          depthWrite={false}
          sizeAttenuation
          toneMapped={false}
          blending={THREE.AdditiveBlending}
          size={0.08}
        />
      </points>

      {/* Cast/impact burst (reseeded on release and again on impact). */}
      <points ref={burstPts} frustumCulled={false} visible={false}>
        <bufferGeometry ref={burstGeom}>
          <bufferAttribute attach="attributes-position" args={[burstPos, 3]} />
        </bufferGeometry>
        <pointsMaterial
          transparent
          depthWrite={false}
          sizeAttenuation
          toneMapped={false}
          blending={THREE.AdditiveBlending}
          size={0.12}
        />
      </points>

      {/* Travelling projectile head + trailing dots. */}
      <group ref={travelGroup} visible={false}>
        <mesh>
          <sphereGeometry args={[0.16, 12, 10]} />
          <meshBasicMaterial color="#ffffff" toneMapped={false} transparent opacity={0.9} />
        </mesh>
      </group>
      <points ref={trailPts} frustumCulled={false} visible={false}>
        <bufferGeometry ref={trailGeom}>
          <bufferAttribute attach="attributes-position" args={[trailPos, 3]} />
        </bufferGeometry>
        <pointsMaterial
          transparent
          depthWrite={false}
          sizeAttenuation
          toneMapped={false}
          blending={THREE.AdditiveBlending}
          size={0.14}
        />
      </points>

      {/* Weapon slash crescent / force wave (a glowing blade-arc on the ground
          that expands outward to its reach on swing). */}
      <mesh ref={slashMesh} frustumCulled={false} visible={false}>
        <bufferGeometry />
        <meshBasicMaterial
          transparent
          opacity={0}
          side={THREE.DoubleSide}
          depthWrite={false}
          toneMapped={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* Ground AoE ring decal (expands + fades on impact). */}
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.55, 0.78, 48]} />
        <meshBasicMaterial
          transparent
          opacity={0}
          side={THREE.DoubleSide}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      <pointLight ref={flashRef} intensity={0} distance={8} decay={2} />

      {/* Dash/leap afterimage silhouettes (staggered ghost capsules). */}
      <group ref={afterGroup} visible={false}>
        {Array.from({ length: AFTER_GHOSTS_MAX }, (_, i) => (
          <mesh
            key={i}
            ref={(m) => {
              afterMeshes.current[i] = m;
            }}
            visible={false}
            frustumCulled={false}
          >
            <capsuleGeometry args={[0.26, 0.82, 4, 8]} />
            <meshBasicMaterial
              transparent
              opacity={0}
              depthWrite={false}
              toneMapped={false}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
});

/**
 * Mounts the VFX slot pool and pumps `skillVfxCast` events into a free slot
 * (round-robin recycle). Lives inside <Physics> so the AoE knockback can act on
 * the dummy bodies.
 */
const bridgeDir = new THREE.Vector3();

export function SkillVfxOverlay() {
  const slots = useRef<(VfxSlotHandle | null)[]>([]);
  const tokenRef = useRef(skillVfxCast.token);
  const skillTokenRef = useRef(skillCast.token);
  const nextRef = useRef(0);
  const slotEls = useMemo(
    () =>
      Array.from({ length: SLOTS }, (_, i) => (
        <VfxSlot
          key={i}
          ref={(h) => {
            slots.current[i] = h;
          }}
        />
      )),
    [],
  );

  const fireSlot = (payload: SkillVfxCastPayload): void => {
    const i = nextRef.current % SLOTS;
    nextRef.current++;
    slots.current[i]?.fire(payload);
  };

  useFrame(() => {
    // (1) Explicit VFX cast — the editor's Test/Fire with an exact config.
    if (skillVfxCast.token !== tokenRef.current) {
      tokenRef.current = skillVfxCast.token;
      if (skillVfxCast.payload) fireSlot(skillVfxCast.payload);
    }

    // (2) Bridge: a normal animation cast (HUD / hotkey) that maps to a weapon
    // skill plays that skill's authored VFX too, at the live player pos + facing.
    // Casters that fire their own VFX set `skillCast.vfx = false` to opt out.
    if (skillCast.token !== skillTokenRef.current) {
      skillTokenRef.current = skillCast.token;
      if (skillCast.vfx && skillCast.rel) {
        // Identity first: resolve by the exact skill id when the caster knows it
        // (HUD/hotkey casts), so skills sharing a clip each play THEIR own VFX.
        // Only fall back to the lossy clip→skill bridge when no id was supplied.
        const cfg = skillCast.skillId
          ? (vfxConfigForSkillId(skillCast.skillId) ?? vfxConfigForBaked(skillCast.rel))
          : vfxConfigForBaked(skillCast.rel);
        if (cfg) {
          const yaw = camState.yaw;
          bridgeDir.set(-Math.sin(yaw), 0, -Math.cos(yaw));
          fireSlot({
            id: skillCast.token,
            config: cfg,
            origin: playerPos.clone(),
            dir: bridgeDir.clone(),
          });
          if (skillCast.skillId) {
            fireProductionSkillVfx(skillCast.skillId);
          }
        }
      }
    }
  });

  return <>{slotEls}</>;
}
