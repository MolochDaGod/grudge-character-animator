import * as THREE from "three";

/**
 * Class signature effects: one small, localized effect per class that follows
 * specific bones (hands, head, feet). Replaces whole-texture / whole-mesh class
 * tints: nothing here recolours the character's own materials.
 *
 * Framework-free (three only). Usage:
 *   const fx = attachClassFx(kit.root, "raider", sceneParent);
 *   // in the render loop:  fx.update(dt);
 *   fx.setIntensity(0..1); fx.setEnabled(false); fx.dispose();
 *
 * Effects live in a container added to `parent` (normally the same group the
 * character sits in) and are placed in world space every frame, so particle
 * sizes stay in metres regardless of the rig's bone scale.
 */

export type ClassFxId =
  | "warrior"
  | "raider"
  | "mage"
  | "priest"
  | "ranger"
  | "thief"
  | "worge"
  | "verduror";

type Behavior = "glow" | "sparks" | "motes" | "leaves" | "puffs" | "eyes" | "warm";

interface FxSpec {
  anchors: string[]; // canonical bone keys (see BONE_KEYS)
  behavior: Behavior;
  color: string;
  size: number; // metres
  count: number;
  label: string;
}

export const CLASS_FX: Record<ClassFxId, FxSpec> = {
  warrior: { anchors: ["L_Hand", "R_Hand"], behavior: "glow", color: "#d12a1e", size: 0.11, count: 1, label: "Red glow on the hands, slow pulse" },
  raider: { anchors: ["L_Hand", "R_Hand"], behavior: "sparks", color: "#7fd3ff", size: 0.025, count: 14, label: "Small sparks and electric jolts on the hands" },
  mage: { anchors: ["R_Hand"], behavior: "motes", color: "#8a7dff", size: 0.03, count: 5, label: "A few orbiting rune motes" },
  priest: { anchors: ["L_Hand", "R_Hand"], behavior: "warm", color: "#ffe7a3", size: 0.09, count: 1, label: "Soft warm light on the hands" },
  ranger: { anchors: ["R_Hand"], behavior: "motes", color: "#cfe8d0", size: 0.02, count: 4, label: "Thin wind wisps at the draw hand" },
  thief: { anchors: ["L_Foot", "R_Foot"], behavior: "puffs", color: "#5a5a66", size: 0.06, count: 6, label: "Faint smoke puffs at the feet" },
  worge: { anchors: ["Head"], behavior: "eyes", color: "#ffb347", size: 0.022, count: 2, label: "Amber eye glow" },
  verduror: { anchors: ["L_Hand", "R_Hand"], behavior: "leaves", color: "#6fae4b", size: 0.03, count: 6, label: "A few drifting leaves and pollen; no green wash" },
};

const BONE_KEYS: Record<string, RegExp> = {
  L_Hand: /^Bip001[ _]L[ _]Hand$/,
  R_Hand: /^Bip001[ _]R[ _]Hand$/,
  L_Foot: /^Bip001[ _]L[ _]Foot$/,
  R_Foot: /^Bip001[ _]R[ _]Foot$/,
  Head: /^Bip001[ _]Head$/,
};

let _dot: THREE.DataTexture | null = null;
/** 32×32 soft round dot, built without a canvas so it also works in workers/tests. */
function dotTexture(): THREE.DataTexture {
  if (_dot) return _dot;
  const n = 32;
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const dx = (x + 0.5) / n - 0.5;
      const dy = (y + 0.5) / n - 0.5;
      const a = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy) * 2);
      const i = (y * n + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = 255;
      data[i + 3] = Math.round(255 * a * a);
    }
  }
  _dot = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  _dot.needsUpdate = true;
  return _dot;
}

interface Anchor {
  bone: THREE.Object3D;
  group: THREE.Group;
  points: THREE.Points;
  pos: Float32Array;
  vel: Float32Array;
  life: Float32Array;
  arc?: THREE.Line;
  arcTimer: number;
}

export interface ClassFxHandle {
  classId: ClassFxId;
  label: string;
  update(dt: number): void;
  setIntensity(v: number): void;
  setEnabled(on: boolean): void;
  dispose(): void;
}

function findBone(root: THREE.Object3D, key: string): THREE.Object3D | null {
  const re = BONE_KEYS[key];
  let hit: THREE.Object3D | null = null;
  root.traverse((o) => {
    if (!hit && re.test(o.name)) hit = o;
  });
  return hit;
}

export function isClassFxId(id: string): id is ClassFxId {
  return id in CLASS_FX;
}

/** Returns null for classes without an effect (e.g. "unarmed") or rigs without the anchor bones. */
export function attachClassFx(
  character: THREE.Object3D,
  classId: string,
  parent: THREE.Object3D,
): ClassFxHandle | null {
  if (!isClassFxId(classId)) return null;
  const spec = CLASS_FX[classId];
  const container = new THREE.Group();
  container.name = `classFx:${classId}`;
  parent.add(container);
  const color = new THREE.Color(spec.color);
  const anchors: Anchor[] = [];
  let intensity = 1;
  let enabled = true;
  let t = 0;

  for (const key of spec.anchors) {
    const bone = findBone(character, key);
    if (!bone) continue;
    const group = new THREE.Group();
    container.add(group);
    const n = spec.count;
    const pos = new Float32Array(n * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color,
      size: spec.size,
      map: dotTexture(),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    });
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    group.add(points);
    const a: Anchor = { bone, group, points, pos, vel: new Float32Array(n * 3), life: new Float32Array(n), arcTimer: Math.random() };
    for (let i = 0; i < n; i++) a.life[i] = Math.random();
    if (spec.behavior === "sparks") {
      const lg = new THREE.BufferGeometry();
      lg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(6 * 3), 3));
      a.arc = new THREE.Line(lg, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
      a.arc.frustumCulled = false;
      group.add(a.arc);
    }
    anchors.push(a);
  }
  if (!anchors.length) {
    parent.remove(container);
    return null;
  }

  const tmp = new THREE.Vector3();
  const rnd = (s: number) => (Math.random() - 0.5) * s;

  function step(a: Anchor, dt: number) {
    const n = spec.count;
    const p = a.pos;
    const mat = a.points.material as THREE.PointsMaterial;
    switch (spec.behavior) {
      case "glow":
      case "warm": {
        const pulse = spec.behavior === "glow" ? 1 + 0.08 * (0.5 + 0.5 * Math.sin(t * 2.2)) : 1;
        p[0] = p[1] = p[2] = 0;
        mat.size = spec.size * pulse;
        mat.opacity = (spec.behavior === "glow" ? 0.75 : 0.45 + 0.1 * Math.sin(t * 1.3)) * intensity;
        break;
      }
      case "sparks": {
        for (let i = 0; i < n; i++) {
          a.life[i] -= dt * 3.5;
          if (a.life[i] <= 0) {
            a.life[i] = 0.4 + Math.random() * 0.6;
            p[i * 3] = rnd(0.06); p[i * 3 + 1] = rnd(0.06); p[i * 3 + 2] = rnd(0.06);
            a.vel[i * 3] = rnd(0.5); a.vel[i * 3 + 1] = Math.random() * 0.4; a.vel[i * 3 + 2] = rnd(0.5);
          }
          p[i * 3] += a.vel[i * 3] * dt; p[i * 3 + 1] += a.vel[i * 3 + 1] * dt; p[i * 3 + 2] += a.vel[i * 3 + 2] * dt;
        }
        mat.opacity = 0.9 * intensity;
        if (a.arc) {
          a.arcTimer -= dt;
          const am = a.arc.material as THREE.LineBasicMaterial;
          if (a.arcTimer <= 0) {
            a.arcTimer = 0.6 + Math.random() * 1.4; // a jolt every 0.6–2.0 s
            const lp = a.arc.geometry.getAttribute("position") as THREE.BufferAttribute;
            for (let k = 0; k < 6; k++) lp.setXYZ(k, rnd(0.03) + (k / 5 - 0.5) * 0.12, rnd(0.05), rnd(0.03));
            lp.needsUpdate = true;
            am.opacity = intensity;
          } else {
            am.opacity = Math.max(0, am.opacity - dt * 9);
          }
        }
        break;
      }
      case "motes": {
        for (let i = 0; i < n; i++) {
          const ang = t * 1.6 + (i / n) * Math.PI * 2;
          p[i * 3] = Math.cos(ang) * 0.08; p[i * 3 + 1] = Math.sin(t * 2 + i) * 0.03; p[i * 3 + 2] = Math.sin(ang) * 0.08;
        }
        mat.opacity = 0.7 * intensity;
        break;
      }
      case "leaves": {
        for (let i = 0; i < n; i++) {
          a.life[i] -= dt * 0.35;
          if (a.life[i] <= 0) {
            a.life[i] = 1;
            p[i * 3] = rnd(0.08); p[i * 3 + 1] = 0.02; p[i * 3 + 2] = rnd(0.08);
          }
          p[i * 3] += Math.sin(t * 1.5 + i) * 0.02 * dt; p[i * 3 + 1] -= 0.06 * dt; p[i * 3 + 2] += Math.cos(t * 1.2 + i) * 0.02 * dt;
        }
        mat.opacity = 0.65 * intensity;
        break;
      }
      case "puffs": {
        for (let i = 0; i < n; i++) {
          a.life[i] -= dt * 0.8;
          if (a.life[i] <= 0) { a.life[i] = 1; p[i * 3] = rnd(0.08); p[i * 3 + 1] = 0; p[i * 3 + 2] = rnd(0.08); }
          p[i * 3 + 1] += 0.05 * dt;
        }
        mat.opacity = 0.25 * intensity;
        break;
      }
      case "eyes": {
        // two dots slightly in front of the head; offsets are applied in world space
        p[0] = -0.025; p[1] = 0.05; p[2] = 0.08; p[3] = 0.025; p[4] = 0.05; p[5] = 0.08;
        mat.opacity = (0.75 + 0.15 * Math.sin(t * 3)) * intensity;
        break;
      }
    }
    (a.points.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
  }

  return {
    classId,
    label: spec.label,
    update(dt: number) {
      if (!enabled || intensity <= 0) {
        container.visible = false;
        return;
      }
      container.visible = true;
      t += dt;
      for (const a of anchors) {
        a.bone.getWorldPosition(tmp);
        parent.worldToLocal(tmp);
        a.group.position.copy(tmp);
        if (spec.behavior === "eyes") {
          a.bone.getWorldQuaternion(a.group.quaternion);
        }
        step(a, dt);
      }
    },
    setIntensity(v: number) {
      intensity = Math.max(0, Math.min(1, v));
    },
    setEnabled(on: boolean) {
      enabled = on;
    },
    dispose() {
      for (const a of anchors) {
        a.points.geometry.dispose();
        (a.points.material as THREE.Material).dispose();
        if (a.arc) {
          a.arc.geometry.dispose();
          (a.arc.material as THREE.Material).dispose();
        }
      }
      parent.remove(container);
    },
  };
}
