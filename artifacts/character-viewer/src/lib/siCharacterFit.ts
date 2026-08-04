/**
 * SI character height fit — grudge-world-scale helpers for env / non-kit actors.
 *
 * **grudge6 heroes (Foundry crew, play spawn):** use
 * `@workspace/character-kit` → `deployGrudge6()` only.
 * Do NOT call fitGrudge6Hero / fitCharacterRootToHeightM as a second path on
 * modular race kits — that was the double-up that caused 100× regressions.
 *
 * This module remains for:
 *   - pirate lords / non-kit NPCs
 *   - environment deck SI (`fitEnvironmentDeckToSi`)
 *   - one-off measures
 *
 * Hard rules:
 *   1 unit = 1 metre
 *   HUMAN_HEIGHT_M = 1.8 (grudge6 heroes)
 *   PIRATE_LORD_HEIGHT_M = 2.0 (deck NPCs)
 *   Unit decade (10×/100×/1000×) is UNCLAMPED
 *   Measure height from BONES / full world AABB — never raw skinned geometry
 *     bbox (meshopt quantize makes bind-pose geo ~0.02 m → false ×100 blow-up)
 *   Ground feet from measured min.y
 *
 * NEVER call this on weapons, arrows, boats, buildings.
 */
import * as THREE from "three";

export const HUMAN_HEIGHT_M = 1.8;
export const PIRATE_LORD_HEIGHT_M = 2.0;
export const HERO_HEIGHT_BAND: [number, number] = [1.55, 2.05];
export const LORD_HEIGHT_BAND: [number, number] = [1.7, 2.2];

export interface SiFitReport {
  beforeH: number;
  afterH: number;
  unitFix: number;
  fitS: number;
  totalS: number;
  humanX: number;
  unitDiagnosis: "ok" | "x10" | "x100" | "x1000" | "x0.1" | "x0.01" | "x0.001";
  grounded: boolean;
  method: "bones" | "world" | "skinned-geo";
}

const _v = new THREE.Vector3();

/**
 * Reliable character height in world units.
 * 1) Bone world positions (best for skinned meshopt meshes)
 * 2) Full world Box3.setFromObject
 * Never use raw geometry.boundingBox alone for SkinnedMesh (quantize trap).
 */
export function measureCharacterHeight(root: THREE.Object3D): {
  h: number;
  box: THREE.Box3;
  method: SiFitReport["method"];
} {
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    const sm = o as THREE.SkinnedMesh;
    if (sm.isSkinnedMesh) sm.skeleton?.update();
  });

  // Bones
  const boneBox = new THREE.Box3();
  let bones = 0;
  root.traverse((o) => {
    if ((o as THREE.Bone).isBone) {
      o.getWorldPosition(_v);
      boneBox.expandByPoint(_v);
      bones++;
    }
  });
  if (bones >= 6 && !boneBox.isEmpty()) {
    const size = boneBox.getSize(new THREE.Vector3());
    // Bones alone under-estimate mesh hats/hair — pad slightly if very short
    const h = Math.max(size.y, 1e-4);
    return { h, box: boneBox, method: "bones" };
  }

  // Full world AABB (meshes with matrixWorld)
  const worldBox = new THREE.Box3().setFromObject(root);
  if (!worldBox.isEmpty()) {
    return {
      h: Math.max(worldBox.getSize(new THREE.Vector3()).y, 1e-4),
      box: worldBox,
      method: "world",
    };
  }

  // Last resort: skinned geo (usually wrong for meshopt)
  const skinnedBox = new THREE.Box3();
  let has = false;
  root.traverse((o) => {
    const sm = o as THREE.SkinnedMesh;
    if (!sm.isSkinnedMesh || !sm.geometry) return;
    sm.geometry.computeBoundingBox();
    const lb = sm.geometry.boundingBox;
    if (!lb || lb.isEmpty()) return;
    const wb = lb.clone().applyMatrix4(sm.matrixWorld);
    if (!has) {
      skinnedBox.copy(wb);
      has = true;
    } else skinnedBox.union(wb);
  });
  if (has && !skinnedBox.isEmpty()) {
    return {
      h: Math.max(skinnedBox.getSize(new THREE.Vector3()).y, 1e-4),
      box: skinnedBox,
      method: "skinned-geo",
    };
  }

  return { h: 1e-4, box: new THREE.Box3(), method: "world" };
}

export function diagnoseUnitScale(
  measuredH: number,
  expectedH = HUMAN_HEIGHT_M,
  opts?: { method?: SiFitReport["method"]; corroborateH?: number },
): {
  unitFix: number;
  diagnosis: SiFitReport["unitDiagnosis"];
} {
  if (!(measuredH > 0) || !Number.isFinite(measuredH)) {
    return { unitFix: 1, diagnosis: "ok" };
  }
  const ratio = measuredH / expectedH;

  // HARD: never invent ×100 "upscale" from tiny bind-pose / meshopt bone boxes.
  // That path is what put 100× giants on Foundry. Prefer decade *downscale* only
  // when measured is clearly huge (cm-as-m), or confirm tiny heights with world AABB.
  const corroborate = opts?.corroborateH;
  const tinyBoneTrap =
    opts?.method === "bones" &&
    ratio < 0.25 &&
    (corroborate == null ||
      corroborate / expectedH > 0.5); // world already SI-ish → bones under-estimated

  if (tinyBoneTrap) {
    // Trust residual exact fit only — do not multiply by 10/100/1000.
    return { unitFix: 1, diagnosis: "ok" };
  }

  // Classic: cm authored as m → ~100× too large (UNCLAMPED decade down)
  if (ratio > 40 && ratio < 400) return { unitFix: 0.01, diagnosis: "x100" };
  if (ratio > 400 && ratio < 4000) return { unitFix: 0.001, diagnosis: "x1000" };
  if (ratio > 6 && ratio < 40) return { unitFix: 0.1, diagnosis: "x10" };

  // Only upscale decades when BOTH bone and world agree we're tiny (true m-as-cm).
  if (corroborate != null && corroborate / expectedH < 0.25) {
    if (ratio > 0.0004 && ratio < 0.004) return { unitFix: 1000, diagnosis: "x0.001" };
    if (ratio > 0.004 && ratio < 0.04) return { unitFix: 100, diagnosis: "x0.01" };
    if (ratio > 0.04 && ratio < 0.25) return { unitFix: 10, diagnosis: "x0.1" };
  }

  return { unitFix: 1, diagnosis: "ok" };
}

export function groundFeetLocal(root: THREE.Object3D, groundY = 0): void {
  root.updateMatrixWorld(true);
  const { box } = measureCharacterHeight(root);
  if (box.isEmpty()) return;
  root.position.y += groundY - box.min.y;
  root.updateMatrixWorld(true);
}

/**
 * Fit character to target height (metres). Unit decade unclamped.
 * Residual fit is unclamped too when diagnosis was already applied
 * (prevents half-fixed 100× characters).
 */
export function fitCharacterRootToHeightM(
  root: THREE.Object3D,
  targetM: number,
  opts?: { label?: string; ground?: boolean },
): SiFitReport {
  const label = opts?.label ?? (root.name || "character");
  const ground = opts?.ground !== false;

  // Reset local Y so we ground cleanly after fit
  root.position.y = 0;
  // Strip any accidental parent/author scale blow-up already on this root
  // (keeps unit decade + exact fit deterministic).
  if (
    Math.abs(root.scale.x - 1) > 1e-6 ||
    Math.abs(root.scale.y - 1) > 1e-6 ||
    Math.abs(root.scale.z - 1) > 1e-6
  ) {
    // Keep only uniform decade if already SI-wrong; full reset for fit pipeline
    root.scale.set(1, 1, 1);
  }
  root.updateMatrixWorld(true);

  const primary = measureCharacterHeight(root);
  // World AABB corroboration (catches meshopt bone under-estimate)
  const worldBox = new THREE.Box3().setFromObject(root);
  const worldH = worldBox.isEmpty()
    ? primary.h
    : Math.max(worldBox.getSize(new THREE.Vector3()).y, 1e-4);

  // Prefer the larger trustworthy height for decade diagnosis when bones are tiny
  // but world geometry is human-scale (or the reverse for cm-as-m).
  let beforeH = primary.h;
  let method = primary.method;
  if (primary.method === "bones" && primary.h < targetM * 0.35 && worldH > targetM * 0.5) {
    beforeH = worldH;
    method = "world";
  } else if (worldH > primary.h * 5 && worldH < targetM * 50) {
    // World much larger than bones — use world for decade (cm-as-m skins)
    beforeH = worldH;
    method = "world";
  }

  // 1) Unit decade — downscale unclamped; upscale only when corroborated
  const { unitFix, diagnosis } = diagnoseUnitScale(beforeH, targetM, {
    method,
    corroborateH: worldH,
  });
  if (unitFix !== 1) {
    root.scale.multiplyScalar(unitFix);
    root.updateMatrixWorld(true);
  }

  // 2) Fit exactly to target — residual fit always applied (no silent skip)
  const { h: midH } = measureCharacterHeight(root);
  // Guard: never allow fitS alone to create >15× blow-up from a bad mid measure
  let fitS = targetM / Math.max(midH, 1e-4);
  if (fitS > 15) {
    console.warn(
      `[siCharacterFit] ${label} fitS=${fitS.toFixed(2)} clamped — midH=${midH.toFixed(4)} likely bind-pose trap`,
    );
    // Re-measure with world AABB
    const wb = new THREE.Box3().setFromObject(root);
    const wh = wb.isEmpty() ? midH : Math.max(wb.getSize(new THREE.Vector3()).y, 1e-4);
    fitS = targetM / Math.max(wh, 1e-4);
    if (fitS > 15) fitS = targetM / Math.max(beforeH * (unitFix || 1), 1e-4);
    if (fitS > 15) fitS = 1; // last resort: leave unit fix only, then force target below
  }
  root.scale.multiplyScalar(fitS);
  root.updateMatrixWorld(true);

  // 3) Hard clamp final height into [0.5×, 1.5×] target — never leave 100× giants
  let { h: afterH } = measureCharacterHeight(root);
  if (afterH > targetM * 1.5 || afterH < targetM * 0.5) {
    const correct = targetM / Math.max(afterH, 1e-4);
    root.scale.multiplyScalar(correct);
    root.updateMatrixWorld(true);
    afterH = measureCharacterHeight(root).h;
    console.warn(
      `[siCharacterFit] ${label} HARD CORRECT ×${correct.toFixed(4)} → ${afterH.toFixed(3)}m`,
    );
  }

  if (ground) groundFeetLocal(root, 0);

  afterH = measureCharacterHeight(root).h;
  const totalS = root.scale.x;
  const humanX = afterH / HUMAN_HEIGHT_M;

  const report: SiFitReport = {
    beforeH,
    afterH,
    unitFix,
    fitS,
    totalS,
    humanX,
    unitDiagnosis: diagnosis,
    grounded: ground,
    method,
  };

  console.info(
    `[siCharacterFit] ${label} method=${method} before=${beforeH.toFixed(3)} unit=${diagnosis}(×${unitFix}) fit×${fitS.toFixed(4)} → after=${afterH.toFixed(3)}m (${humanX.toFixed(2)}× human ${HUMAN_HEIGHT_M}m)`,
  );

  if (afterH < targetM * 0.85 || afterH > targetM * 1.2) {
    console.warn(
      `[siCharacterFit] ${label} OUT OF BAND target=${targetM}m got=${afterH.toFixed(3)}m`,
    );
  }

  return report;
}

export function fitGrudge6Hero(root: THREE.Object3D, label?: string): SiFitReport {
  return fitCharacterRootToHeightM(root, HUMAN_HEIGHT_M, { label, ground: true });
}

export function fitPirateLord(root: THREE.Object3D, label?: string): SiFitReport {
  return fitCharacterRootToHeightM(root, PIRATE_LORD_HEIGHT_M, {
    label,
    ground: true,
  });
}

export function reGroundAfterAnimSample(root: THREE.Object3D, groundY = 0): number {
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    const sm = o as THREE.SkinnedMesh;
    if (sm.isSkinnedMesh) sm.skeleton?.update();
  });
  groundFeetLocal(root, groundY);
  return measureCharacterHeight(root).h;
}

/**
 * Scale an environment/ship so walkable deck longest axis ≈ targetLengthM.
 * Excludes sky/dome shells (>100 m or name match) so 900-unit skyboxes don't
 * collapse the deck to a postage stamp under 2 m characters.
 */
export function fitEnvironmentDeckToSi(
  root: THREE.Object3D,
  opts: {
    targetLengthM: number;
    deckMeshes?: THREE.Object3D[];
    humanHeightM?: number;
    label?: string;
  },
): { scale: number; deckBox: THREE.Box3; deckLengthM: number } {
  const label = opts.label ?? "env";
  const human = opts.humanHeightM ?? HUMAN_HEIGHT_M;
  root.updateMatrixWorld(true);

  const deckBox = new THREE.Box3();
  if (opts.deckMeshes && opts.deckMeshes.length) {
    for (const m of opts.deckMeshes) deckBox.expandByObject(m);
  } else {
    root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || !mesh.geometry) return;
      if (/sky|dome|cloud|atmosphere|background|env|hdr/i.test(mesh.name)) return;
      const b = new THREE.Box3().setFromObject(mesh);
      if (b.isEmpty()) return;
      const s = b.getSize(new THREE.Vector3());
      // Skip giant sky shells
      if (Math.max(s.x, s.y, s.z) > 120) return;
      deckBox.union(b);
    });
  }

  if (deckBox.isEmpty()) {
    deckBox.setFromObject(root);
  }

  const size = deckBox.getSize(new THREE.Vector3());
  const longest = Math.max(size.x, size.z, 1e-4);
  // Always normalize to target unless already within 15%
  let scale = opts.targetLengthM / longest;
  const err = Math.abs(longest - opts.targetLengthM) / opts.targetLengthM;
  if (err < 0.15) scale = 1;

  if (scale !== 1) {
    root.scale.multiplyScalar(scale);
    root.updateMatrixWorld(true);
  }

  // Recompute deck after scale (exclude sky again)
  const finalBox = new THREE.Box3();
  if (opts.deckMeshes && opts.deckMeshes.length) {
    for (const m of opts.deckMeshes) finalBox.expandByObject(m);
  } else {
    root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || !mesh.geometry) return;
      if (/sky|dome|cloud|atmosphere|background|env|hdr/i.test(mesh.name)) return;
      const b = new THREE.Box3().setFromObject(mesh);
      if (b.isEmpty()) return;
      const s = b.getSize(new THREE.Vector3());
      if (Math.max(s.x, s.y, s.z) > 120) return;
      finalBox.union(b);
    });
  }
  if (finalBox.isEmpty()) finalBox.setFromObject(root);

  // Ground deck so min.y = 0
  if (!finalBox.isEmpty()) {
    const dy = finalBox.min.y;
    root.position.y -= dy;
    root.updateMatrixWorld(true);
    finalBox.min.y -= dy;
    finalBox.max.y -= dy;
  }

  const finalSize = finalBox.getSize(new THREE.Vector3());
  const deckLengthM = Math.max(finalSize.x, finalSize.z);

  console.info(
    `[siCharacterFit] env ${label} deckLongest before≈${longest.toFixed(2)} scale×${scale.toFixed(4)} → deck≈${deckLengthM.toFixed(2)}m (${(deckLengthM / human).toFixed(1)}× human ${human}m)`,
  );

  return { scale, deckBox: finalBox, deckLengthM };
}
