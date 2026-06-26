import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useCharacterStore } from "../../hooks/useCharacterStore";
import { FaceTextureController } from "../../utils/faceOverlay";

interface FaceOverlayProps {
  modelObj: THREE.Object3D;
}

/**
 * Painterly expression face that lives ON the head.
 *
 * Unlike a camera-facing billboard (which reads as a flat floating sticker),
 * this patch is oriented WITH the head bone and conformed to a gently convex,
 * lit surface, so it sits in the painted face and tracks every animation/turn.
 * It only draws features (eyes / brows / mouth) over feathered-transparent
 * skin, so the head's own hand-painted skin shows through. Purely additive — it
 * never touches the character mesh, skeleton or skinning.
 *
 * Alignment over the painted face is user-tunable (offset Y/Z, scale, yaw,
 * pitch) because each race/head variant places the face slightly differently in
 * head-local space and the result can only be judged visually.
 */
export function FaceOverlay({ modelObj }: FaceOverlayProps) {
  const enabled = useCharacterStore((s) => s.faceOverlayEnabled);
  const expression = useCharacterStore((s) => s.faceExpression);
  const offsetY = useCharacterStore((s) => s.faceOffsetY);
  const offsetZ = useCharacterStore((s) => s.faceOffsetZ);
  const faceScale = useCharacterStore((s) => s.faceScale);
  const faceYaw = useCharacterStore((s) => s.faceYaw);
  const facePitch = useCharacterStore((s) => s.facePitch);

  const meshRef = useRef<THREE.Mesh>(null);
  const controller = useMemo(() => new FaceTextureController(), []);

  // Gently convex patch (dome bulging toward +Z) so it wraps the face instead
  // of sitting flat. +Z is the outward face normal; +Y is up.
  const geometry = useMemo(() => {
    const geo = new THREE.PlaneGeometry(1, 1, 20, 20);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const curv = 0.14;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const r2 = x * x + y * y; // 0 at center, 0.5 at corners
      const z = curv * Math.max(0, 1 - r2 / 0.25); // dome, 0 at the rim
      pos.setZ(i, z);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  }, []);

  // Resolve the head bone + a head-height metric for sizing/placement.
  const { headBone, headHeight } = useMemo(() => {
    // Match unifySkeletons' canonical rule: breadth-first, FIRST (shallowest)
    // bone of a given name. The FBX ships duplicate bone names; the mixer drives
    // the shallowest one, so the overlay must anchor to that exact instance or
    // it drifts during animation.
    let head: THREE.Bone | null = null;
    const queue: THREE.Object3D[] = [...modelObj.children];
    while (queue.length) {
      const node = queue.shift()!;
      if (node instanceof THREE.Bone && node.name === "Bip001_Head") {
        head = node;
        break;
      }
      queue.push(...node.children);
    }
    if (!head) {
      console.warn("[FaceOverlay] no Bip001_Head bone found — overlay falls back to model origin");
    }

    // Size from the SkinnedMesh body bounds only — static off-origin gear would
    // inflate a full-object bbox and distort the metric.
    const box = new THREE.Box3();
    let any = false;
    modelObj.traverse((n) => {
      if (n instanceof THREE.SkinnedMesh) { box.expandByObject(n); any = true; }
    });
    if (!any) box.setFromObject(modelObj);
    const size = box.getSize(new THREE.Vector3());
    return { headBone: head as THREE.Object3D | null, headHeight: Math.max(size.y * 0.13, 0.05) };
  }, [modelObj]);

  useEffect(() => () => { controller.dispose(); geometry.dispose(); }, [controller, geometry]);

  // Animation timers (talk mouth-flap + idle blink).
  const talkT = useRef(0);
  const blinkT = useRef(0);
  const nextBlink = useRef(2 + Math.random() * 3);
  const blinkAmt = useRef(0);
  const mouthOpen = useRef(0);

  // Face-forward / up expressed in head-LOCAL space, captured once. The model is
  // rotated so the character faces world +Z (toward the default camera), so the
  // outward face normal at rest is world +Z and up is world +Y. We bake those
  // into the head bone's local frame so the patch tracks the head through any
  // animation without re-deriving from the (possibly turned) world pose.
  const localBasis = useRef<{ fwd: THREE.Vector3; up: THREE.Vector3 } | null>(null);

  // Re-capture the basis whenever the model (race/variant) changes, since the
  // ref persists across re-renders even when the component isn't remounted.
  useEffect(() => { localBasis.current = null; }, [modelObj, headBone]);

  // Scratch objects (avoid per-frame allocation).
  const _headPos = useRef(new THREE.Vector3());
  const _headQuat = useRef(new THREE.Quaternion());
  const _fwd = useRef(new THREE.Vector3());
  const _up = useRef(new THREE.Vector3());
  const _right = useRef(new THREE.Vector3());
  const _mat = useRef(new THREE.Matrix4());
  const _q = useRef(new THREE.Quaternion());
  const _qTmp = useRef(new THREE.Quaternion());
  const _parentQuat = useRef(new THREE.Quaternion());
  const _target = useRef(new THREE.Vector3());

  useFrame((_state, delta) => {
    const mesh = meshRef.current;
    if (!mesh || !enabled) return;

    const dt = Math.min(delta, 0.1); // clamp to avoid huge jumps after a stall

    // ── Talk: oscillate the mouth with a little jitter ──
    if (expression === "talk") {
      talkT.current += dt;
      const base = Math.sin(talkT.current * 13) * 0.5 + 0.5;
      const jitter = Math.sin(talkT.current * 27 + 1.3) * 0.18;
      mouthOpen.current = THREE.MathUtils.clamp(base + jitter, 0, 1);
    } else {
      mouthOpen.current = 0;
    }

    // ── Idle blink (skip while hurt — eyes already squinted) ──
    blinkT.current += dt;
    if (blinkAmt.current > 0) {
      blinkAmt.current -= dt / 0.16; // quick close→open over ~0.16s
      if (blinkAmt.current < 0) blinkAmt.current = 0;
    } else if (blinkT.current >= nextBlink.current && expression !== "hurt") {
      blinkAmt.current = 1;
      blinkT.current = 0;
      nextBlink.current = 2 + Math.random() * 3.5;
    }
    const blink = blinkAmt.current > 0 ? Math.sin(blinkAmt.current * Math.PI) : 0;

    controller.update(expression, mouthOpen.current, blink);

    // ── Resolve head world transform ──
    if (headBone) {
      headBone.getWorldPosition(_headPos.current);
      headBone.getWorldQuaternion(_headQuat.current);
    } else {
      _headPos.current.setFromMatrixPosition(modelObj.matrixWorld);
      modelObj.getWorldQuaternion(_headQuat.current);
    }

    // Capture the head-local facing/up basis once from the world rest pose.
    if (!localBasis.current) {
      const inv = _headQuat.current.clone().invert();
      localBasis.current = {
        fwd: new THREE.Vector3(0, 0, 1).applyQuaternion(inv).normalize(),
        up: new THREE.Vector3(0, 1, 0).applyQuaternion(inv).normalize(),
      };
    }

    // World-space face axes for this frame.
    _fwd.current.copy(localBasis.current.fwd).applyQuaternion(_headQuat.current).normalize();
    _up.current.copy(localBasis.current.up).applyQuaternion(_headQuat.current).normalize();
    // Re-orthogonalize up against fwd, then derive a right-handed basis.
    _up.current.addScaledVector(_fwd.current, -_up.current.dot(_fwd.current)).normalize();
    _right.current.crossVectors(_up.current, _fwd.current).normalize();

    // ── Orientation: patch +Z → fwd, +Y → up, +X → right ──
    _mat.current.makeBasis(_right.current, _up.current, _fwd.current);
    _q.current.setFromRotationMatrix(_mat.current);
    // User alignment: yaw about up, pitch about right.
    _qTmp.current.setFromAxisAngle(_up.current, faceYaw);
    _q.current.premultiply(_qTmp.current);
    _qTmp.current.setFromAxisAngle(_right.current, facePitch);
    _q.current.premultiply(_qTmp.current);

    // ── Position: head + up*offsetY + fwd*offsetZ (in head-height units) ──
    _target.current.copy(_headPos.current)
      .addScaledVector(_up.current, offsetY * headHeight)
      .addScaledVector(_fwd.current, offsetZ * headHeight);

    // Convert into parent-local space so any group transform is respected.
    if (mesh.parent) {
      mesh.parent.worldToLocal(_target.current);
      mesh.parent.getWorldQuaternion(_parentQuat.current);
      _q.current.premultiply(_parentQuat.current.invert());
    }
    mesh.position.copy(_target.current);
    mesh.quaternion.copy(_q.current);

    const s = faceScale * headHeight * 2;
    mesh.scale.set(s, s, s);
  });

  if (!enabled) return null;

  return (
    <mesh ref={meshRef} geometry={geometry} renderOrder={5} frustumCulled={false}>
      <meshLambertMaterial
        map={controller.texture}
        transparent
        depthWrite={false}
        side={THREE.FrontSide}
        polygonOffset
        polygonOffsetFactor={-4}
        polygonOffsetUnits={-4}
      />
    </mesh>
  );
}
