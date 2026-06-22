import { Canvas } from "@react-three/fiber";
import { useEffect, useRef, useSyncExternalStore } from "react";
import * as THREE from "three";
import { HeavyRig } from "./HeavyRig";
import { CameraRig } from "./CameraRig";
import { Ground, PlayerMarker } from "./Ground";
import { Grenades } from "./Grenades";
import { Course } from "./course/Course";
import { Shooting } from "./Shooting";
import { Targets } from "./Targets";
import { attachInput } from "../controller/inputState";
import {
  getCharacterState,
  subscribeCharacterState,
} from "./characterState";

interface LabSceneProps {
  previewKey?: string | null;
  onPreviewDone?: () => void;
  onReady?: (meshNames: string[]) => void;
  onError?: (message: string) => void;
}

export function LabScene({ previewKey, onPreviewDone, onReady, onError }: LabSceneProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const { characterId } = useSyncExternalStore(
    subscribeCharacterState,
    getCharacterState,
    getCharacterState,
  );

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    return attachInput(el);
  }, []);

  return (
    <div
      ref={wrapRef}
      tabIndex={0}
      style={{ position: "absolute", inset: 0, outline: "none", cursor: "grab" }}
    >
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ fov: 55, near: 0.1, far: 500, position: [0, 2, 5] }}
        onCreated={({ gl, scene }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.05;
          scene.background = new THREE.Color("#0c0f14");
          scene.fog = new THREE.Fog("#0c0f14", 24, 90);
        }}
      >
        <hemisphereLight args={[0xb8c4d6, 0x1a1d24, 0.7]} />
        <directionalLight
          position={[8, 14, 6]}
          intensity={1.6}
          castShadow
          shadow-mapSize-width={2048}
          shadow-mapSize-height={2048}
          shadow-camera-near={1}
          shadow-camera-far={60}
          shadow-camera-left={-20}
          shadow-camera-right={20}
          shadow-camera-top={20}
          shadow-camera-bottom={-20}
        />
        <directionalLight position={[-6, 5, -8]} intensity={0.35} color="#7b8cff" />

        <Ground />
        <PlayerMarker />
        <Grenades />
        <Course onError={onError} />
        <Targets />
        <Shooting />
        <HeavyRig
          key={characterId}
          characterId={characterId}
          previewKey={previewKey}
          onPreviewDone={onPreviewDone}
          onReady={onReady}
          onError={onError}
        />
        <CameraRig />
      </Canvas>
    </div>
  );
}
