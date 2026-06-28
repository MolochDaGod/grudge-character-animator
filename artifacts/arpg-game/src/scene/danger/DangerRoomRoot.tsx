import { useEffect, useSyncExternalStore } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { DangerRoomEnvironment } from "./DangerRoomEnvironment";
import { DjBoothRig } from "./DjBoothRig";
import { getDangerRoomMusic } from "./DangerRoomMusic";
import {
  getDangerRoomState,
  subscribeDangerRoom,
} from "./dangerRoomStore";
import { ROOM_PRESETS } from "./roomPresets";

/** Danger Room layer: environment, DJ, scene atmosphere. */
export function DangerRoomRoot() {
  const { presetId, musicEnabled, musicVolume } = useSyncExternalStore(
    subscribeDangerRoom,
    getDangerRoomState,
    getDangerRoomState,
  );
  const preset = ROOM_PRESETS[presetId];
  const { scene } = useThree();

  useEffect(() => {
    scene.background = new THREE.Color(preset.background);
    scene.fog = new THREE.Fog(preset.fogColor, preset.fogNear, preset.fogFar);
  }, [scene, preset]);

  useEffect(() => {
    const music = getDangerRoomMusic();
    music.setEnabled(musicEnabled);
    music.setVolume(musicVolume);
    const resume = () => void music.resume();
    window.addEventListener("pointerdown", resume, { once: true });
    window.addEventListener("keydown", resume, { once: true });
    return () => {
      window.removeEventListener("pointerdown", resume);
      window.removeEventListener("keydown", resume);
    };
  }, [musicEnabled, musicVolume]);

  useFrame((_, dt) => {
    getDangerRoomMusic().setIntensityTarget(0.35);
    getDangerRoomMusic().update(dt);
  });

  return (
    <>
      <DangerRoomEnvironment />
      {presetId !== "colosseum" && <DjBoothRig />}
    </>
  );
}