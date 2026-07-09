// ── Fantasy VFX deploy bridge (Effect Library → live /world scene) ───────────
//
// Resolves catalog entries into SkillVfxOverlay casts and timed WorldVfxLayer
// hand/aura attachments (start → finish, then removed). Used by Effect Library
// and sandbox keyboard shortcuts.

import * as THREE from "three";
import {
  effectIdForSkill,
  isPersistentCatalogEffect,
  slideOnGround,
  spellSpriteForAnimationId,
  vfxCatalogById,
  vfxProfileForCatalogEntry,
  type VfxCatalogEntry,
  type VfxDeployTarget,
} from "@workspace/game-content";
import {
  camState,
  clearEffectLibraryDeploys,
  clearEphemeralAura,
  getDummyBodies,
  groundSurface,
  noteEffectLibraryDeploy,
  playerPos,
  requestFireDragon,
  requestFireWisp,
  requestFrostWave,
  requestGetsuga,
  requestGroundSlam,
  requestMoonBeam,
  requestSkillVfx,
  requestSpellSprite,
  requestEphemeralAura,
  requestVfxSlash,
  setFantasyPersistent,
  setVfxAura,
  softLockTargetPos,
  type SkillVfxCastPayload,
} from "./worldStore";
import { skillNodeById } from "./skillVfx";

const DUMMY_DEFAULT = new THREE.Vector3(0, 0, -5.5);

function snapToGround(point: THREE.Vector3, lift = 0.04): THREE.Vector3 {
  const n = groundSurface.normal;
  point.y = slideOnGround(
    point.x,
    point.z,
    groundSurface.groundY || point.y,
    n.x,
    n.y,
    n.z,
    lift,
  );
  return point;
}

export function facingDir(out = new THREE.Vector3()): THREE.Vector3 {
  const yaw = camState.yaw;
  return out.set(-Math.sin(yaw), 0, -Math.cos(yaw));
}

function resolveOrigin(
  target: VfxDeployTarget,
  point: THREE.Vector3 | null,
): THREE.Vector3 {
  if (target === "point" && point) return point.clone();
  if (target === "dummy") {
    const lock = softLockTargetPos();
    if (lock) return new THREE.Vector3(lock.x, lock.y, lock.z);
    return DUMMY_DEFAULT.clone();
  }
  return playerPos.clone();
}

function resolveDir(origin: THREE.Vector3, target: VfxDeployTarget): THREE.Vector3 {
  if (target === "caster") return facingDir();
  if (target === "dummy" || target === "auto") {
    const lock = softLockTargetPos();
    const dest = lock
      ? new THREE.Vector3(lock.x, lock.y, lock.z)
      : DUMMY_DEFAULT;
    const dir = dest.sub(origin);
    if (dir.lengthSq() < 0.01) return facingDir();
    return dir.normalize();
  }
  return facingDir();
}

function nearestDummy(
  point: THREE.Vector3,
  maxDist = 1.8,
): THREE.Vector3 | null {
  let best: THREE.Vector3 | null = null;
  let bestD = maxDist * maxDist;
  for (const body of getDummyBodies()) {
    const t = body.translation();
    const dx = t.x - point.x;
    const dz = t.z - point.z;
    const d2 = dx * dx + dz * dz;
    if (d2 < bestD) {
      bestD = d2;
      best = new THREE.Vector3(t.x, t.y, t.z);
    }
  }
  return best;
}

/** Classify a world click as caster, dummy, or floor point. */
export function resolveClickDeployTarget(
  point: THREE.Vector3,
): { target: VfxDeployTarget; point: THREE.Vector3 | null } {
  const dx = point.x - playerPos.x;
  const dz = point.z - playerPos.z;
  if (dx * dx + dz * dz < 1.6 * 1.6) {
    return { target: "caster", point: null };
  }
  const dummy = nearestDummy(point);
  if (dummy) return { target: "dummy", point: dummy };
  return { target: "point", point };
}

/** Fire a catalog effect into the live scene (particles + persistent layers). */
export function deployCatalogEffect(
  effectId: string,
  target: VfxDeployTarget = "auto",
  point: THREE.Vector3 | null = null,
): number | null {
  const entry = vfxCatalogById(effectId);
  if (!entry) return null;

  const resolvedTarget =
    target === "auto" ? entry.defaultDeploy : target;

  if (isPersistentCatalogEffect(effectId) && resolvedTarget === "caster") {
    setFantasyPersistent(effectId);
    // Hand-only HUD toggle; body Fire Aura uses fantasyPersistent alone.
    if (effectId === "fire_hand") setVfxAura(true);
    else if (effectId === "fire_aura") setVfxAura(false);
    const castOrigin = playerPos.clone();
    const dir = facingDir();
    const cfg = vfxProfileForCatalogEntry(entry);
    requestSkillVfx(cfg, castOrigin, dir);
    requestEphemeralAura(effectId);
    noteEffectLibraryDeploy();
    return null;
  }

  const origin = snapToGround(resolveOrigin(resolvedTarget, point));
  const dir = resolveDir(origin, resolvedTarget);

  if (entry.id === "fire_wisp") {
    const castOrigin = playerPos.clone();
    castOrigin.y += 1.1;
    const target = origin.clone();
    target.y += 1.1;
    requestFireWisp(castOrigin, target, {
      color: entry.color,
      secondaryColor: entry.secondaryColor ?? "#fff3b0",
    });
    noteEffectLibraryDeploy();
    return null;
  }

  if (entry.id === "fire_dragon") {
    const target = resolveOrigin(resolvedTarget === "caster" ? "dummy" : resolvedTarget, point);
    target.y += 1.1;
    requestFireDragon(target, {
      color: entry.color,
      scale: 1,
      meteorSize: 0.55,
    });
    noteEffectLibraryDeploy();
    return null;
  }

  if (entry.id === "frost_wave") {
    requestFrostWave(origin, {
      color: entry.color,
      crestColor: entry.secondaryColor ?? "#c9fbff",
    });
    if (entry.spellAnimationId && spellSpriteForAnimationId(entry.spellAnimationId)) {
      requestSpellSprite(entry.spellAnimationId, origin, dir, groundSurface.normal);
    }
    noteEffectLibraryDeploy();
    return null;
  }

  if (entry.id === "moon_beam") {
    requestMoonBeam(origin, {
      color: entry.color,
      coreColor: entry.secondaryColor ?? "#a8d4ff",
    });
    noteEffectLibraryDeploy();
    return null;
  }

  if (entry.kind === "slash" && entry.id === "getsuga_slash") {
    const castOrigin = playerPos.clone();
    castOrigin.y += 1.5;
    const target = origin.clone();
    if (resolvedTarget === "dummy" || resolvedTarget === "auto") {
      target.copy(resolveOrigin("dummy", null));
      target.y += 1.1;
    }
    requestGetsuga(castOrigin, target, {
      color: entry.color,
      scale: 1,
      charge: 0.35,
      travelSpeed: 14,
    });
    if (entry.spellAnimationId) {
      requestSpellSprite(entry.spellAnimationId, castOrigin, dir, groundSurface.normal);
    }
    noteEffectLibraryDeploy();
    return null;
  }

  if (entry.spellAnimationId && spellSpriteForAnimationId(entry.spellAnimationId)) {
    requestSpellSprite(entry.spellAnimationId, origin, dir, groundSurface.normal);
  }

  const cfg = vfxProfileForCatalogEntry(entry);
  const id = requestSkillVfx(cfg, origin, dir);
  noteEffectLibraryDeploy();
  return id;
}

/**
 * Production skill VFX — Danger Room parity: bone-anchored blade trail, Getsuga
 * fins, frost/moon beams, ground slams, hand auras, and spell sprites. Particle
 * charge/cast/slash/impact sequences are handled separately by SkillVfxOverlay.
 */
export function fireProductionSkillVfx(skillId: string): void {
  const node = skillNodeById(skillId);
  const effectId = effectIdForSkill(skillId, node);
  if (!effectId) return;
  const entry = vfxCatalogById(effectId);
  if (!entry) return;

  const origin = snapToGround(playerPos.clone());
  const dir = facingDir();
  const castOrigin = playerPos.clone();
  castOrigin.y += 1.5;

  if (isPersistentCatalogEffect(effectId)) {
    requestEphemeralAura(effectId);
    return;
  }

  if (entry.kind === "slash" || entry.category === "slash") {
    requestVfxSlash(entry.secondaryColor ?? entry.color);
  }

  if (entry.id === "frost_wave") {
    requestFrostWave(origin, {
      color: entry.color,
      crestColor: entry.secondaryColor ?? "#c9fbff",
      radius: 5.5,
    });
    if (node?.effects.includes("fx.warrior.ground_slam")) {
      requestGroundSlam(origin, {
        color: entry.color,
        radius: 4.2,
        debrisCount: 52,
      });
    }
  } else if (entry.id === "moon_beam") {
    requestMoonBeam(origin, {
      color: entry.color,
      coreColor: entry.secondaryColor ?? "#a8d4ff",
    });
  } else if (entry.id === "getsuga_slash") {
    const target = origin.clone();
    target.y += 1.1;
    target.addScaledVector(dir, 8);
    requestGetsuga(castOrigin, target, {
      color: entry.color,
      scale: 1,
      charge: 0.35,
      travelSpeed: 14,
    });
  } else if (entry.id === "inferno" || entry.id === "ice_lightning_burst") {
    requestGroundSlam(origin, {
      color: entry.color,
      radius: entry.id === "inferno" ? 4.5 : 3.8,
      meteor: entry.id === "inferno",
      debrisCount: entry.id === "inferno" ? 56 : 40,
    });
  } else if (entry.kind === "wave" || entry.kind === "burst") {
    requestGroundSlam(origin, {
      color: entry.color,
      radius: 3.2,
      debrisCount: 36,
    });
  } else if (entry.kind === "cloud") {
    requestGroundSlam(origin, {
      color: entry.color,
      radius: 2.8,
      debrisCount: 24,
    });
  }

  if (entry.spellAnimationId && spellSpriteForAnimationId(entry.spellAnimationId)) {
    requestSpellSprite(
      entry.spellAnimationId,
      castOrigin,
      dir,
      groundSurface.normal,
    );
  }
}

/** Fire catalog VFX + optional 2D sprite for a weapon/class skill id. */
export function deployVfxForSkill(skillId: string): void {
  fireProductionSkillVfx(skillId);
  const node = skillNodeById(skillId);
  const effectId = effectIdForSkill(skillId, node);
  if (!effectId) return;
  const entry = vfxCatalogById(effectId);
  if (!entry || isPersistentCatalogEffect(effectId)) return;
  const origin = snapToGround(playerPos.clone());
  const dir = facingDir();
  const cfg = vfxProfileForCatalogEntry(entry, node?.rank ?? 1);
  requestSkillVfx(cfg, origin, dir);
}

/** Getsuga mesh + blade trail (HUD trial slash button). */
export function fireWispVolley(): void {
  deployCatalogEffect("fire_wisp", "auto");
}

export function fireDragonSummon(): void {
  deployCatalogEffect("fire_dragon", "caster");
}

export function fireGetsugaSlash(): void {
  requestVfxSlash();
  const castOrigin = playerPos.clone();
  castOrigin.y += 1.5;
  const dir = facingDir();
  const target = castOrigin.clone().addScaledVector(dir, 8);
  target.y += 1.1;
  requestGetsuga(castOrigin, target);
  const entry = vfxCatalogById("getsuga_slash");
  if (entry?.spellAnimationId) {
    requestSpellSprite(entry.spellAnimationId, castOrigin, dir, groundSurface.normal);
  }
}

/** Build a cast payload without firing (for tests / previews). */
export function catalogCastPayload(
  entry: VfxCatalogEntry,
  origin: THREE.Vector3,
  dir: THREE.Vector3,
  id: number,
): SkillVfxCastPayload {
  return {
    id,
    config: vfxProfileForCatalogEntry(entry),
    origin: origin.clone(),
    dir: dir.clone(),
  };
}

export function clearDeployedPersistent(): void {
  clearEphemeralAura();
  setFantasyPersistent(null);
  setVfxAura(false);
  clearEffectLibraryDeploys();
}