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
  getStudioBlendLayer,
  getStudioDirector,
  parseForceState,
  swapStudioLocoBands,
} from "../../lib/studioAnimDirector";

interface StudioAnimDirectorProps {
  mixer: THREE.AnimationMixer;
  animPack: string;
  currentActionRef: MutableRefObject<THREE.AnimationAction | null>;
}

/**
 * Production runtime layer — AnimationDirector + shared BlendLayer.
 * Blend dials / forced states from the Anim inspector drive the graph;
 * otherwise panel locomotion selection sets gait intent (legacy lab path).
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
  const blendStudio = useCharacterStore((s) => s.blendStudio);

  const apiWeaponId =
    (activePrefabId ? PREFAB_BY_ID[activePrefabId]?.apiWeapon : null) ??
    (classId ? CLASS_DEFAULT_WEAPON[classId] : null);

  useEffect(() => {
    let cancelled = false;
    bootstrapStudioDirector(mixer, animPack, apiWeaponId)
      .then(() => {
        if (cancelled) return;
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
    const layer = getStudioBlendLayer();
    if (!dir) return;

    const force = parseForceState(blendStudio.forceState);
    const useBlendPreview =
      !!layer &&
      (force != null ||
        blendStudio.gaitPreview > 0.02 ||
        blendStudio.crossfadeOverride != null);

    if (useBlendPreview && layer) {
      layer.setControls({
        crossfadeOverride: blendStudio.crossfadeOverride,
        gaitPreview: blendStudio.gaitPreview,
        directionPreview: blendStudio.directionPreview,
        upperBodyBlend: blendStudio.upperBodyBlend,
        additiveWeights: {
          breathe: blendStudio.breatheWeight,
          flinch: blendStudio.flinchWeight,
          aim: blendStudio.aimWeight,
        },
        forceState: force,
      });
      const gait = gaitIntentFromAnim(currentAnim);
      layer.setConditions({
        moving: gait.moving || blendStudio.gaitPreview > 0.08,
        sprinting: gait.sprinting || blendStudio.gaitPreview > 0.85,
        grounded: true,
        speed: Math.max(gait.moving ? (gait.sprinting ? 1 : 0.7) : 0, blendStudio.gaitPreview),
        direction: blendStudio.directionPreview,
      });
      layer.update(delta);
      const roleGuess =
        force === "loco" || force === "sprint" || force === "idle" || !force
          ? blendStudio.gaitPreview > 0.85
            ? "sprint"
            : blendStudio.gaitPreview > 0.08
              ? "walk"
              : "idle"
          : force;
      useCharacterStore.getState().setBlendStudio({
        liveState: layer.graphState,
        liveRole: String(roleGuess),
      });
      currentActionRef.current = dir.overlayAction;
      return;
    }

    const gait = gaitIntentFromAnim(currentAnim);
    dir.setGaitTarget(gait.moving, gait.sprinting);
    dir.setIdleVarietyPaused(dir.busy || dir.loopActive || gait.moving);
    dir.update(delta);
    currentActionRef.current = dir.overlayAction;
  });

  return null;
}
