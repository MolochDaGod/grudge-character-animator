import { useEffect, useRef } from "react";
import * as THREE from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { useCharacterStore } from "../../hooks/useCharacterStore";
import { assetUrl } from "../../config/assets";
import type { AnimationClip as AppAnimClip } from "../../types/animations";
import { LOCOMOTION_ANIMS } from "../../types/animations";
import {
  getStudioDirector,
  isPackIdleSelection,
  STUDIO_ANIM_FADE,
} from "../../lib/studioAnimDirector";
import {
  bakedRelFromAnimFile,
  loadBakedClip,
  LIVE_SHARED,
  toRotationOnlyClip,
} from "@workspace/character-kit";

// ─────────────────────────────────────────────────────────────────────────────
// Animation loading
//
// Two clip sources:
//   1. `/anims/...`  — Mixamo clips, retargeted OFFLINE to Bip001 by
//      tools/bake-anims.mjs. We load the pre-baked JSON (clean rotation-only
//      Bip001 tracks) instead of the raw Mixamo FBX. The bake uses a
//      bind-relative transfer that the old runtime "delta" retarget got wrong
//      (it assumed a shared world frame; Bip001's bind is in a 120° basis).
//   2. `/assets/...` — native Bip001 race clips, played directly from FBX.
//      Elf has no race FBX folder; dwarf only has worker/run/idle. Missing
//      native files fall back to the shared sword_shield / longbow packs.
//
// When AnimationDirector is active (production runtime), clips route through its
// overlay channel; pack-idle clears the overlay and lets the gait blend tree run.
// ─────────────────────────────────────────────────────────────────────────────

function bakedUrlFor(file: string): string | null {
  if (file.includes("/anims/baked/") && file.endsWith(".json")) return file;
  if (!file.includes("/anims/")) return null;
  return file.replace("/anims/", "/anims/baked/").replace(/\.fbx$/i, ".json");
}

function onOverlayEnd(): void {
  const s = useCharacterStore.getState();
  if (s.endBehavior === "idle" && s.currentAnim.file !== LOCOMOTION_ANIMS[0].file) {
    s.setCurrentAnim(LOCOMOTION_ANIMS[0]);
  }
}

interface AnimationLoaderProps {
  mixer: THREE.AnimationMixer | null;
  skeleton: THREE.Skeleton | null;
  modelObj: THREE.Group | null;
  anim: AppAnimClip;
  speed: number;
  currentActionRef: React.MutableRefObject<THREE.AnimationAction | null>;
}

export function AnimationLoader({
  mixer,
  skeleton,
  modelObj,
  anim,
  speed,
  currentActionRef,
}: AnimationLoaderProps) {
  const { setLoadError, setAnimFrameCount, setClipMeta, boneMap } = useCharacterStore();
  const cancelledRef = useRef(false);

  useEffect(() => {
    if (!mixer || !skeleton || !modelObj) return;
    cancelledRef.current = false;

    const baked = bakedUrlFor(anim.file);
    if (baked) {
      void loadBaked(bakedRelFromAnimFile(anim.file) || baked);
    } else {
      loadNativeFbx();
    }

    async function loadBaked(rel: string) {
      try {
        const clip = await loadBakedClip(rel);
        if (cancelledRef.current) return;
        setClipMeta(anim.file, { duration: clip.duration });
        playClip(clip);
      } catch (err) {
        if (cancelledRef.current) return;
        console.error(`[AnimLoader] baked load failed (${rel}):`, err);
        try {
          const clip = await loadBakedClip(LIVE_SHARED.idle);
          if (cancelledRef.current) return;
          setClipMeta(anim.file, { duration: clip.duration });
          playClip(clip);
        } catch {
          setLoadError(
            `Animation "${anim.name}" isn't baked yet. ` +
            `Run: pnpm --filter @workspace/character-viewer run bake-anims`,
          );
        }
      }
    }

    function loadNativeFbx() {
      const loader = new FBXLoader();
      const url = assetUrl(anim.file);
      loader.load(
        url,
        (fbx) => {
          if (cancelledRef.current) return;
          const sourceClip = fbx.animations[0];
          if (!sourceClip) {
            void loadBaked(bakedRelFromAnimFile(anim.file) || LIVE_SHARED.idle);
            return;
          }
          setClipMeta(anim.file, { duration: sourceClip.duration });
          playClip(sourceClip);
        },
        undefined,
        () => {
          if (cancelledRef.current) return;
          // Elf animations were never uploaded; dwarf combat FBX is worker-only.
          void loadBaked(bakedRelFromAnimFile(anim.file) || LIVE_SHARED.idle);
        },
      );
    }

    function playClip(rawClip: THREE.AnimationClip) {
      if (cancelledRef.current) return;

      const clip = toRotationOnlyClip(rawClip);
      const maxKeys = clip.tracks.reduce((m, t) => Math.max(m, t.times.length), 0);
      setAnimFrameCount(maxKeys > 1 ? maxKeys : Math.round(rawClip.duration * 30));

      const { animOverdrive, crossfadeDuration, castTimeScale } = useCharacterStore.getState();
      const fade = Math.max(STUDIO_ANIM_FADE, crossfadeDuration);
      const timeScale = speed * (animOverdrive / 50) * (castTimeScale || 1);

      const director = getStudioDirector();
      if (director) {
        if (isPackIdleSelection(anim)) {
          director.clearOverlay(fade);
          currentActionRef.current = null;
          setLoadError(null);
          return;
        }

        if (anim.loop) {
          director.playLoop(clip, fade);
        } else {
          director.requestOneShot(clip, { fade, timeScale, onEnd: onOverlayEnd });
        }
        currentActionRef.current = director.overlayAction;
        setLoadError(null);
        return;
      }

      // Legacy single-action path (director not bootstrapped yet)
      const action = mixer!.clipAction(clip);
      if (anim.loop) {
        action.setLoop(THREE.LoopRepeat, Infinity);
        action.clampWhenFinished = false;
      } else {
        action.setLoop(THREE.LoopOnce, 1);
        action.clampWhenFinished = true;
      }
      action.timeScale = timeScale;

      const legacyFade = Math.max(0, crossfadeDuration);
      if (currentActionRef.current && currentActionRef.current !== action) {
        if (legacyFade > 0) {
          currentActionRef.current.fadeOut(legacyFade);
          action.reset().fadeIn(legacyFade).play();
        } else {
          currentActionRef.current.stop();
          action.reset().play();
        }
      } else {
        action.reset().play();
      }

      currentActionRef.current = action;
      setLoadError(null);
    }

    return () => { cancelledRef.current = true; };
  // boneMap intentionally included: editing it should re-run loading.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mixer, skeleton, modelObj, anim, speed, currentActionRef, setLoadError, setAnimFrameCount, setClipMeta, boneMap]);

  return null;
}
