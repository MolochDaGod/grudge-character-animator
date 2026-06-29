import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { usePanelStore } from "@/state/panelStore";
import { inferWeaponTypeId } from "@/lib/equipmentSlots";
import { charAnchors, skillCast, tomeProp } from "../worldStore";

const GRIMOIRE_URL = `${import.meta.env.BASE_URL}assets/weapons/grimoire.glb`;

const CLIP_IDLE = "animation.Grimoire.idle";
const CLIP_OPEN = "animation.Grimoire.open";
const CLIP_CHANNEL = "animation.Grimoire.openidle";
const CLIP_FINISH = "animation.Grimoire.levelup";

const GRIP_POS: [number, number, number] = [0.04, 0.06, 0.02];
const GRIP_ROT: [number, number, number] = [75, -15, 10];

type GrimoirePhase = "idle" | "open" | "channel" | "finish";

interface GrimoireCache {
  root: THREE.Group;
  clips: THREE.AnimationClip[];
}

let cachePromise: Promise<GrimoireCache> | null = null;

function loadGrimoire(): Promise<GrimoireCache> {
  if (!cachePromise) {
    cachePromise = new Promise<GrimoireCache>((resolve, reject) => {
      new GLTFLoader().load(
        GRIMOIRE_URL,
        (gltf) => resolve({ root: gltf.scene, clips: gltf.animations }),
        undefined,
        reject,
      );
    }).catch((err) => {
      cachePromise = null;
      throw err;
    });
  }
  return cachePromise;
}

function toPhong(src: THREE.Material): THREE.MeshPhongMaterial {
  if (src instanceof THREE.MeshPhongMaterial) return src.clone();
  const m = new THREE.MeshPhongMaterial();
  if ("color" in src && src.color instanceof THREE.Color) m.color.copy(src.color);
  if ("map" in src && src.map) m.map = src.map as THREE.Texture;
  if ("transparent" in src) m.transparent = !!src.transparent;
  if ("opacity" in src) m.opacity = (src as THREE.MeshStandardMaterial).opacity ?? 1;
  return m;
}

function applyTints(root: THREE.Object3D, colors: readonly string[]): void {
  let idx = 0;
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh || node instanceof THREE.SkinnedMesh)) return;
    const mats = Array.isArray(node.material) ? node.material : [node.material];
    const next = mats.map((mat) => {
      const pm = toPhong(mat as THREE.Material);
      const hex = colors[idx % colors.length];
      if (hex) pm.color.set(hex);
      pm.needsUpdate = true;
      idx++;
      return pm;
    });
    node.material = Array.isArray(node.material) ? next : next[0];
  });
}

export function GrimoireProp() {
  const offhand = usePanelStore((s) => s.gear.equipped.offhand);
  const show = inferWeaponTypeId(offhand) === "TOME";

  const anchorRef = useRef<THREE.Group | null>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionsRef = useRef<Record<string, THREE.AnimationAction>>({});
  const phaseRef = useRef<GrimoirePhase>("idle");
  const skillTokRef = useRef(skillCast.token);
  const followTokRef = useRef(skillCast.followToken);
  const boneTokRef = useRef(charAnchors.token);
  const tintTokRef = useRef(tomeProp.token);
  const pendingFollowRef = useRef(false);
  const finishQueuedRef = useRef(false);
  const reqRef = useRef(0);

  const playClip = (
    name: string,
    opts: { loop?: boolean; timeScale?: number; fade?: number } = {},
  ): THREE.AnimationAction | null => {
    const mixer = mixerRef.current;
    const action = actionsRef.current[name];
    if (!mixer || !action) return null;
    const { loop = false, timeScale = 1, fade = 0.12 } = opts;
    Object.values(actionsRef.current).forEach((a) => {
      if (a !== action && a.isRunning()) a.fadeOut(fade);
    });
    action.reset();
    action.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 0);
    action.clampWhenFinished = !loop;
    action.setEffectiveTimeScale(timeScale);
    action.fadeIn(fade).play();
    return action;
  };

  const playFinish = (): void => {
    phaseRef.current = "finish";
    pendingFollowRef.current = false;
    finishQueuedRef.current = false;
    const fin = playClip(CLIP_FINISH);
    if (!fin) {
      goIdle();
      return;
    }
    const onFin = (ev: THREE.Event & { action?: THREE.AnimationAction }): void => {
      if (ev.action !== fin) return;
      mixerRef.current?.removeEventListener("finished", onFin);
      goIdle();
    };
    mixerRef.current?.addEventListener("finished", onFin);
  };

  const goIdle = (): void => {
    phaseRef.current = "idle";
    pendingFollowRef.current = false;
    finishQueuedRef.current = false;
    playClip(CLIP_IDLE, { loop: true, fade: 0.15 });
  };

  const beginCast = (): void => {
    const extend = Math.max(0.1, skillCast.extend);
    phaseRef.current = "open";
    pendingFollowRef.current = !!skillCast.followRel;
    const action = playClip(CLIP_OPEN, { timeScale: 1 / extend });
    if (!action) return;
    const onDone = (e: THREE.Event & { action?: THREE.AnimationAction }): void => {
      if (e.action !== action) return;
      mixerRef.current?.removeEventListener("finished", onDone);
      if (finishQueuedRef.current) {
        playFinish();
      } else if (pendingFollowRef.current) {
        phaseRef.current = "channel";
        playClip(CLIP_CHANNEL, { loop: true });
      } else {
        playFinish();
      }
    };
    mixerRef.current?.addEventListener("finished", onDone);
  };

  const onCastFollow = (): void => {
    if (phaseRef.current === "open") {
      finishQueuedRef.current = true;
      pendingFollowRef.current = false;
      return;
    }
    if (phaseRef.current !== "channel") return;
    playFinish();
  };

  // Load once, attach to the live left-hand bone when a tome is equipped.
  useEffect(() => {
    if (!show) return;
    const reqId = ++reqRef.current;
    let mounted = true;

    loadGrimoire()
      .then(({ root, clips }) => {
        if (!mounted || reqId !== reqRef.current) return;
        const bone = charAnchors.handL;
        if (!bone) return;

        const anchor = new THREE.Group();
        const clone = root.clone(true);
        applyTints(clone, tomeProp.colors);
        clone.position.set(GRIP_POS[0], GRIP_POS[1], GRIP_POS[2]);
        clone.rotation.set(
          THREE.MathUtils.degToRad(GRIP_ROT[0]),
          THREE.MathUtils.degToRad(GRIP_ROT[1]),
          THREE.MathUtils.degToRad(GRIP_ROT[2]),
        );
        anchor.add(clone);
        bone.add(anchor);
        const ws = new THREE.Vector3();
        bone.getWorldScale(ws);
        anchor.scale.set(1 / (ws.x || 1), 1 / (ws.y || 1), 1 / (ws.z || 1));

        const mixer = new THREE.AnimationMixer(clone);
        const actions: Record<string, THREE.AnimationAction> = {};
        for (const clip of clips) {
          actions[clip.name] = mixer.clipAction(clip);
        }

        anchorRef.current = anchor;
        mixerRef.current = mixer;
        actionsRef.current = actions;
        boneTokRef.current = charAnchors.token;
        goIdle();
      })
      .catch((err) => console.error("[world] grimoire load failed", err));

    return () => {
      mounted = false;
      reqRef.current++;
      const anchor = anchorRef.current;
      anchor?.parent?.remove(anchor);
      anchorRef.current = null;
      mixerRef.current = null;
      actionsRef.current = {};
      phaseRef.current = "idle";
    };
  }, [show]);

  // Re-attach when the hand bone swaps (character reload).
  useFrame((_, dt) => {
    if (!show) return;

    if (charAnchors.token !== boneTokRef.current) {
      boneTokRef.current = charAnchors.token;
      const bone = charAnchors.handL;
      const anchor = anchorRef.current;
      if (bone && anchor && anchor.parent !== bone) {
        anchor.parent?.remove(anchor);
        bone.add(anchor);
        const ws = new THREE.Vector3();
        bone.getWorldScale(ws);
        anchor.scale.set(1 / (ws.x || 1), 1 / (ws.y || 1), 1 / (ws.z || 1));
      }
    }

    if (tomeProp.token !== tintTokRef.current && anchorRef.current) {
      tintTokRef.current = tomeProp.token;
      const clone = anchorRef.current.children[0];
      if (clone) applyTints(clone, tomeProp.colors);
    }

    if (skillCast.token !== skillTokRef.current) {
      skillTokRef.current = skillCast.token;
      if (skillCast.rel && mixerRef.current) beginCast();
    }

    if (skillCast.followToken !== followTokRef.current) {
      followTokRef.current = skillCast.followToken;
      onCastFollow();
    }

    mixerRef.current?.update(dt);
  });

  return null;
}