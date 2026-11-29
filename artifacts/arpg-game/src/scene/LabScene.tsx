import { Canvas } from "@react-three/fiber";
import { EffectComposer, Bloom } from "@react-three/postprocessing";
import { useEffect, useRef, useSyncExternalStore } from "react";
import * as THREE from "three";
import { HeavyRig } from "./HeavyRig";
import { CameraRig } from "./CameraRig";
import { SoftLockRig } from "./SoftLockRig";
import { Ground, PlayerMarker } from "./Ground";
import { Grenades } from "./Grenades.tsx";
import { Course } from "./course/Course";
import { Shooting } from "./Shooting.tsx";
import { ToonSpells } from "./ToonSpells";
import { Targets } from "./Targets.tsx";
import { attachInput } from "../controller/inputState";
import {
  getCharacterState,
  subscribeCharacterState,
} from "./characterState";
import {
  getDangerRoomState,
  subscribeDangerRoom,
} from "./danger/dangerRoomStore";
import { DangerRoomRoot } from "./danger/DangerRoomRoot";

interface LabSceneProps {
  previewKey?: string | null;
  onPreviewDone?: () => void;
  onReady?: (meshNames: string[]) => void;
  onError?: (message: string) => void;
}

export function LabScene({ previewKey, onPreviewDone, onReady, onError }: LabSceneProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const { characterId, presetId } = useSyncExternalStore(
    subscribeCharacterState,
    getCharacterState,
    getCharacterState,
  );
  const { mode: labMode } = useSyncExternalStore(
    subscribeDangerRoom,
    getDangerRoomState,
    getDangerRoomState,
  );
  const inDanger = labMode === "danger";

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    return attachInput(el);
  }, []);

  return (
    <div
      ref={wrapRef}
      tabIndex={0}
      style={{ position: "absolute", inset: 0, outline: "none", cursor: "none" }}
    >
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ fov: 55, near: 0.1, far: 500, position: [0, 2, 5] }}
        onCreated={({ gl, scene }) => {
          gl.domElement.style.cursor = "none";
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.12;
          scene.background = new THREE.Color("#0c0f14");
          scene.fog = new THREE.Fog("#0c0f14", 24, 90);
        }}
      >
        {/* NOTE: drei <SoftShadows> was removed — its PCSS patch monkey-patches the
            global shadow shader chunk in a way incompatible with three r184
            (`unpackRGBAToDepth: no matching overloaded function`), which fails EVERY
            material's compile so nothing renders. Default PCF shadows (Canvas
            `shadows`) are used instead. */}

        {/* Sky/ground bounce fill so shadowed sides aren't crushed to black. */}
        <hemisphereLight args={[0xbcc8da, 0x20242c, 0.85]} />
        {/* Warm key light — the main shaper, casts the soft shadow. */}
        <directionalLight
          position={[8, 14, 6]}
          intensity={1.75}
          color="#fff1dc"
          castShadow
          shadow-bias={-0.0004}
          shadow-normalBias={0.02}
          shadow-mapSize-width={2048}
          shadow-mapSize-height={2048}
          shadow-camera-near={1}
          shadow-camera-far={60}
          shadow-camera-left={-20}
          shadow-camera-right={20}
          shadow-camera-top={20}
          shadow-camera-bottom={-20}
        />
        {/* Cool back rim to separate the silhouette from the dark backdrop. */}
        <directionalLight position={[-6, 5, -8]} intensity={0.5} color="#7b8cff" />
        {/* Low front fill to lift facial/chest detail without flattening. */}
        <directionalLight position={[0, 3, 9]} intensity={0.28} color="#cfe0ff" />

        {!inDanger && <Ground />}
        <PlayerMarker />
        <Grenades />
        {!inDanger && <Course onError={onError} />}
        {!inDanger && <Targets />}
        <Shooting />
        <ToonSpells />
        {inDanger && <DangerRoomRoot />}
        <HeavyRig
          key={`${characterId}:${presetId}`}
          characterId={characterId}
          presetId={presetId}
          previewKey={previewKey}
          onPreviewDone={onPreviewDone}
          onReady={onReady}
          onError={onError}
        />
        <CameraRig />
        <SoftLockRig />

        {/* Bloom so the gunfire VFX (muzzle flash, tracers, sparks — drawn with
            HDR colors + toneMapped=false) actually glow. The high luminance
            threshold keeps the lit scene/character untouched; only the bright
            additive effects bloom. */}
        <EffectComposer enableNormalPass={false}>
          <Bloom
            intensity={0.9}
            luminanceThreshold={0.9}
            luminanceSmoothing={0.25}
            mipmapBlur
          />
        </EffectComposer>
      </Canvas>
    </div>
  );
}
