import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import {
  disposeLoadedCharacter,
  loadHeavy,
  loadHeavyClip,
  toonifyCharacterMesh,
  captureMixamorigRest,
  normalizeHeavy,
  DANCE_DJ_CLIP,
  LOCO,
  HEAVY_CLIPS_BY_KEY,
} from "@workspace/character-kit";
import { resolveAssetUrl } from "@workspace/character-kit";
import { DJ_BOOTH_ANCHOR } from "./DangerRoomEnvironment";
import { getDangerRoomMusic } from "./DangerRoomMusic";

const DANCE_PHRASE_BEATS = 8;
const FACING = Math.PI;

function fitToHeight(obj: THREE.Object3D, height: number): void {
  const box = new THREE.Box3().setFromObject(obj);
  const size = box.getSize(new THREE.Vector3());
  if (size.y > 1e-4) obj.scale.setScalar(height / size.y);
  const box2 = new THREE.Box3().setFromObject(obj);
  const center = box2.getCenter(new THREE.Vector3());
  obj.position.x -= center.x;
  obj.position.z -= center.z;
  obj.position.y -= box2.min.y;
}

/**
 * Resident DJ — Racalvin the Pirate King in the booth alcove. Loads
 * `/assets/danger/racalvin.glb` when staged; otherwise falls back to the Heavy
 * rig with hip-hop dance retargeting so the booth is never empty.
 */
export function DjBoothRig() {
  const rootRef = useRef<THREE.Group>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const idleRef = useRef<THREE.AnimationAction | null>(null);
  const danceRef = useRef<THREE.AnimationAction | null>(null);
  const currentRef = useRef<THREE.AnimationAction | null>(null);
  const dancingRef = useRef(false);
  const lastPhraseRef = useRef(-1);
  const bodyRef = useRef<THREE.Object3D | null>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    let cancelled = false;

    const boothGeo = new THREE.BoxGeometry(2.4, 1.1, 0.9);
    const boothMat = new THREE.MeshStandardMaterial({
      color: 0x1a1428,
      emissive: 0x4a2060,
      emissiveIntensity: 0.4,
      metalness: 0.6,
      roughness: 0.4,
    });
    const booth = new THREE.Mesh(boothGeo, boothMat);
    booth.position.set(0, 0.55, -1);
    booth.castShadow = true;
    root.add(booth);

    async function wireCharacter(group: THREE.Group, mixer: THREE.AnimationMixer) {
      bodyRef.current = group;
      mixerRef.current = mixer;
      group.rotation.y = FACING;
      root!.add(group);

      const gltfIdle = group.userData.__gltfIdle as THREE.AnimationClip | undefined;
      if (gltfIdle) {
        idleRef.current = mixer.clipAction(gltfIdle);
        idleRef.current.play();
        currentRef.current = idleRef.current;
      } else {
        const idleClip = await loadHeavyClip(HEAVY_CLIPS_BY_KEY[LOCO.idle]);
        if (cancelled) return;
        idleRef.current = mixer.clipAction(idleClip);
        idleRef.current.play();
        currentRef.current = idleRef.current;
      }

      try {
        const danceClip = await loadHeavyClip(DANCE_DJ_CLIP);
        if (!cancelled) {
          danceRef.current = mixer.clipAction(danceClip);
          danceRef.current.setLoop(THREE.LoopRepeat, Infinity);
        }
      } catch {
        /* dance optional */
      }
    }

    (async () => {
      const racUrl = resolveAssetUrl("/assets/danger/racalvin.glb");
      try {
        const gltf = await new GLTFLoader().loadAsync(racUrl);
        if (cancelled) return;
        const scene = gltf.scene;
        fitToHeight(scene, 1.8);
        scene.traverse((c) => {
          if (c instanceof THREE.Mesh) {
            c.castShadow = true;
            toonifyCharacterMesh(c);
          }
        });
        const idle =
          gltf.animations.find((c) => /idle/i.test(c.name)) ?? gltf.animations[0];
        if (idle) scene.userData.__gltfIdle = idle;
        const mixer = new THREE.AnimationMixer(scene);
        await wireCharacter(scene as THREE.Group, mixer);
        return;
      } catch {
        /* racalvin not staged — fallback */
      }

      const loaded = await loadHeavy();
      if (cancelled) {
        disposeLoadedCharacter(loaded.group);
        return;
      }
      captureMixamorigRest(loaded.group);
      normalizeHeavy(loaded.group);
      loaded.group.scale.setScalar(1);
      await wireCharacter(loaded.group, loaded.mixer);
    })().catch(() => {
      /* booth stays with prop only */
    });

    return () => {
      cancelled = true;
      if (bodyRef.current) disposeLoadedCharacter(bodyRef.current);
      bodyRef.current = null;
      mixerRef.current = null;
      idleRef.current = null;
      danceRef.current = null;
      currentRef.current = null;
      root.clear();
    };
  }, []);

  useFrame((_, dt) => {
    const mixer = mixerRef.current;
    const dance = danceRef.current;
    const idle = idleRef.current;
    if (!mixer) return;
    mixer.update(dt);

    const music = getDangerRoomMusic().update(dt);
    if (!dance) return;

    dance.timeScale = 0.9 + music.intensity * 0.6;
    const phrase = Math.floor(music.beat / DANCE_PHRASE_BEATS);
    if (phrase === lastPhraseRef.current) return;
    lastPhraseRef.current = phrase;

    const danceChance = 0.3 + music.intensity * 0.65;
    const wantDance = Math.random() < danceChance;
    const fadeTo = (to: THREE.AnimationAction) => {
      if (currentRef.current === to) return;
      to.reset().setEffectiveWeight(1).play();
      if (currentRef.current) currentRef.current.crossFadeTo(to, 0.4, false);
      currentRef.current = to;
    };

    if (wantDance && !dancingRef.current) {
      fadeTo(dance);
      dancingRef.current = true;
    } else if (!wantDance && dancingRef.current && idle) {
      fadeTo(idle);
      dancingRef.current = false;
    }
  });

  return (
    <group ref={rootRef} position={[DJ_BOOTH_ANCHOR.x, DJ_BOOTH_ANCHOR.y, DJ_BOOTH_ANCHOR.z]} />
  );
}