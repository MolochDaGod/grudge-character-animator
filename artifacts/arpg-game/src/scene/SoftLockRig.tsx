import { useFrame, useThree } from "@react-three/fiber";
import { useRef } from "react";
import { setAimCanvasRect } from "../controller/aimState";
import { input } from "../controller/inputState";
import { cycleTabTarget, updateSoftLock } from "../controller/softLock";
import { getWeaponState } from "./weaponState";

export function SoftLockRig() {
  const { camera, gl } = useThree();
  const canvasRef = useRef(gl.domElement);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const el = canvasRef.current;
    const rect = el.getBoundingClientRect();
    setAimCanvasRect(rect);

    const ws = getWeaponState();
    const weaponId = ws.enabled ? ws.weaponId : null;

    if (input.tabTargetQueued) {
      input.tabTargetQueued = false;
      cycleTabTarget(camera, rect, weaponId);
    }

    updateSoftLock(dt, camera, rect, input.aim, weaponId);
  });

  return null;
}