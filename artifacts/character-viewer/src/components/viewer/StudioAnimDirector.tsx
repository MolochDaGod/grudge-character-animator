import { useEffect, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import type * as THREE from "three";
import { CLASS_DEFAULT_WEAPON, PREFAB_BY_ID } from "@workspace/game-content";
import { useCharacterStore } from "../../hooks/useCharacterStore";
import { useGrudgeStore } from "../../hooks/useGrudgeStore";
import {
  bootstrapStudioDirector,
  disposeStudioDirector,
  gaitIntentFromAnim,
  getStudioDirector,
  swapStudioLocoBands,
} from "../../lib/studioAnimDirector";

interface StudioAnimDirectorProps {
  mixer: THREE.AnimationMixer;
  animPack: string;
  currentActionRef: MutableRefObject<THREE.AnimationAction | null>;
}

/**
 * Production runtime layer — mirrors /world AnimationDirector: damped gait blend
 * tree + overlay channel. Drives mixer.update; AnimationLoader routes clips here.
 */
export function StudioAnimDirector({
  mixer,
  animPack,
  currentActionRef,
}: StudioAnimDirectorProps) {
  const activePrefabId = useGrudgeStore((s) => s.activePrefabId);
  const classId = useGrudgeStore((s) => s.classId);
  const currentAnim = useCharacterStore((s) => s.currentAnim);
  const isRagdoll = useCharacterStore((s) => s.isRagdoll);

  const apiWeaponId =
    (activePrefabId ? PREFAB_BY_ID[activePrefabId]?.apiWeapon : null) ??
    (classId ? CLASS_DEFAULT_WEAPON[classId] : null);

  useEffect(() => {
    let cancelled = false;
    bootstrapStudioDirector(mixer, animPack, apiWeaponId)
      .then(() => {
        if (cancelled) return;
        // Drop any legacy single-action playback from before bootstrap finished.
        mixer.stopAllAction();
        getStudioDirector()?.primeLocomotion();
        const anim = useCharacterStore.getState().currentAnim;
        useCharacterStore.getState().setCurrentAnim({ ...anim });
      })
      .catch((err) => {
        if (!cancelled) console.error("[studio] AnimationDirector bootstrap failed", err);
      });
    return () => {
      cancelled = true;
      disposeStudioDirector();
    };
  }, [mixer, animPack, apiWeaponId]);

  useEffect(() => {
    swapStudioLocoBands(animPack, apiWeaponId).catch((err) =>
      console.error("[studio] loco band swap failed", err),
    );
  }, [animPack, apiWeaponId]);

  useFrame((_, delta) => {
    if (isRagdoll) return;
    const dir = getStudioDirector();
    if (!dir) return;

    const gait = gaitIntentFromAnim(currentAnim);
    dir.setGaitTarget(gait.moving, gait.sprinting);
    dir.setIdleVarietyPaused(dir.busy || dir.loopActive || gait.moving);
    dir.update(delta);
    currentActionRef.current = dir.overlayAction;
  });

  return null;
}