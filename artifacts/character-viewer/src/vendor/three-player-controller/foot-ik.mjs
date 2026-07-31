// src/plugins/foot-ik/FootIK.ts
import {
  Matrix3,
  MathUtils as MathUtils3,
  Quaternion as Quaternion2,
  Raycaster,
  Vector3 as Vector35
} from "three";

// src/plugins/foot-ik/internal/two-bone-ik.ts
import { MathUtils, Quaternion, Vector3 } from "three";
function createTwoBoneIKScratch() {
  return {
    v1: new Vector3(),
    v2: new Vector3(),
    v3: new Vector3(),
    v4: new Vector3(),
    v5: new Vector3(),
    v6: new Vector3(),
    v7: new Vector3(),
    v8: new Vector3(),
    v9: new Vector3(),
    v10: new Vector3(),
    v11: new Vector3(),
    v12: new Vector3(),
    v13: new Vector3(),
    q1: new Quaternion(),
    q2: new Quaternion(),
    q3: new Quaternion(),
    identityQ: new Quaternion()
  };
}
function solveTwoBoneIK(leg, target, weight, options = {}) {
  if (!leg?.upper || !leg?.lower || !leg?.foot || weight <= 1e-3) return;
  const scratch = options.scratch ?? createTwoBoneIKScratch();
  const capture = options.capture ?? (() => {
  });
  const minBend = options.minKneeBend ?? MathUtils.degToRad(2);
  const maxBend = options.maxKneeBend ?? MathUtils.degToRad(145);
  const solveWeight = MathUtils.clamp(weight, 0, 1);
  const restPole = getRestPole(leg, scratch);
  const hip = leg.upper.getWorldPosition(scratch.v1);
  const knee = leg.lower.getWorldPosition(scratch.v2);
  const foot = leg.foot.getWorldPosition(scratch.v3);
  const upperLen = Math.max(1e-4, hip.distanceTo(knee));
  const lowerLen = Math.max(1e-4, knee.distanceTo(foot));
  const hipToTarget = scratch.v4.copy(target).sub(hip);
  const targetDistance = hipToTarget.length();
  if (targetDistance < 1e-4) return;
  const maxReach = reachFromBend(upperLen, lowerLen, minBend);
  const minReach = reachFromBend(upperLen, lowerLen, maxBend);
  const clampedDistance = MathUtils.clamp(targetDistance, minReach, maxReach);
  const clampedTarget = scratch.v5.copy(hip).addScaledVector(hipToTarget, clampedDistance / targetDistance);
  const chainDir = scratch.v6.copy(clampedTarget).sub(hip).normalize();
  const pole = getStablePole(
    leg,
    restPole,
    options.kneePlaneNormal,
    chainDir,
    scratch.v7
  );
  const along = (upperLen * upperLen - lowerLen * lowerLen + clampedDistance * clampedDistance) / (2 * clampedDistance);
  const height = Math.sqrt(Math.max(0, upperLen * upperLen - along * along));
  const desiredKnee = scratch.v8.copy(hip).addScaledVector(chainDir, along).addScaledVector(pole, height);
  rotateBoneToward(leg.upper, leg.lower.getWorldPosition(scratch.v9), desiredKnee, solveWeight, capture, scratch);
  leg.upper.updateMatrixWorld(true);
  leg.lower.updateMatrixWorld(true);
  rotateBoneToward(leg.lower, leg.foot.getWorldPosition(scratch.v9), clampedTarget, solveWeight, capture, scratch);
  leg.lower.updateMatrixWorld(true);
}
function reachFromBend(upperLen, lowerLen, bend) {
  return Math.sqrt(upperLen * upperLen + lowerLen * lowerLen + 2 * upperLen * lowerLen * Math.cos(bend));
}
function getRestPole(leg, scratch) {
  const hip = leg.upper.getWorldPosition(scratch.v9);
  const knee = leg.lower.getWorldPosition(scratch.v10);
  const foot = leg.foot.getWorldPosition(scratch.v11);
  const restChain = scratch.v12.copy(foot).sub(hip).normalize();
  const restPole = scratch.v13.copy(knee).sub(hip).addScaledVector(restChain, -scratch.v10.copy(knee).sub(hip).dot(restChain));
  if (restPole.lengthSq() < 1e-6) restPole.set(0, 0, 1);
  return scratch.v13.normalize();
}
function getStablePole(leg, restPole, kneePlaneNormal, chainDir, target) {
  if (kneePlaneNormal) {
    target.crossVectors(chainDir, kneePlaneNormal);
    if (normalizePole(target)) {
      rememberPole(leg, target);
      return target;
    }
    if (leg.hasLastPole && leg.lastPole && projectPoleToChainPlane(leg.lastPole, chainDir, target)) {
      rememberPole(leg, target);
      return target;
    }
  }
  if (projectPoleToChainPlane(restPole, chainDir, target)) {
    rememberPole(leg, target);
    return target;
  }
  target.set(0, chainDir.z, -chainDir.y);
  if (!normalizePole(target)) {
    target.set(-chainDir.y, chainDir.x, 0);
    normalizePole(target);
  }
  rememberPole(leg, target);
  return target;
}
function projectPoleToChainPlane(direction, chainDir, target) {
  target.copy(direction).addScaledVector(chainDir, -direction.dot(chainDir));
  return normalizePole(target);
}
function normalizePole(pole) {
  const lengthSq = pole.lengthSq();
  if (lengthSq < 1e-6) return false;
  pole.multiplyScalar(1 / Math.sqrt(lengthSq));
  return true;
}
function rememberPole(leg, pole) {
  if (!leg.lastPole) return;
  leg.lastPole.copy(pole);
  leg.hasLastPole = true;
}
function rotateBoneToward(bone, effectorWorld, targetWorld, weight, capture, scratch) {
  capture(bone);
  const jointWorld = bone.getWorldPosition(scratch.v10);
  const from = scratch.v11.copy(effectorWorld).sub(jointWorld).normalize();
  const to = scratch.v12.copy(targetWorld).sub(jointWorld).normalize();
  if (from.lengthSq() < 1e-4 || to.lengthSq() < 1e-4) return;
  const deltaWorldQ = scratch.q1.setFromUnitVectors(from, to);
  deltaWorldQ.slerp(scratch.identityQ, 1 - weight);
  const jointWorldQ = bone.getWorldQuaternion(scratch.q2);
  const targetWorldQ = deltaWorldQ.multiply(jointWorldQ);
  const parent = bone.parent;
  if (!parent) return;
  const parentWorldQ = parent.getWorldQuaternion(scratch.q3);
  bone.quaternion.copy(parentWorldQ.invert().multiply(targetWorldQ));
  bone.updateMatrixWorld(true);
}

// src/plugins/foot-ik/internal/foot-phase.ts
import {
  AnimationMixer,
  MathUtils as MathUtils2,
  Vector3 as Vector33
} from "three";

// src/plugins/foot-ik/internal/skeleton.ts
import { Vector3 as Vector32 } from "three";
function collectBones(root) {
  const bones = [];
  root?.traverse((obj) => {
    if (obj.isBone) bones.push(obj);
  });
  return bones;
}
function findHips(bones) {
  return bones.find((bone) => /hips|pelvis/i.test(bone.name)) ?? null;
}
function createLeg(side, bones, color, skeletonConfig = null) {
  const legConfig = skeletonConfig?.legs?.[side] ?? null;
  const upper = resolveConfiguredBone(legConfig?.upper, bones, `${side}.upper`) ?? findBone(bones, side, "upper");
  const lower = resolveConfiguredBone(legConfig?.lower, bones, `${side}.lower`) ?? findBone(bones, side, "lower");
  const foot = resolveConfiguredBone(legConfig?.foot, bones, `${side}.foot`) ?? findBone(bones, side, "foot");
  const toe = resolveConfiguredBone(legConfig?.toe, bones, `${side}.toe`) ?? findBone(bones, side, "toe");
  return {
    side,
    upper,
    lower,
    foot,
    toe,
    color,
    ready: !!(upper && lower && foot),
    // IK 运行时目标和地面命中信息。
    smoothedTarget: new Vector32(),
    hitPoint: new Vector32(),
    hitNormal: new Vector32(0, 1, 0),
    footSamplePoint: new Vector32(),
    soleSamples: ["heelL", "heelR", "toeL", "toeR"].map((name) => ({
      name,
      local: new Vector32(),
      point: new Vector32(),
      hitPoint: new Vector32(),
      hasHit: false,
      marker: null,
      rayLine: null,
      footMarker: null
    })),
    // 本帧脚部目标对动画脚位的修正量。
    offsetY: 0,
    movePenetrating: false,
    // weight 为最终 IK 权重，plantedWeight 只负责支撑脚渐入/渐出。
    weight: 0,
    plantedWeight: 0,
    planted: false,
    // 上一帧 pole 只在弯曲平面退化时使用。
    lastPole: new Vector32(),
    hasLastPole: false,
    marker: null,
    rayLine: null
  };
}
function isReadyLeg(leg) {
  return !!(leg.ready && leg.upper && leg.lower && leg.foot);
}
function resolveConfiguredBone(ref, bones, label, warnMissing = true) {
  if (!ref) return null;
  if (typeof ref !== "string" && ref.isBone) return ref;
  if (typeof ref === "string") {
    const bone = bones.find((item) => item.name === ref) ?? null;
    if (!bone && warnMissing) {
      console.warn(`[FootIK] \u914D\u7F6E\u9AA8\u9ABC\u672A\u627E\u5230\uFF1A${label} -> "${ref}"`);
    }
    return bone;
  }
  console.warn(`[FootIK] \u65E0\u6548\u9AA8\u9ABC\u914D\u7F6E\uFF1A${label}`, ref);
  return null;
}
function findBone(bones, side, type) {
  const candidates = bones.filter((bone) => matchesSide(bone.name, side));
  const score = (bone) => {
    const name = compactName(bone.name);
    if (type === "upper") return Number(name.includes("upleg") || name.includes("thigh"));
    if (type === "lower") return Number((name.includes("leg") || name.includes("calf") || name.includes("shin")) && !name.includes("upleg") && !name.includes("foot"));
    if (type === "foot") return Number((name.includes("foot") || name.includes("ankle")) && !name.includes("toe") && !name.includes("ball"));
    return Number(name.includes("toe") || name.includes("ball") && !name.includes("leaf"));
  };
  return candidates.map((bone) => ({ bone, score: score(bone) })).filter((item) => item.score > 0).sort((a, b) => b.score - a.score)[0]?.bone ?? null;
}
function matchesSide(name, side) {
  const lower = name.toLowerCase();
  const compact = compactName(name);
  if (side === "left") return compact.includes("left") || lower.includes("_l") || lower.includes(".l") || lower.includes(" l");
  return compact.includes("right") || lower.includes("_r") || lower.includes(".r") || lower.includes(" r");
}
function compactName(name) {
  return name.toLowerCase().replace(/[^a-z0-9]/g, "");
}

// src/plugins/foot-ik/internal/foot-phase.ts
var tmpFoot = new Vector33();
var tmpToe = new Vector33();
function createFootPhaseRuntimeState() {
  return {
    planted: false,
    progress: 0,
    timeToLand: Infinity
  };
}
function createFootPhaseOptions(options = {}) {
  return {
    sampleCount: Math.max(16, Math.round(options.footPhaseSampleCount ?? 96)),
    groundThreshold: Math.max(0, options.footPhaseGroundThreshold ?? 5),
    minContactRatio: MathUtils2.clamp(options.footPhaseMinContactRatio ?? 0.04, 0, 1),
    speedSlack: Math.max(0, options.footPhaseSpeedSlack ?? 1.35)
  };
}
function buildFootPhaseDatabase(model, clips, legs, options, isLocomotionClip) {
  const phaseClips = /* @__PURE__ */ new Map();
  if (!model || !clips.length || !isReadyLeg(legs.left) || !isReadyLeg(legs.right)) return phaseClips;
  const bones = collectBones(model);
  const savedPoses = bones.map((bone) => ({
    bone,
    position: bone.position.clone(),
    quaternion: bone.quaternion.clone(),
    scale: bone.scale.clone()
  }));
  const savedModelMatrixNeedsUpdate = model.matrixWorldNeedsUpdate;
  const mixer = new AnimationMixer(model);
  try {
    for (const clip of clips) {
      if (!shouldAnalyzeFootPhaseClip(clip, isLocomotionClip)) continue;
      phaseClips.set(clip.name, sampleFootPhaseClip(model, mixer, clip, legs, options));
    }
  } finally {
    mixer.stopAllAction();
    mixer.uncacheRoot(model);
    for (const pose of savedPoses) {
      pose.bone.position.copy(pose.position);
      pose.bone.quaternion.copy(pose.quaternion);
      pose.bone.scale.copy(pose.scale);
    }
    model.matrixWorldNeedsUpdate = savedModelMatrixNeedsUpdate;
    model.updateMatrixWorld(true);
  }
  return phaseClips;
}
function sampleFootPhaseRuntime(phaseClip, normalizedTime, duration) {
  if (!phaseClip) {
    return {
      left: createFootPhaseRuntimeState(),
      right: createFootPhaseRuntimeState()
    };
  }
  return {
    left: sampleFootPhaseRuntimeSide(phaseClip.left, normalizedTime, duration),
    right: sampleFootPhaseRuntimeSide(phaseClip.right, normalizedTime, duration)
  };
}
function shouldAnalyzeFootPhaseClip(clip, isLocomotionClip) {
  return clip.duration > 0 && isLocomotionClip(clip.name);
}
function sampleFootPhaseClip(model, mixer, clip, legs, options) {
  if (!isReadyLeg(legs.left) || !isReadyLeg(legs.right)) {
    throw new Error("[FootIK] \u811A\u6B65\u76F8\u4F4D\u91C7\u6837\u65F6\u817F\u90E8\u9AA8\u9ABC\u4E0D\u5B8C\u6574\u3002");
  }
  const action = mixer.clipAction(clip);
  action.reset();
  action.setEffectiveWeight(1);
  action.play();
  const samples = [];
  for (let i = 0; i < options.sampleCount; i++) {
    const normalizedTime = i / options.sampleCount;
    mixer.setTime(normalizedTime * clip.duration);
    model.updateMatrixWorld(true);
    samples.push({
      time: normalizedTime,
      left: getFootPhaseSample(model, legs.left),
      right: getFootPhaseSample(model, legs.right)
    });
  }
  action.stop();
  return {
    name: clip.name,
    duration: clip.duration,
    left: analyzeFootPhaseSide(samples, "left", options),
    right: analyzeFootPhaseSide(samples, "right", options)
  };
}
function getFootPhaseSample(model, leg) {
  const foot = leg.foot.getWorldPosition(tmpFoot);
  const toeY = leg.toe ? leg.toe.getWorldPosition(tmpToe).y : foot.y;
  const contactY = Math.min(foot.y, toeY);
  model.worldToLocal(foot);
  return {
    y: contactY,
    x: foot.x,
    z: foot.z
  };
}
function analyzeFootPhaseSide(samples, side, options) {
  let minY = Infinity;
  for (const sample of samples) minY = Math.min(minY, sample[side].y);
  const speeds = calculateFootPhaseSpeeds(samples, side);
  const heightContacts = samples.map((sample) => sample[side].y <= minY + options.groundThreshold);
  const speedContacts = filterFootPhaseBySpeed(heightContacts, speeds, options.speedSlack);
  const contacts = keepMainFootContactRun(filterShortFootContacts(speedContacts, options.minContactRatio));
  const land = [];
  const lift = [];
  for (let i = 0; i < contacts.length; i++) {
    const prev = contacts[(i - 1 + contacts.length) % contacts.length];
    const current = contacts[i];
    if (!prev && current) land.push(samples[i].time);
    if (prev && !current) lift.push(samples[i].time);
  }
  return {
    contacts,
    land,
    lift
  };
}
function calculateFootPhaseSpeeds(samples, side) {
  const speeds = [];
  for (let i = 0; i < samples.length; i++) {
    const prev = samples[(i - 1 + samples.length) % samples.length][side];
    const next = samples[(i + 1) % samples.length][side];
    speeds.push(Math.hypot(next.x - prev.x, next.z - prev.z));
  }
  return speeds;
}
function filterFootPhaseBySpeed(contacts, speeds, speedSlack) {
  const contactSpeeds = speeds.filter((_speed, index) => contacts[index]).sort((a, b) => a - b);
  if (contactSpeeds.length === 0) return contacts.slice();
  const median = contactSpeeds[Math.floor(contactSpeeds.length * 0.5)];
  const p75 = contactSpeeds[Math.floor(contactSpeeds.length * 0.75)];
  const threshold = Math.max(median, p75) * speedSlack;
  return contacts.map((contact, index) => contact && speeds[index] <= threshold);
}
function filterShortFootContacts(contacts, minContactRatio) {
  const minLength = Math.max(1, Math.round(contacts.length * minContactRatio));
  const filtered = contacts.slice();
  for (const run of getCircularContactRuns(contacts, true)) {
    if (run.indices.length >= minLength) continue;
    for (const index of run.indices) filtered[index] = false;
  }
  return filtered;
}
function keepMainFootContactRun(contacts) {
  const runs = getCircularContactRuns(contacts, true);
  if (runs.length <= 1) return contacts.slice();
  const mainRun = runs.sort((a, b) => b.indices.length - a.indices.length)[0];
  const filtered = new Array(contacts.length).fill(false);
  for (const index of mainRun.indices) filtered[index] = true;
  return filtered;
}
function getCircularContactRuns(values, targetValue) {
  const runs = [];
  if (values.length === 0) return runs;
  const visited = new Array(values.length).fill(false);
  const start = values.findIndex((value, index) => {
    const prev = values[(index - 1 + values.length) % values.length];
    return value === targetValue && prev !== targetValue;
  });
  if (start < 0) {
    return values[0] === targetValue ? [{ indices: values.map((_value, index) => index) }] : runs;
  }
  for (let offset = 0; offset < values.length; offset++) {
    const index = (start + offset) % values.length;
    if (visited[index] || values[index] !== targetValue) continue;
    const indices = [];
    let cursor = index;
    while (!visited[cursor] && values[cursor] === targetValue) {
      visited[cursor] = true;
      indices.push(cursor);
      cursor = (cursor + 1) % values.length;
      if (cursor === index) break;
    }
    runs.push({ indices });
  }
  return runs;
}
function sampleFootPhaseRuntimeSide(sideData, normalizedTime, duration) {
  const sampleCount = sideData.contacts.length;
  if (sampleCount === 0) return createFootPhaseRuntimeState();
  const sampleIndex = Math.floor(normalizedTime * sampleCount) % sampleCount;
  const planted = !!sideData.contacts[sampleIndex];
  const nextLand = nextPhaseEvent(sideData.land, normalizedTime);
  const prevLift = prevPhaseEvent(sideData.lift, normalizedTime);
  const swingSpan = wrapPhaseDistance(prevLift, nextLand) || 1;
  const swingDone = wrapPhaseDistance(prevLift, normalizedTime);
  return {
    planted,
    progress: planted ? 1 : MathUtils2.clamp(swingDone / swingSpan, 0, 1),
    timeToLand: wrapPhaseDistance(normalizedTime, nextLand) * duration
  };
}
function nextPhaseEvent(events, normalizedTime) {
  if (!events.length) return null;
  let best = events[0];
  let bestDistance = Infinity;
  for (const eventTime of events) {
    const distance = wrapPhaseDistance(normalizedTime, eventTime);
    if (distance < bestDistance) {
      best = eventTime;
      bestDistance = distance;
    }
  }
  return best;
}
function prevPhaseEvent(events, normalizedTime) {
  if (!events.length) return normalizedTime;
  let best = events[0];
  let bestDistance = Infinity;
  for (const eventTime of events) {
    const distance = wrapPhaseDistance(eventTime, normalizedTime);
    if (distance < bestDistance) {
      best = eventTime;
      bestDistance = distance;
    }
  }
  return best;
}
function wrapPhaseDistance(from, to) {
  if (from === null || to === null) return 0;
  return (to - from + 1) % 1;
}

// src/plugins/foot-ik/internal/debug.ts
import {
  BufferGeometry,
  Line,
  LineBasicMaterial,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  SphereGeometry,
  Vector3 as Vector34
} from "three";
var FOOT_IK_SIDES = ["left", "right"];
function createDebugObjects(scene, legs, enabled) {
  if (!enabled || !scene) return;
  let markerGeometry = null;
  let sampleGeometry = null;
  for (const side of FOOT_IK_SIDES) {
    const leg = legs[side];
    if (!leg.marker) {
      markerGeometry ?? (markerGeometry = new SphereGeometry(0.035, 10, 8));
      leg.marker = new Mesh(
        markerGeometry,
        new MeshStandardMaterial({ color: leg.color, roughness: 0.5 })
      );
      scene.add(leg.marker);
    }
    if (!leg.rayLine) {
      leg.rayLine = new Line(
        new BufferGeometry().setFromPoints([new Vector34(), new Vector34()]),
        new LineBasicMaterial({ color: leg.color })
      );
      scene.add(leg.rayLine);
    }
    for (const sample of leg.soleSamples) {
      if (!sample.marker) {
        sampleGeometry ?? (sampleGeometry = new SphereGeometry(0.022, 10, 8));
        sample.marker = new Mesh(
          sampleGeometry,
          new MeshStandardMaterial({
            color: leg.color,
            emissive: leg.color,
            emissiveIntensity: 0.18,
            roughness: 0.5
          })
        );
        scene.add(sample.marker);
      }
      if (!sample.rayLine) {
        sample.rayLine = new Line(
          new BufferGeometry().setFromPoints([new Vector34(), new Vector34()]),
          new LineBasicMaterial({
            color: leg.color,
            transparent: true,
            opacity: 0.45
          })
        );
        scene.add(sample.rayLine);
      }
    }
  }
}
function updateFootDebug(enabled, leg, footWorld, hitPoint) {
  if (!enabled || !leg.marker || !leg.rayLine) return;
  leg.marker.visible = true;
  leg.rayLine.visible = true;
  leg.marker.position.copy(leg.smoothedTarget);
  leg.rayLine.geometry.setFromPoints([footWorld, hitPoint]);
  for (const sample of leg.soleSamples) {
    if (!sample.marker || !sample.rayLine) continue;
    sample.marker.visible = sample.hasHit;
    sample.rayLine.visible = sample.hasHit;
    if (sample.hasHit) {
      sample.marker.position.copy(sample.hitPoint);
      sample.rayLine.geometry.setFromPoints([sample.point, sample.hitPoint]);
    }
  }
}
function setDebugVisible(legs, visible) {
  for (const side of FOOT_IK_SIDES) {
    const leg = legs[side];
    if (leg.marker) leg.marker.visible = visible;
    if (leg.rayLine) leg.rayLine.visible = visible;
    for (const sample of leg.soleSamples) {
      if (sample.marker) sample.marker.visible = visible && sample.hasHit;
      if (sample.rayLine) sample.rayLine.visible = visible && sample.hasHit;
    }
  }
}
function createSoleSampleDebugObjects(scene, legs, enabled) {
  if (!enabled || !scene) return;
  let geometry = null;
  for (const side of FOOT_IK_SIDES) {
    const leg = legs[side];
    for (const sample of leg.soleSamples) {
      if (sample.footMarker) continue;
      geometry ?? (geometry = new SphereGeometry(0.018, 10, 8));
      sample.footMarker = new Mesh(
        geometry,
        new MeshBasicMaterial({ color: leg.color, depthTest: false })
      );
      sample.footMarker.renderOrder = 20;
      scene.add(sample.footMarker);
    }
  }
}
function updateSoleSampleDebugObjects(enabled, scene, legs, updateSamples, target) {
  if (!enabled) return;
  createSoleSampleDebugObjects(scene, legs, enabled);
  for (const side of FOOT_IK_SIDES) {
    const leg = legs[side];
    if (!isReadyLeg(leg)) continue;
    updateSamples(leg, leg.foot.getWorldPosition(target), leg.soleSamples, null);
    for (const sample of leg.soleSamples) {
      if (!sample.footMarker) continue;
      sample.footMarker.visible = true;
      sample.footMarker.position.copy(sample.point);
    }
  }
}
function setSoleSampleDebugVisible(legs, visible) {
  for (const side of FOOT_IK_SIDES) {
    for (const sample of legs[side].soleSamples) {
      if (sample.footMarker) sample.footMarker.visible = visible;
    }
  }
}
function getFootPhaseDebugText(state, clips, side) {
  const sideState = state[side];
  const clipName = state.clipName || "none";
  const dataReady = clips.has(clipName);
  if (!dataReady) return `${clipName}: no phase`;
  const phase = sideState.planted ? "plant" : "swing";
  const progress = Number.isFinite(sideState.progress) ? `${Math.round(sideState.progress * 100)}%` : "--";
  const land = Number.isFinite(sideState.timeToLand) ? `${sideState.timeToLand.toFixed(2)}s` : "--";
  return `${clipName}: ${phase} ${progress}, land ${land}`;
}
function disposeDebugObjects(legs) {
  const geometries = /* @__PURE__ */ new Set();
  const materials = /* @__PURE__ */ new Set();
  for (const side of FOOT_IK_SIDES) {
    const leg = legs[side];
    collectDebugObject(leg.marker, geometries, materials);
    collectDebugObject(leg.rayLine, geometries, materials);
    leg.marker = null;
    leg.rayLine = null;
    for (const sample of leg.soleSamples) {
      collectDebugObject(sample.marker, geometries, materials);
      collectDebugObject(sample.rayLine, geometries, materials);
      collectDebugObject(sample.footMarker, geometries, materials);
      sample.marker = null;
      sample.rayLine = null;
      sample.footMarker = null;
    }
  }
  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) material.dispose();
}
function collectDebugObject(object, geometries, materials) {
  if (!object) return;
  object.parent?.remove(object);
  geometries.add(object.geometry);
  const objectMaterials = Array.isArray(object.material) ? object.material : [object.material];
  for (const material of objectMaterials) materials.add(material);
}

// src/plugins/foot-ik/FootIK.ts
var FootIK = class {
  /** 创建 FootIK 插件。 */
  constructor(options = {}) {
    /** 插件名称。 */
    this.name = "foot-ik";
    // 当前挂载的玩家控制器。
    this.player = null;
    this.disposed = false;
    // IK 距离、角度和脚掌贴合配置。
    this.maxPelvisDrop = 20;
    this.soleHalfWidth = 7;
    this.soleToeExtend = 7;
    this.soleHeelExtend = 3;
    this.soleSkinThickness = 3;
    this.moveLiftThreshold = 0.1;
    this.maxMeshStepDrop = 36;
    this.maxMeshStepRaise = 36;
    this.meshStepCoplanarThreshold = 8;
    this.footPhaseGroundThreshold = 5;
    this.pelvisMaxRaise = 7;
    this.fakeToeExtend = 24;
    this.meshStepEpsilon = 4;
    this.sampleRayOriginY = 90;
    this.raycastFar = 440;
    this.snapEpsilon = 0.02;
    // 当前距离字段已烘焙进去的 scale；改 scale 时按 ratio 连乘。
    this.appliedScale = 1;
    // 模型根节点基准高度，以及平滑保留的台阶和骨盆垂直补偿。
    this.meshBaseY = 0;
    this.meshStepOffsetY = 0;
    this.pelvisOffset = 0;
    this.up = new Vector35(0, 1, 0);
    this.tmpV1 = new Vector35();
    this.tmpV2 = new Vector35();
    this.tmpV3 = new Vector35();
    this.tmpV4 = new Vector35();
    this.tmpV5 = new Vector35();
    this.tmpQ1 = new Quaternion2();
    this.tmpQ2 = new Quaternion2();
    this.tmpQ3 = new Quaternion2();
    // IK 前的动画脚旋转，用于抵消腿链求解对子骨骼产生的被动旋转。
    this.savedFootWorldQ = new Quaternion2();
    // 脚掌贴坡后的旋转，用于二次接触校正时保持已完成的倾斜结果。
    this.savedAlignedFootWorldQ = new Quaternion2();
    // 四元数球面插值使用的单位旋转终点。
    this.identityQ = new Quaternion2();
    // 把碰撞面局部法线转换到世界空间。
    this.normalMatrix = new Matrix3();
    // 下一帧动画更新前需要恢复的骨骼及其动画原始姿态。
    this.adjusted = /* @__PURE__ */ new Set();
    this.poseCache = /* @__PURE__ */ new Map();
    // 当前模型生成的脚步相位数据库和运行时状态。
    this.footPhaseClips = /* @__PURE__ */ new Map();
    // 当前模型解析出的骨盆与左右腿链。
    this.hips = null;
    this.enabled = options.enabled ?? true;
    this.debug = options.debug ?? false;
    this.soleSampleDebug = options.soleSampleDebug ?? false;
    this.maxPelvisDrop = Math.max(0, options.maxPelvisDrop ?? this.maxPelvisDrop);
    this.soleHalfWidth = Math.max(0, options.soleHalfWidth ?? this.soleHalfWidth);
    this.soleToeExtend = Math.max(0, options.soleToeExtend ?? this.soleToeExtend);
    this.soleHeelExtend = Math.max(0, options.soleHeelExtend ?? this.soleHeelExtend);
    this.soleSkinThickness = Math.max(0, options.soleSkinThickness ?? this.soleSkinThickness);
    this.moveLiftThreshold = Math.max(0, options.moveLiftThreshold ?? this.moveLiftThreshold);
    this.maxMeshStepDrop = Math.max(0, options.maxMeshStepDrop ?? this.maxMeshStepDrop);
    this.maxMeshStepRaise = Math.max(0, options.maxMeshStepRaise ?? this.maxMeshStepRaise);
    this.meshStepCoplanarThreshold = Math.max(0, options.meshStepCoplanarThreshold ?? this.meshStepCoplanarThreshold);
    this.footPhaseGroundThreshold = Math.max(0, options.footPhaseGroundThreshold ?? this.footPhaseGroundThreshold);
    this.footAlignWeight = MathUtils3.clamp(options.footAlignWeight ?? 1, 0, 1);
    this.maxFootTilt = MathUtils3.clamp(options.maxFootTilt ?? Math.PI / 2, 0, Math.PI);
    const configuredMinBend = MathUtils3.clamp(options.minKneeBend ?? MathUtils3.degToRad(2), 0, Math.PI);
    const configuredMaxBend = MathUtils3.clamp(options.maxKneeBend ?? MathUtils3.degToRad(145), 0, Math.PI);
    this.minKneeBend = Math.min(configuredMinBend, configuredMaxBend);
    this.maxKneeBend = Math.max(configuredMinBend, configuredMaxBend);
    this.raycaster = new Raycaster(new Vector35(), new Vector35(0, -1, 0), 0, this.raycastFar);
    this.raycaster.firstHitOnly = true;
    this.footPhaseOptions = createFootPhaseOptions({
      ...options,
      footPhaseGroundThreshold: this.footPhaseGroundThreshold
    });
    this.footPhaseState = {
      clipName: "",
      normalizedTime: 0,
      left: createFootPhaseRuntimeState(),
      right: createFootPhaseRuntimeState()
    };
    this.twoBoneIKScratch = createTwoBoneIKScratch();
    this.meshStepProbeSamples = ["heelL", "heelR", "toeL", "toeR"].map((name) => ({
      name,
      point: new Vector35(),
      hitPoint: new Vector35(),
      hasHit: false
    }));
    this.skeletonConfig = options.skeleton ?? null;
    this.legs = this.createEmptyLegs();
  }
  /** 挂载到玩家控制器并绑定当前模型骨骼。 */
  onAttach(player) {
    if (this.disposed) {
      throw new Error("[FootIK] \u5DF2\u9500\u6BC1\u7684\u63D2\u4EF6\u4E0D\u80FD\u518D\u6B21\u6302\u8F7D\u3002");
    }
    if (this.player && this.player !== player) this.detachPlayer();
    this.attachPlayer(player);
  }
  /** 从玩家控制器卸载并恢复插件修改。 */
  onDetach() {
    this.detachPlayer();
  }
  /** 在动画更新前恢复上一帧被 IK 修改的骨骼姿态。 */
  onBeforeAnimationUpdate(_delta) {
    if (!this.enabled || this.disposed) return;
    this.restore();
  }
  /** 在动画更新后应用当前帧 Foot IK。 */
  onAfterAnimationUpdate(delta) {
    if (!this.enabled || this.disposed) return;
    this.syncDistanceScale();
    this.update(delta);
    this.updateSoleSampleDebug();
  }
  /** 玩家模型切换后重新绑定骨骼和脚步相位数据。 */
  onPlayerModelChange() {
    if (this.disposed) return;
    this.rebind();
  }
  /** 终止使用插件并释放调试资源。 */
  dispose() {
    if (this.disposed) return;
    this.detachPlayer();
    this.disposed = true;
    this.footPhaseClips.clear();
    this.adjusted.clear();
    this.poseCache.clear();
  }
  // 模型切换后释放旧调试对象，并基于新模型重新绑定全部运行时数据。
  rebind() {
    if (!this.player?.playerModel) return;
    this.restore();
    disposeDebugObjects(this.legs);
    this.syncDistanceScale();
    this.bindSkeleton();
  }
  /** 读取当前角色 scale，未挂载时按 1 处理。 */
  getPlayerScale() {
    const scale = this.player?.playerModelConfig?.scale;
    return typeof scale === "number" && scale > 0 ? scale : 1;
  }
  /** 把 scale=1 基准距离写成当前世界值。 */
  scaleDistance(value) {
    return Math.max(0, value) * this.getPlayerScale();
  }
  /** 把已缩放的世界距离还原为 scale=1 基准值（供 getOptions 使用）。 */
  toBaseDistance(world) {
    return this.appliedScale > 0 ? world / this.appliedScale : world;
  }
  /** 若角色 scale 变化，对距离字段做 ratio 连乘。 */
  syncDistanceScale() {
    const scale = this.getPlayerScale();
    if (scale === this.appliedScale) return;
    this.rescaleDistances(scale);
    this.initSoleLocalSamples(this.legs.left);
    this.initSoleLocalSamples(this.legs.right);
    this.buildFootPhaseDatabase();
  }
  /** 将距离字段从 appliedScale 换算到 newScale。 */
  rescaleDistances(newScale) {
    const next = newScale > 0 ? newScale : 1;
    const ratio = next / this.appliedScale;
    if (ratio === 1) {
      this.appliedScale = next;
      return;
    }
    this.maxPelvisDrop *= ratio;
    this.soleHalfWidth *= ratio;
    this.soleToeExtend *= ratio;
    this.soleHeelExtend *= ratio;
    this.soleSkinThickness *= ratio;
    this.moveLiftThreshold *= ratio;
    this.maxMeshStepDrop *= ratio;
    this.maxMeshStepRaise *= ratio;
    this.meshStepCoplanarThreshold *= ratio;
    this.footPhaseGroundThreshold *= ratio;
    this.pelvisMaxRaise *= ratio;
    this.fakeToeExtend *= ratio;
    this.meshStepEpsilon *= ratio;
    this.sampleRayOriginY *= ratio;
    this.raycastFar *= ratio;
    this.snapEpsilon *= ratio;
    this.raycaster.far = this.raycastFar;
    this.footPhaseOptions.groundThreshold = this.footPhaseGroundThreshold;
    this.appliedScale = next;
  }
  /** 启用或停用 Foot IK；停用时立即恢复插件修改。 */
  setEnabled(enabled) {
    if (this.disposed) return;
    this.enabled = enabled;
    if (!enabled) {
      this.restore();
      this.resetMeshStepOffsetImmediately();
      this.pelvisOffset = 0;
      this.setDebugVisible(false);
      this.setSoleSampleDebugVisible(false);
    } else if (this.debug) {
      this.setDebugEnabled(true);
    }
  }
  // 保存玩家控制器引用并初始化模型相关状态。
  attachPlayer(player) {
    if (this.player === player && this.legs.left.ready) return;
    this.player = player;
    this.syncDistanceScale();
    this.meshBaseY = player.playerModel?.position.y ?? 0;
    this.meshStepOffsetY = 0;
    this.pelvisOffset = 0;
    this.bindSkeleton();
  }
  // 恢复骨骼和模型偏移，释放调试资源并清空所有控制器相关引用。
  detachPlayer() {
    this.restore();
    this.resetMeshStepOffsetImmediately();
    disposeDebugObjects(this.legs);
    this.footPhaseClips.clear();
    this.adjusted.clear();
    this.poseCache.clear();
    this.hips = null;
    this.legs = this.createEmptyLegs();
    this.rescaleDistances(1);
    this.player = null;
    this.meshStepOffsetY = 0;
    this.pelvisOffset = 0;
  }
  // 创建尚未绑定骨骼的左右腿占位状态。
  createEmptyLegs() {
    return {
      left: createLeg("left", [], 3003583),
      right: createLeg("right", [], 16347926)
    };
  }
  // 解析骨骼后初始化脚底采样、脚步相位数据库和调试对象。
  bindSkeleton() {
    const bones = collectBones(this.player?.playerModel);
    this.hips = resolveConfiguredBone(this.skeletonConfig?.hips, bones, "hips") ?? findHips(bones);
    this.legs = {
      left: createLeg("left", bones, 3003583, this.skeletonConfig),
      right: createLeg("right", bones, 16347926, this.skeletonConfig)
    };
    if (!this.hips || !isReadyLeg(this.legs.left) || !isReadyLeg(this.legs.right)) {
      console.warn("[FootIK] \u9AA8\u9ABC\u8BC6\u522B\u4E0D\u5B8C\u6574\uFF0C\u5F53\u524D\u6A21\u578B\u9AA8\u9ABC\u540D\uFF1A", bones.map((b) => b.name));
    }
    this.player?.playerModel?.updateMatrixWorld(true);
    this.meshBaseY = this.player?.playerModel?.position.y ?? this.meshBaseY;
    this.initSoleLocalSamples(this.legs.left);
    this.initSoleLocalSamples(this.legs.right);
    this.buildFootPhaseDatabase();
    this.createDebugObjects();
    this.createSoleSampleDebugObjects();
  }
  // 恢复上一帧 IK 修改前的骨骼姿态
  restore() {
    for (const bone of this.adjusted) {
      const pose = this.poseCache.get(bone);
      if (!pose) continue;
      bone.position.copy(pose.position);
      bone.quaternion.copy(pose.quaternion);
    }
    this.adjusted.clear();
  }
  // 在动画更新后执行每帧腿部 IK 修正。
  update(delta = 1 / 60) {
    if (!this.enabled || this.disposed) return;
    this.updateFootPhaseRuntime();
    if (!this.player?.collider || !this.player.playerCapsule || !this.player.playerIsOnGround || this.player.isFlying) {
      this.resetMeshStepOffset(delta);
      this.setDebugVisible(false);
      return;
    }
    const model = this.player.playerModel;
    model?.updateMatrixWorld(true);
    const moving = this.isLocomotion();
    this.applyMeshStepOffset(delta);
    model?.updateMatrixWorld(true);
    this.updateFoot("left", delta, moving);
    this.updateFoot("right", delta, moving);
    this.applyPelvis(delta);
    this.applyLeg("left", moving);
    this.applyLeg("right", moving);
  }
  // 构建脚步相位库。具体采样和过滤逻辑在 foot-phase.ts 中。
  buildFootPhaseDatabase() {
    const model = this.player?.playerModel;
    const clips = this.player?.animation?.clips ?? [];
    this.footPhaseClips = buildFootPhaseDatabase(
      model,
      clips,
      this.legs,
      this.footPhaseOptions,
      (name) => this.isLocomotionClipName(name)
    );
    if (this.debug && this.footPhaseClips.size === 0) {
      console.warn("[FootIK] \u6CA1\u6709\u751F\u6210\u811A\u6B65\u76F8\u4F4D\u6570\u636E\uFF0C\u8BF7\u786E\u8BA4\u79FB\u52A8\u52A8\u753B\u548C\u811A\u9AA8\u9ABC\u914D\u7F6E\u3002");
    }
  }
  // 根据当前动画播放时间更新左右脚相位。这里只同步状态，不直接驱动 IK。
  updateFootPhaseRuntime() {
    const action = this.player?.animation?.state;
    if (!action) {
      this.footPhaseState.clipName = "";
      return;
    }
    const clip = action.getClip();
    if (clip.duration <= 0) return;
    const data = this.footPhaseClips.get(clip.name);
    this.footPhaseState.clipName = clip.name;
    this.footPhaseState.normalizedTime = (action.time / clip.duration % 1 + 1) % 1;
    if (!data) {
      this.footPhaseState.left = createFootPhaseRuntimeState();
      this.footPhaseState.right = createFootPhaseRuntimeState();
      return;
    }
    const runtime = sampleFootPhaseRuntime(data, this.footPhaseState.normalizedTime, clip.duration);
    this.footPhaseState.left = runtime.left;
    this.footPhaseState.right = runtime.right;
  }
  // 计算单脚 IK 目标、权重和骨盆偏移。
  updateFoot(side, delta, moving) {
    const leg = this.legs[side];
    if (!isReadyLeg(leg)) return;
    const footWorld = leg.foot.getWorldPosition(this.tmpV1);
    const phase = this.footPhaseState?.[side];
    const phasePlanted = moving && !!phase?.planted;
    leg.planted = !moving || phasePlanted;
    const hit = this.castBestFootGround(leg, footWorld);
    if (!hit) {
      leg.plantedWeight = 0;
      leg.movePenetrating = false;
      leg.weight = 0;
      leg.offsetY = 0;
      return;
    }
    this.getWorldHitNormal(hit, leg.hitNormal);
    leg.hitPoint.copy(hit.point);
    if (this.hasFootHitAboveCapsuleBottom(leg)) {
      leg.weight = 0;
      leg.plantedWeight = 0;
      leg.offsetY = 0;
      leg.movePenetrating = false;
      leg.smoothedTarget.copy(footWorld);
      this.updateFootDebug(leg, leg.footSamplePoint, hit.point);
      return;
    }
    const liftAmount = this.getMovePenetrationLift(leg);
    const liftTargetY = footWorld.y + liftAmount;
    const targetY = liftTargetY;
    const target = this.tmpV2.copy(footWorld);
    target.y = targetY;
    leg.movePenetrating = liftAmount > this.moveLiftThreshold;
    const wantedPlantedWeight = leg.planted ? 1 : 0;
    leg.plantedWeight = MathUtils3.damp(leg.plantedWeight ?? 0, wantedPlantedWeight, 10, delta);
    if (leg.movePenetrating) {
      leg.weight = 1;
    } else if (leg.plantedWeight > 1e-3) {
      leg.weight = leg.plantedWeight;
    } else {
      leg.weight = 0;
    }
    leg.offsetY = leg.planted || leg.movePenetrating ? (targetY - footWorld.y) * leg.weight : 0;
    leg.smoothedTarget.copy(leg.planted || leg.movePenetrating ? target : footWorld);
    this.updateFootDebug(leg, leg.footSamplePoint, hit.point);
  }
  // 对一只脚的四个虚拟脚底点分别向下射线，选择命中高度最高的点作为本帧调试/法线参考。
  castBestFootGround(leg, footWorld, samples = leg.soleSamples, footSamplePoint = leg.footSamplePoint) {
    this.updateSoleSamples(leg, footWorld, samples, footSamplePoint);
    let bestHit = null;
    for (const sample of samples) {
      sample.hasHit = false;
      const hit = this.castGroundAtSample(sample.point);
      if (!hit) continue;
      sample.hasHit = true;
      sample.hitPoint.copy(hit.point);
      if (!bestHit || hit.point.y > bestHit.point.y) {
        bestHit = hit;
        footSamplePoint?.copy(sample.point);
      }
    }
    return bestHit;
  }
  // 基于初始化姿态，把脚底四个采样点固定到 foot 骨骼本地空间。
  initSoleLocalSamples(leg) {
    if (!isReadyLeg(leg)) return;
    const footWorld = leg.foot.getWorldPosition(this.tmpV1);
    const toeWorld = leg.toe ? leg.toe.getWorldPosition(this.tmpV2) : this.tmpV2.copy(footWorld).add(this.tmpV3.set(0, 0, 1).applyQuaternion(leg.foot.getWorldQuaternion(this.tmpQ1)).setY(0).normalize().multiplyScalar(this.fakeToeExtend));
    const forward = this.tmpV3.copy(toeWorld).sub(footWorld).setY(0);
    if (forward.lengthSq() < 1e-4) {
      forward.set(0, 0, 1).applyQuaternion(leg.foot.getWorldQuaternion(this.tmpQ1)).setY(0);
    }
    forward.normalize();
    const side = this.tmpV4.crossVectors(forward, this.up).normalize();
    const heelCenter = this.tmpV5.copy(footWorld).addScaledVector(forward, -this.soleHeelExtend);
    const toeCenter = this.tmpV2.copy(toeWorld).addScaledVector(forward, this.soleToeExtend);
    heelCenter.y = toeCenter.y;
    leg.foot.updateMatrixWorld(true);
    const samples = leg.soleSamples;
    samples[0].point.copy(heelCenter).addScaledVector(side, this.soleHalfWidth);
    samples[1].point.copy(heelCenter).addScaledVector(side, -this.soleHalfWidth);
    samples[2].point.copy(toeCenter).addScaledVector(side, this.soleHalfWidth);
    samples[3].point.copy(toeCenter).addScaledVector(side, -this.soleHalfWidth);
    for (const sample of samples) {
      sample.local.copy(sample.point);
      leg.foot.worldToLocal(sample.local);
    }
    leg.footSamplePoint.copy(heelCenter);
  }
  // 把 foot-local 脚底四点转换到世界空间，供射线、穿透检测和调试使用。
  updateSoleSamples(leg, _footWorld, samples = leg.soleSamples, footSamplePoint = leg.footSamplePoint) {
    if (!isReadyLeg(leg)) return;
    leg.foot.updateMatrixWorld(true);
    const sourceSamples = leg.soleSamples;
    const count = Math.min(samples.length, sourceSamples.length);
    for (let i = 0; i < count; i++) {
      samples[i].point.copy(sourceSamples[i].local).applyMatrix4(leg.foot.matrixWorld);
    }
    if (footSamplePoint && samples.length >= 2) {
      footSamplePoint.copy(samples[0].point).add(samples[1].point).multiplyScalar(0.5);
    }
  }
  // 统一穿透检测：四个脚底采样点中，只要 sample.y 低于对应地面 y，就取最大上抬量。
  getMovePenetrationLift(leg) {
    let lift = 0;
    for (const sample of leg.soleSamples) {
      if (!sample.hasHit) continue;
      const penetration = sample.hitPoint.y - sample.point.y;
      if (penetration > this.moveLiftThreshold) {
        lift = Math.max(lift, penetration);
      }
    }
    return lift;
  }
  // 计算胶囊下端球心的世界高度，用于判断碰撞体是否已越过台阶。
  getCapsuleSupportY() {
    const capsule = this.player?.playerCapsule;
    const info = capsule?.capsuleInfo;
    if (!capsule || !info?.segment) return NaN;
    capsule.updateMatrixWorld();
    const start = this.tmpV2.copy(info.segment.start).applyMatrix4(capsule.matrixWorld);
    const end = this.tmpV3.copy(info.segment.end).applyMatrix4(capsule.matrixWorld);
    return Math.min(start.y, end.y);
  }
  // 任意脚底采样交点高过胶囊支撑高度时，本帧这条腿不做脚 IK。
  hasFootHitAboveCapsuleBottom(leg) {
    const capsuleSupportY = this.getCapsuleSupportY();
    if (!Number.isFinite(capsuleSupportY)) return false;
    for (const sample of leg.soleSamples) {
      if (sample.hasHit && sample.hitPoint.y > capsuleSupportY) return true;
    }
    return false;
  }
  // 当胶囊支撑高度与双脚地面不一致时，用 mesh 做视觉台阶补偿：
  // - 双脚同平面且高于胶囊 → 上抬 mesh，避免只抬脚导致深蹲
  // - 脚地面低于胶囊 → 下拽 mesh（胶囊已上台阶、脚还在低处）
  applyMeshStepOffset(delta) {
    const model = this.player?.playerModel;
    const capsule = this.player?.playerCapsule;
    if (!model || !capsule) return;
    const capsuleHit = this.castCapsuleGround();
    if (!capsuleHit) {
      this.resetMeshStepOffset(delta);
      return;
    }
    let leftGroundY = NaN;
    let rightGroundY = NaN;
    for (const side of ["left", "right"]) {
      const leg = this.legs[side];
      if (!isReadyLeg(leg)) continue;
      const footWorld = leg.foot.getWorldPosition(this.tmpV1);
      const footHit = this.castBestFootGround(
        leg,
        footWorld,
        this.meshStepProbeSamples,
        null
      );
      if (!footHit) continue;
      if (side === "left") leftGroundY = footHit.point.y;
      else rightGroundY = footHit.point.y;
    }
    if (!Number.isFinite(leftGroundY) || !Number.isFinite(rightGroundY)) {
      return;
    }
    const capsuleGroundY = capsuleHit.point.y;
    const supportY = Math.min(leftGroundY, rightGroundY);
    const planeDelta = Math.abs(leftGroundY - rightGroundY);
    const heightDelta = supportY - capsuleGroundY;
    let wantedOffset = 0;
    if (planeDelta <= this.meshStepCoplanarThreshold && heightDelta > this.meshStepEpsilon) {
      wantedOffset = MathUtils3.clamp(heightDelta, 0, this.maxMeshStepRaise);
    } else if (heightDelta < -this.meshStepEpsilon) {
      wantedOffset = MathUtils3.clamp(heightDelta, -this.maxMeshStepDrop, 0);
    }
    this.setMeshStepOffset(wantedOffset, delta);
  }
  // 平滑设置人物 mesh 相对胶囊的台阶视觉偏移。
  setMeshStepOffset(wantedOffset, delta) {
    const model = this.player?.playerModel;
    if (!model) return;
    const speed = 10;
    this.meshStepOffsetY = MathUtils3.damp(this.meshStepOffsetY, wantedOffset, speed, delta);
    if (Math.abs(this.meshStepOffsetY) < this.snapEpsilon) this.meshStepOffsetY = 0;
    model.position.y = this.meshBaseY + this.meshStepOffsetY;
    model.updateMatrixWorld(true);
  }
  // 离地、没有命中地面，或不需要台阶补偿时，让 mesh 回到胶囊下的基准位置。
  resetMeshStepOffset(delta) {
    this.setMeshStepOffset(0, delta);
  }
  // 立即恢复人物 mesh 的基准高度，用于停用和卸载。
  resetMeshStepOffsetImmediately() {
    const model = this.player?.playerModel;
    this.meshStepOffsetY = 0;
    if (!model) return;
    model.position.y = this.meshBaseY;
    model.updateMatrixWorld(true);
  }
  // 判断当前动画是否属于移动类动画。
  isLocomotion() {
    const name = this.player?.animation.state?.getClip().name ?? "";
    return this.isLocomotionClipName(name);
  }
  // 统一判断脚步相位采样和运行时移动状态：直接使用 playerModelConfig 中的移动动画名。
  isLocomotionClipName(name) {
    if (!name) return false;
    const config = this.player?.playerModelConfig;
    if (!config) return false;
    return [
      config.walkAnim,
      config.runAnim,
      config.leftWalkAnim,
      config.rightWalkAnim,
      config.backwardAnim
    ].filter((value) => !!value).includes(name);
  }
  // 从骨骼采样点上方发射射线。
  castGroundAtSample(sampleWorld) {
    return this.castGroundFrom(sampleWorld.x, sampleWorld.y + this.sampleRayOriginY, sampleWorld.z);
  }
  // 从胶囊中心向下检测当前碰撞体真正支撑在哪个地面高度。
  castCapsuleGround() {
    const capsule = this.player?.playerCapsule;
    if (!capsule) return null;
    return this.castGroundFrom(capsule.position.x, capsule.position.y, capsule.position.z);
  }
  // 从指定世界坐标向下射线检测可踩踏地面。
  castGroundFrom(x, y, z) {
    const collider = this.player?.collider;
    if (!collider) return null;
    this.raycaster.ray.origin.set(x, y, z);
    const hits = this.raycaster.intersectObject(collider, false);
    return hits.find((hit) => this.getWorldHitNormal(hit, this.tmpV3).y > 0.18) ?? null;
  }
  // 将射线命中的局部法线转换为世界空间法线。
  getWorldHitNormal(hit, target) {
    target.copy(hit.face?.normal ?? this.up);
    this.normalMatrix.getNormalMatrix(hit.object.matrixWorld);
    target.applyMatrix3(this.normalMatrix).normalize();
    return target;
  }
  // 根据双脚高度差对骨盆做平滑补偿。
  applyPelvis(delta) {
    if (!this.hips) return;
    const left = this.legs.left.offsetY;
    const right = this.legs.right.offsetY;
    const leftW = this.legs.left.weight;
    const rightW = this.legs.right.weight;
    const wantedWorldOffset = MathUtils3.clamp(
      Math.min(left * leftW, right * rightW),
      -this.maxPelvisDrop,
      this.pelvisMaxRaise
    );
    this.pelvisOffset = MathUtils3.damp(this.pelvisOffset, wantedWorldOffset, 12, delta);
    if (Math.abs(this.pelvisOffset) < this.snapEpsilon) return;
    this.capture(this.hips);
    const parentScale = this.hips.parent?.getWorldScale(this.tmpV1).y || 1;
    this.hips.position.y += this.pelvisOffset / parentScale;
    this.hips.updateMatrixWorld(true);
  }
  // 对指定腿执行 IK 求解并贴合脚掌。
  applyLeg(side, useStraightPole) {
    const leg = this.legs[side];
    if (!isReadyLeg(leg) || leg.weight <= 1e-3) return;
    this.savedFootWorldQ.copy(leg.foot.getWorldQuaternion(this.tmpQ1));
    this.solveLeg(leg, leg.smoothedTarget, leg.weight, useStraightPole);
    this.preserveFootWorldRotation(leg, this.savedFootWorldQ, leg.weight);
    this.alignFootToGround(leg);
    this.correctPostAlignSoleContact(leg, useStraightPole);
  }
  // 抵消腿部 IK 对 foot 子骨骼造成的被动旋转，保留动画本来的脚掌朝向。
  preserveFootWorldRotation(leg, animatedWorldQ, weight) {
    this.capture(leg.foot);
    const currentWorldQ = leg.foot.getWorldQuaternion(this.tmpQ1);
    currentWorldQ.slerp(animatedWorldQ, MathUtils3.clamp(weight, 0, 1));
    const parentWorldQ = leg.foot.parent?.getWorldQuaternion(this.tmpQ2);
    if (!parentWorldQ) return;
    leg.foot.quaternion.copy(parentWorldQ.invert().multiply(currentWorldQ));
    leg.foot.updateMatrixWorld(true);
  }
  // 使用受约束的双骨骼 IK，让脚靠近目标点。
  solveLeg(leg, target, weight, useStraightPole = false) {
    let kneePlaneNormal;
    if (useStraightPole) {
      const capsule = this.player?.playerCapsule;
      if (!capsule) return;
      kneePlaneNormal = this.tmpV4.set(1, 0, 0).applyQuaternion(capsule.getWorldQuaternion(this.tmpQ3)).normalize();
    }
    solveTwoBoneIK(leg, target, weight, {
      capture: (bone) => this.capture(bone),
      minKneeBend: this.minKneeBend,
      maxKneeBend: this.maxKneeBend,
      kneePlaneNormal,
      scratch: this.twoBoneIKScratch
    });
  }
  // 脚掌贴坡会绕 foot 骨骼旋转，旋转后重新校正脚底接触。
  correctPostAlignSoleContact(leg, useStraightPole) {
    if (leg.weight <= 1e-3) return;
    const footWorld = leg.foot.getWorldPosition(this.tmpV1);
    this.updateSoleSamples(leg, footWorld);
    let contactOffset = -Infinity;
    let anyHit = false;
    for (const sample of leg.soleSamples) {
      sample.hasHit = false;
      const hit = this.castGroundAtSample(sample.point);
      if (!hit) continue;
      sample.hasHit = true;
      sample.hitPoint.copy(hit.point);
      anyHit = true;
      const offset = hit.point.y - sample.point.y;
      contactOffset = Math.max(contactOffset, offset);
    }
    if (!anyHit) return;
    const slopeContactWeight = MathUtils3.clamp(leg.hitNormal.y, 0, 1);
    contactOffset += this.soleSkinThickness * slopeContactWeight;
    if (Math.abs(contactOffset) <= this.snapEpsilon) return;
    this.savedAlignedFootWorldQ.copy(leg.foot.getWorldQuaternion(this.tmpQ1));
    const correctedTarget = this.tmpV2.copy(footWorld).addScaledVector(this.up, contactOffset);
    this.solveLeg(leg, correctedTarget, leg.weight, useStraightPole);
    this.preserveFootWorldRotation(leg, this.savedAlignedFootWorldQ, 1);
  }
  // 根据地面法线轻微调整脚掌朝向。
  alignFootToGround(leg) {
    if (leg.hitNormal.y < 0.35 || leg.weight <= 1e-3) return;
    this.capture(leg.foot);
    const footWorldQ = leg.foot.getWorldQuaternion(this.tmpQ1);
    const alignQ = this.tmpQ2.setFromUnitVectors(this.up, leg.hitNormal);
    const maxTilt = this.maxFootTilt;
    const realAngle = 2 * Math.acos(MathUtils3.clamp(alignQ.w, -1, 1));
    if (realAngle > maxTilt) {
      alignQ.slerp(this.identityQ, 1 - maxTilt / realAngle);
    }
    alignQ.slerp(this.identityQ, 1 - leg.weight * this.footAlignWeight);
    const targetWorldQ = alignQ.multiply(footWorldQ);
    const parentWorldQ = leg.foot.parent?.getWorldQuaternion(this.tmpQ3);
    if (!parentWorldQ) return;
    leg.foot.quaternion.copy(parentWorldQ.invert().multiply(targetWorldQ));
    leg.foot.updateMatrixWorld(true);
  }
  // 保存骨骼原始姿态，便于下一帧恢复。
  capture(bone) {
    if (this.adjusted.has(bone)) return;
    let pose = this.poseCache.get(bone);
    if (!pose) {
      pose = {
        position: new Vector35(),
        quaternion: new Quaternion2()
      };
      this.poseCache.set(bone, pose);
    }
    pose.position.copy(bone.position);
    pose.quaternion.copy(bone.quaternion);
    this.adjusted.add(bone);
  }
  // 创建调试用的脚目标标记和射线线段。
  createDebugObjects() {
    createDebugObjects(this.player?.scene ?? null, this.legs, this.debug);
  }
  // 更新单只脚的调试标记和检测线位置。
  updateFootDebug(leg, footWorld, hitPoint) {
    updateFootDebug(this.debug, leg, footWorld, hitPoint);
  }
  // 统一切换腿部 IK 调试对象的显示状态。
  setDebugVisible(visible) {
    setDebugVisible(this.legs, visible);
  }
  // 按需创建跟随 foot 骨骼的脚底本地采样点调试对象。
  createSoleSampleDebugObjects() {
    createSoleSampleDebugObjects(this.player?.scene ?? null, this.legs, this.soleSampleDebug);
  }
  // 更新左右脚采样点和对应射线的调试显示。
  updateSoleSampleDebug() {
    updateSoleSampleDebugObjects(
      this.soleSampleDebug,
      this.player?.scene ?? null,
      this.legs,
      (leg, footWorld, samples, footSamplePoint) => {
        this.updateSoleSamples(leg, footWorld, samples, footSamplePoint);
      },
      this.tmpV1
    );
  }
  // 统一切换脚底本地采样调试对象的显示状态。
  setSoleSampleDebugVisible(visible) {
    setSoleSampleDebugVisible(this.legs, visible);
  }
  /** 控制脚部 IK 目标和检测射线等调试对象的显隐。 */
  setDebugEnabled(enabled) {
    if (this.disposed) return;
    this.debug = enabled;
    if (enabled) {
      this.createDebugObjects();
    }
    this.setDebugVisible(enabled);
  }
  /** 控制四个 foot-local 脚底采样点调试对象的显隐。 */
  setSoleSampleDebugEnabled(enabled) {
    if (this.disposed) return;
    this.soleSampleDebug = enabled;
    if (enabled) {
      this.createSoleSampleDebugObjects();
    }
    this.setSoleSampleDebugVisible(enabled);
  }
  /** 读取当前可调配置（不含 skeleton）。距离类参数返回 scale=1 基准值。 */
  getOptions() {
    return {
      enabled: this.enabled,
      debug: this.debug,
      soleSampleDebug: this.soleSampleDebug,
      maxPelvisDrop: this.toBaseDistance(this.maxPelvisDrop),
      soleHalfWidth: this.toBaseDistance(this.soleHalfWidth),
      soleToeExtend: this.toBaseDistance(this.soleToeExtend),
      soleHeelExtend: this.toBaseDistance(this.soleHeelExtend),
      soleSkinThickness: this.toBaseDistance(this.soleSkinThickness),
      footAlignWeight: this.footAlignWeight,
      maxFootTilt: this.maxFootTilt,
      minKneeBend: this.minKneeBend,
      maxKneeBend: this.maxKneeBend,
      moveLiftThreshold: this.toBaseDistance(this.moveLiftThreshold),
      maxMeshStepDrop: this.toBaseDistance(this.maxMeshStepDrop),
      maxMeshStepRaise: this.toBaseDistance(this.maxMeshStepRaise),
      meshStepCoplanarThreshold: this.toBaseDistance(this.meshStepCoplanarThreshold),
      footPhaseSampleCount: this.footPhaseOptions.sampleCount,
      footPhaseGroundThreshold: this.toBaseDistance(this.footPhaseGroundThreshold),
      footPhaseMinContactRatio: this.footPhaseOptions.minContactRatio,
      footPhaseSpeedSlack: this.footPhaseOptions.speedSlack
    };
  }
  /**
   * 运行时更新部分配置。
   * 距离类参数传入 scale=1 基准值，内部会乘以当前 playerModelConfig.scale。
   * sole 尺寸变化会重建本地采样点，脚步相位相关参数变化会重建相位库。
   */
  configure(options) {
    if (this.disposed) return;
    if (options.enabled !== void 0) this.setEnabled(options.enabled);
    if (options.debug !== void 0) this.setDebugEnabled(options.debug);
    if (options.soleSampleDebug !== void 0) this.setSoleSampleDebugEnabled(options.soleSampleDebug);
    let soleDirty = false;
    let phaseDirty = false;
    if (options.maxPelvisDrop !== void 0) {
      this.maxPelvisDrop = this.scaleDistance(options.maxPelvisDrop);
    }
    if (options.soleHalfWidth !== void 0) {
      this.soleHalfWidth = this.scaleDistance(options.soleHalfWidth);
      soleDirty = true;
    }
    if (options.soleToeExtend !== void 0) {
      this.soleToeExtend = this.scaleDistance(options.soleToeExtend);
      soleDirty = true;
    }
    if (options.soleHeelExtend !== void 0) {
      this.soleHeelExtend = this.scaleDistance(options.soleHeelExtend);
      soleDirty = true;
    }
    if (options.soleSkinThickness !== void 0) {
      this.soleSkinThickness = this.scaleDistance(options.soleSkinThickness);
    }
    if (options.footAlignWeight !== void 0) {
      this.footAlignWeight = MathUtils3.clamp(options.footAlignWeight, 0, 1);
    }
    if (options.maxFootTilt !== void 0) {
      this.maxFootTilt = MathUtils3.clamp(options.maxFootTilt, 0, Math.PI);
    }
    if (options.minKneeBend !== void 0 || options.maxKneeBend !== void 0) {
      const minBend = MathUtils3.clamp(options.minKneeBend ?? this.minKneeBend, 0, Math.PI);
      const maxBend = MathUtils3.clamp(options.maxKneeBend ?? this.maxKneeBend, 0, Math.PI);
      this.minKneeBend = Math.min(minBend, maxBend);
      this.maxKneeBend = Math.max(minBend, maxBend);
    }
    if (options.moveLiftThreshold !== void 0) {
      this.moveLiftThreshold = this.scaleDistance(options.moveLiftThreshold);
    }
    if (options.maxMeshStepDrop !== void 0) {
      this.maxMeshStepDrop = this.scaleDistance(options.maxMeshStepDrop);
    }
    if (options.maxMeshStepRaise !== void 0) {
      this.maxMeshStepRaise = this.scaleDistance(options.maxMeshStepRaise);
    }
    if (options.meshStepCoplanarThreshold !== void 0) {
      this.meshStepCoplanarThreshold = this.scaleDistance(options.meshStepCoplanarThreshold);
    }
    if (options.footPhaseGroundThreshold !== void 0) {
      this.footPhaseGroundThreshold = this.scaleDistance(options.footPhaseGroundThreshold);
      this.footPhaseOptions.groundThreshold = this.footPhaseGroundThreshold;
      phaseDirty = true;
    }
    if (options.footPhaseSampleCount !== void 0 || options.footPhaseMinContactRatio !== void 0 || options.footPhaseSpeedSlack !== void 0) {
      this.footPhaseOptions = createFootPhaseOptions({
        footPhaseSampleCount: options.footPhaseSampleCount ?? this.footPhaseOptions.sampleCount,
        footPhaseGroundThreshold: this.footPhaseGroundThreshold,
        footPhaseMinContactRatio: options.footPhaseMinContactRatio ?? this.footPhaseOptions.minContactRatio,
        footPhaseSpeedSlack: options.footPhaseSpeedSlack ?? this.footPhaseOptions.speedSlack
      });
      phaseDirty = true;
    }
    if (soleDirty) {
      this.initSoleLocalSamples(this.legs.left);
      this.initSoleLocalSamples(this.legs.right);
    }
    if (phaseDirty) {
      this.buildFootPhaseDatabase();
    }
  }
  /** 返回指定脚当前动画相位的调试文本。 */
  getFootPhaseDebugText(side) {
    return getFootPhaseDebugText(this.footPhaseState, this.footPhaseClips, side);
  }
};
export {
  FootIK
};
//# sourceMappingURL=foot-ik.mjs.map