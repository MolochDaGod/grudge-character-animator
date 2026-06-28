import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  createGltfLoader,
  disposeLoadedCharacter,
  loadHeavy,
  loadHeavyClip,
  loadRacalvin,
  toonifyCharacterMesh,
  captureMixamorigRest,
  normalizeHeavy,
  DANCE_DJ_CLIP,
  LOCO,
  HEAVY_CLIPS_BY_KEY,
  resolveAssetUrl,
} from "@workspace/character-kit";
import { DJ_BOOTH_ANCHOR } from "./DangerRoomEnvironment";
import { getDangerRoomMusic } from "./DangerRoomMusic";

const DJ_BOOTH_URL = "/assets/danger/dj-booth.glb";
const DANCE_PHRASE_BEATS = 8;
const FACING = Math.PI;

/** Booth width target — fits the 8 m alcove on the upper +Z wall. */
const BOOTH_TARGET_WIDTH = 6.8;
/** Booth sits against the alcove back wall (+Z from anchor). */
const BOOTH_BACK_Z = 1.2;
/** Racalvin stands at the decks, slightly toward the training floor. */
const DJ_STAND_Z = -0.5;

function fitBoothToAlcove(obj: THREE.Object3D): void {
  const box = new THREE.Box3().setFromObject(obj);
  const size = box.getSize(new THREE.Vector3());
  const scale = BOOTH_TARGET_WIDTH / (size.x || 1);
  obj.scale.setScalar(scale);
  obj.updateWorldMatrix(true, true);
  const box2 = new THREE.Box3().setFromObject(obj);
  const center = box2.getCenter(new THREE.Vector3());
  obj.position.set(-center.x, -box2.min.y, BOOTH_BACK_Z - center.z);
}

function addFallbackBooth(root: THREE.Group): void {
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
}

/**
 * Resident DJ — Racalvin the Pirate King in the upper-wall booth alcove.
 * Loads the TF2020 DJ booth GLB when staged; Racalvin dances to the music bed.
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

    async function loadBooth(): Promise<void> {
      try {
        const url = resolveAssetUrl(DJ_BOOTH_URL);
        const gltf = await createGltfLoader().loadAsync(url);
        if (cancelled) return;
        const booth = gltf.scene;
        booth.rotation.y = FACING;
        booth.traverse((c) => {
          if (c instanceof THREE.Mesh) {
            c.castShadow = true;
            c.receiveShadow = true;
          }
        });
        fitBoothToAlcove(booth);
        root!.add(booth);
      } catch {
        if (!cancelled) addFallbackBooth(root!);
      }
    }

    async function wireCharacter(group: THREE.Group, mixer: THREE.AnimationMixer) {
      bodyRef.current = group;
      mixerRef.current = mixer;
      group.rotation.y = FACING;
      group.position.set(0, 0, DJ_STAND_Z);
      root!.add(group);

      const gltfClips = group.userData.gltfClips as THREE.AnimationClip[] | undefined;
      const gltfIdle =
        gltfClips?.find((c) => /idle/i.test(c.name)) ??
        (group.userData.__gltfIdle as THREE.AnimationClip | undefined);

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
        /* dance optional for non-Mixamo rigs */
      }
    }

    (async () => {
      await loadBooth();
      if (cancelled) return;

      try {
        const rac = await loadRacalvin();
        if (cancelled) {
          disposeLoadedCharacter(rac.group);
          return;
        }
        await wireCharacter(rac.group, rac.mixer);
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