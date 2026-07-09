import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { assetUrl } from "../../config/assets";
import {
  retargetClipToBip001,
  normalizeClipBoneNames,
  countMappedPairs,
} from "../../utils/bipRetarget";

function isMixamoClip(clip: THREE.AnimationClip): boolean {
  return clip.tracks.some((t) => /mixamorig/i.test(t.name));
}

const EMBEDDED_CLIP_FILTER = (name: string): boolean => {
  if (name === "attack") return true;
  if (name.includes("Reference|clip|Base_Layer")) return true;
  if (name.includes("|clip|Base_Layer")) return false;
  if (name.includes("Footsteps")) return true;
  return false;
};

const LAYERS_URL = assetUrl("/assets/reference/grudgelayers.glb");

const WARRIOR_MESHES = new Set([
  "BRB_head_B",
  "BRB_body_C",
  "BRB_arms_B",
  "BRB_legs_B",
  "BRB_shoulderpads_B",
  "BRB_weapon_axe_C",
]);

export type LabClipOption = { id: string; label: string; embedded: boolean };

export interface RetargetLabSceneProps {
  clipId: string;
  externalClip: THREE.AnimationClip | null;
  showSource: boolean;
  showTargetMeshes: boolean;
  onReady: (info: {
    clips: LabClipOption[];
    pairs: number;
    lastBake: { pairs: number; frames: number; moving: boolean } | null;
  }) => void;
}

interface LabCache {
  targetArm: THREE.Object3D;
  sourceArm: THREE.Object3D;
  pelvis: THREE.Object3D;
  clips: THREE.AnimationClip[];
  meshNodes: THREE.Object3D[];
}

let labPromise: Promise<LabCache> | null = null;

function loadLab(): Promise<LabCache> {
  if (!labPromise) {
    labPromise = new Promise<LabCache>((resolve, reject) => {
      new GLTFLoader().load(
        LAYERS_URL,
        (gltf) => {
          const root = gltf.scene;
          const targetArm = root.getObjectByName("TARGET_ARM");
          const sourceArm = root.getObjectByName("SOURCE_ARM");
          const pelvis = root.getObjectByName("Bip001 Pelvis");
          if (!targetArm || !sourceArm || !pelvis) {
            reject(new Error("grudgelayers.glb missing TARGET_ARM / SOURCE_ARM / Bip001 Pelvis"));
            return;
          }
          const meshNodes: THREE.Object3D[] = [];
          targetArm.traverse((n) => {
            if ((n as THREE.Mesh).isMesh && n.name.startsWith("BRB_")) meshNodes.push(n);
          });
          for (const m of meshNodes) m.visible = WARRIOR_MESHES.has(m.name);
          sourceArm.position.x = 1.35;
          resolve({
            targetArm,
            sourceArm,
            pelvis,
            clips: gltf.animations,
            meshNodes,
          });
        },
        undefined,
        reject,
      );
    }).catch((e) => {
      labPromise = null;
      throw e;
    });
  }
  return labPromise;
}

export function RetargetLabScene({
  clipId,
  externalClip,
  showSource,
  showTargetMeshes,
  onReady,
}: RetargetLabSceneProps) {
  const grpRef = useRef<THREE.Group>(null);
  const targetMixerRef = useRef<THREE.AnimationMixer | null>(null);
  const sourceMixerRef = useRef<THREE.AnimationMixer | null>(null);
  const cacheRef = useRef<LabCache | null>(null);
  const readyRef = useRef(false);
  const lastClipKeyRef = useRef("");

  useEffect(() => {
    let cancelled = false;
    loadLab()
      .then((cache) => {
        if (cancelled || !grpRef.current) return;
        cacheRef.current = cache;
        grpRef.current.add(cache.targetArm);
        grpRef.current.add(cache.sourceArm);
        targetMixerRef.current = new THREE.AnimationMixer(cache.pelvis);
        sourceMixerRef.current = new THREE.AnimationMixer(cache.sourceArm);
        const pairs = countMappedPairs(cache.pelvis, cache.sourceArm);
        const clips: LabClipOption[] = cache.clips
          .filter((c) => EMBEDDED_CLIP_FILTER(c.name))
          .map((c) => ({
            id: c.name,
            label: c.name.replace(/\|/g, " · "),
            embedded: true,
          }));
        if (!readyRef.current) {
          readyRef.current = true;
          onReady({ clips, pairs, lastBake: null });
        }
      })
      .catch((err) => console.error("[retarget-lab] load failed", err));
    return () => {
      cancelled = true;
      targetMixerRef.current?.stopAllAction();
      sourceMixerRef.current?.stopAllAction();
    };
  }, [onReady]);

  useEffect(() => {
    const cache = cacheRef.current;
    if (!cache) return;
    for (const m of cache.meshNodes) {
      m.visible = showTargetMeshes ? WARRIOR_MESHES.has(m.name) : false;
    }
    cache.sourceArm.visible = showSource;
  }, [showTargetMeshes, showSource]);

  useEffect(() => {
    const cache = cacheRef.current;
    const tMixer = targetMixerRef.current;
    const sMixer = sourceMixerRef.current;
    if (!cache || !tMixer || !sMixer) return;

    const clipKey = externalClip ? `ext:${externalClip.uuid}` : `emb:${clipId}`;
    if (clipKey === lastClipKeyRef.current) return;
    lastClipKeyRef.current = clipKey;

    tMixer.stopAllAction();
    sMixer.stopAllAction();

    let srcClip: THREE.AnimationClip | null = externalClip;
    if (!srcClip) {
      srcClip = cache.clips.find((c) => c.name === clipId) ?? null;
    }
    if (!srcClip) return;

    const src = srcClip.clone();
    let playClip: THREE.AnimationClip;
    let bakeMeta: { pairs: number; frames: number; moving: boolean } | null = null;

    if (isMixamoClip(src)) {
      normalizeClipBoneNames(src, cache.sourceArm);
      const baked = retargetClipToBip001(cache.pelvis, cache.sourceArm, src);
      playClip = baked.clip;
      bakeMeta = { pairs: baked.pairs, frames: baked.frames, moving: baked.moving };
      if (showSource && src.duration > 0) {
        sMixer.clipAction(src).reset().fadeIn(0.15).play();
      }
    } else {
      playClip = src;
      if (showSource) sMixer.stopAllAction();
    }

    tMixer.clipAction(playClip).reset().fadeIn(0.15).play();

    onReady({
      clips: cache.clips
        .filter((c) => EMBEDDED_CLIP_FILTER(c.name))
        .map((c) => ({
          id: c.name,
          label: c.name.replace(/\|/g, " · "),
          embedded: true,
        })),
      pairs: countMappedPairs(cache.pelvis, cache.sourceArm),
      lastBake: bakeMeta,
    });
  }, [clipId, externalClip, showSource, onReady]);

  useFrame((_, dt) => {
    targetMixerRef.current?.update(dt);
    sourceMixerRef.current?.update(dt);
  });

  return (
    <>
      <ambientLight intensity={0.55} />
      <directionalLight position={[4, 8, 3]} intensity={1.1} castShadow />
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.02, 0]} receiveShadow>
        <planeGeometry args={[12, 12]} />
        <meshStandardMaterial color="#1a1520" roughness={1} />
      </mesh>
      <group ref={grpRef} position={[0, 0, 0]} />
      <OrbitControls makeDefault target={[0.6, 0.9, 0]} />
    </>
  );
}