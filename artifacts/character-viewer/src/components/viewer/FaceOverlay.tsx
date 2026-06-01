import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useCharacterStore } from "../../hooks/useCharacterStore";
import { FaceTextureController } from "../../utils/faceOverlay";

interface FaceOverlayProps {
  modelObj: THREE.Object3D;
}

/**
 * Camera-facing cartoon face billboard pinned to the head bone. Renders the
 * procedural expression texture from {@link FaceTextureController}. Purely
 * additive — it never touches the character mesh, skeleton or skinning.
 */
export function FaceOverlay({ modelObj }: FaceOverlayProps) {
  const enabled = useCharacterStore((s) => s.faceOverlayEnabled);
  const expression = useCharacterStore((s) => s.faceExpression);
  const offsetY = useCharacterStore((s) => s.faceOffsetY);
  const offsetZ = useCharacterStore((s) => s.faceOffsetZ);
  const faceScale = useCharacterStore((s) => s.faceScale);

  const meshRef = useRef<THREE.Mesh>(null);
  const controller = useMemo(() => new FaceTextureController(), []);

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

  useEffect(() => () => controller.dispose(), [controller]);

  // Animation timers (talk mouth-flap + idle blink).
  const talkT = useRef(0);
  const blinkT = useRef(0);
  const nextBlink = useRef(2 + Math.random() * 3);
  const blinkAmt = useRef(0);
  const mouthOpen = useRef(0);
  const _headPos = useRef(new THREE.Vector3());
  const _camPos = useRef(new THREE.Vector3());
  const _dir = useRef(new THREE.Vector3());
  const _up = useRef(new THREE.Vector3(0, 1, 0));

  useFrame((state, delta) => {
    const mesh = meshRef.current;
    if (!mesh || !enabled) return;

    // ── Talk: oscillate the mouth with a little jitter ──
    if (expression === "talk") {
      talkT.current += delta;
      const base = Math.sin(talkT.current * 13) * 0.5 + 0.5;
      const jitter = Math.sin(talkT.current * 27 + 1.3) * 0.18;
      mouthOpen.current = THREE.MathUtils.clamp(base + jitter, 0, 1);
    } else {
      mouthOpen.current = 0;
    }

    // ── Idle blink (skip while hurt — eyes already squinted) ──
    blinkT.current += delta;
    if (blinkAmt.current > 0) {
      // animate a quick close→open over ~0.16s
      blinkAmt.current -= delta / 0.16;
      if (blinkAmt.current < 0) blinkAmt.current = 0;
    } else if (blinkT.current >= nextBlink.current && expression !== "hurt") {
      blinkAmt.current = 1;
      blinkT.current = 0;
      nextBlink.current = 2 + Math.random() * 3.5;
    }
    // triangle profile: 1 → fully closed mid-blink
    const blink = blinkAmt.current > 0 ? Math.sin(blinkAmt.current * Math.PI) : 0;

    controller.update(expression, mouthOpen.current, blink);

    // ── Placement: anchor at head, nudge up + toward camera, billboard ──
    if (headBone) headBone.getWorldPosition(_headPos.current);
    else _headPos.current.setFromMatrixPosition(modelObj.matrixWorld);

    _camPos.current.copy(state.camera.position);
    _dir.current.subVectors(_camPos.current, _headPos.current).normalize();

    const target = _headPos.current.clone()
      .addScaledVector(_up.current, offsetY * headHeight)
      .addScaledVector(_dir.current, offsetZ * headHeight);

    // Position in parent-local space so any group transform is respected.
    if (mesh.parent) mesh.parent.worldToLocal(target);
    mesh.position.copy(target);

    // Face the camera.
    mesh.quaternion.copy(state.camera.quaternion);

    const s = faceScale * headHeight * 2;
    mesh.scale.set(s, s, s);
  });

  if (!enabled) return null;

  return (
    <mesh ref={meshRef} renderOrder={999} frustumCulled={false}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial
        map={controller.texture}
        transparent
        depthTest={false}
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  );
}
