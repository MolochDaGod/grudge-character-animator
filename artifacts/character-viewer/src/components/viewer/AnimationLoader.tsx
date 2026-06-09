import { useEffect, useRef } from "react";
import * as THREE from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { useCharacterStore } from "../../hooks/useCharacterStore";
import { assetUrl } from "../../config/assets";
import type { AnimationClip as AppAnimClip } from "../../types/animations";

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
//
// Either way we conform ROTATION-ONLY (drop position/scale tracks) so the
// animation never overwrites the model's bone lengths and stretches the mesh.
// ─────────────────────────────────────────────────────────────────────────────

// Map a source FBX path under /anims/ to its baked JSON counterpart.
function bakedUrlFor(file: string): string | null {
  if (!file.includes("/anims/")) return null;
  return file.replace("/anims/", "/anims/baked/").replace(/\.fbx$/i, ".json");
}

// Rotation-only conformation — bone lengths come from the MODEL skeleton, motion
// (rotations) comes from the clip. Baked Bip001 clips are already rotation-only,
// so this is a no-op for them; native FBX clips get their warp-inducing
// translation/scale tracks dropped here.
function toRotationOnlyClip(clip: THREE.AnimationClip): THREE.AnimationClip {
  const tracks = clip.tracks.filter((t) => t.name.endsWith(".quaternion"));
  return new THREE.AnimationClip(clip.name, clip.duration, tracks);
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
      loadBaked(baked);
    } else {
      loadNativeFbx();
    }

    // ── Baked Bip001 clip (Mixamo, retargeted offline) ─────────────────────────
    async function loadBaked(url: string) {
      try {
        const res = await fetch(assetUrl(url));
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        if (cancelledRef.current) return;
        const clip = THREE.AnimationClip.parse(json);
        setClipMeta(anim.file, { duration: clip.duration });
        console.log(
          `[AnimLoader] "${anim.name}" — baked Bip001 clip, ` +
          `${clip.tracks.length} tracks, ${clip.duration.toFixed(2)}s`,
        );
        playClip(clip);
      } catch (err) {
        if (cancelledRef.current) return;
        console.error(`[AnimLoader] baked load failed (${url}):`, err);
        setLoadError(
          `Animation "${anim.name}" isn't baked yet. ` +
          `Run: pnpm --filter @workspace/character-viewer run bake-anims`,
        );
      }
    }

    // ── Native Bip001 FBX clip (race-specific) ────────────────────────────────
    function loadNativeFbx() {
      const loader = new FBXLoader();
      loader.load(
        anim.file,
        (fbx) => {
          if (cancelledRef.current) return;
          const sourceClip = fbx.animations[0];
          if (!sourceClip) {
            setLoadError(`No animation data in: ${anim.name}`);
            return;
          }
          setClipMeta(anim.file, { duration: sourceClip.duration });
          console.log(
            `[AnimLoader] "${anim.name}" — native FBX, ` +
            `${sourceClip.tracks.length} tracks, ${sourceClip.duration.toFixed(2)}s`,
          );
          playClip(sourceClip);
        },
        undefined,
        (err) => {
          if (!cancelledRef.current) {
            setLoadError(`Failed to load: ${anim.name}`);
            console.error("[AnimLoader] Load error:", err);
          }
        },
      );
    }

    function playClip(rawClip: THREE.AnimationClip) {
      if (cancelledRef.current) return;

      const clip = toRotationOnlyClip(rawClip);

      const maxKeys = clip.tracks.reduce((m, t) => Math.max(m, t.times.length), 0);
      setAnimFrameCount(maxKeys > 1 ? maxKeys : Math.round(rawClip.duration * 30));

      const { animOverdrive, crossfadeDuration, castTimeScale } = useCharacterStore.getState();
      const action = mixer!.clipAction(clip);

      if (anim.loop) {
        action.setLoop(THREE.LoopRepeat, Infinity);
        action.clampWhenFinished = false;
      } else {
        action.setLoop(THREE.LoopOnce, 1);
        action.clampWhenFinished = true;
      }
      // `castTimeScale` (1 by default) lets an extended hover-cast stretch a clip
      // so a spell reads as a longer, drawn-out incantation.
      action.timeScale = speed * (animOverdrive / 50) * (castTimeScale || 1);

      // Crossfade from the outgoing clip so animation switches ease in/out
      // instead of popping. Duration is user-configurable (0 = instant snap).
      const fade = Math.max(0, crossfadeDuration);
      if (currentActionRef.current && currentActionRef.current !== action) {
        if (fade > 0) {
          currentActionRef.current.fadeOut(fade);
          action.reset().fadeIn(fade).play();
        } else {
          currentActionRef.current.stop();
          action.reset().play();
        }
      } else {
        action.reset().play();
      }

      console.log(`[AnimLoader] ✓ Playing "${anim.name}" timeScale=${action.timeScale.toFixed(2)}`);
      currentActionRef.current = action;
      setLoadError(null);
    }

    return () => { cancelledRef.current = true; };
  // boneMap intentionally included: editing it should re-run loading.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mixer, skeleton, modelObj, anim, speed, currentActionRef, setLoadError, setAnimFrameCount, setClipMeta, boneMap]);

  return null;
}
