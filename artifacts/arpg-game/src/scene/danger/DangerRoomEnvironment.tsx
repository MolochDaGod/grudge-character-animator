import { useSyncExternalStore } from "react";
import { Grid } from "@react-three/drei";
import * as THREE from "three";
import { ColosseumMap } from "./ColosseumMap";
import { ROOM_PRESETS } from "./roomPresets";
import { getDangerRoomState, subscribeDangerRoom } from "./dangerRoomStore";

const HALF = 16;
const HEIGHT = 18;
const DJ_FLOOR_Y = 4.9;
const DJ_DEPTH = 3;

function hex(n: number): string {
  return `#${n.toString(16).padStart(6, "0")}`;
}

export function DangerRoomEnvironment() {
  const { presetId } = useSyncExternalStore(
    subscribeDangerRoom,
    getDangerRoomState,
    getDangerRoomState,
  );
  const preset = ROOM_PRESETS[presetId];
  const zFront = HALF;
  const useGlbMap = presetId === "colosseum";

  if (useGlbMap) {
    return (
      <group>
        <ColosseumMap />
        {preset.accents.map((a, i) => (
          <pointLight
            key={i}
            color={a.color}
            intensity={a.intensity}
            distance={a.distance}
            position={a.pos}
          />
        ))}
      </group>
    );
  }

  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} receiveShadow position={[0, 0, 0]}>
        <planeGeometry args={[HALF * 2, HALF * 2]} />
        <meshStandardMaterial
          color={preset.floorColor}
          metalness={preset.floorMetalness}
          roughness={preset.floorRoughness}
        />
      </mesh>

      {preset.gridOpacity > 0 && (
        <Grid
          args={[HALF * 2, HALF * 2]}
          cellSize={1}
          cellColor={hex(preset.gridColor2)}
          sectionSize={4}
          sectionColor={hex(preset.gridColor1)}
          fadeDistance={42}
          fadeStrength={1}
          position={[0, 0.02, 0]}
        />
      )}

      {/* Back wall */}
      <mesh position={[0, HEIGHT / 2, -HALF]} receiveShadow>
        <planeGeometry args={[HALF * 2, HEIGHT]} />
        <meshStandardMaterial color={preset.wallColor} roughness={0.85} />
      </mesh>
      <mesh position={[-HALF, HEIGHT / 2, 0]} rotation-y={Math.PI / 2} receiveShadow>
        <planeGeometry args={[HALF * 2, HEIGHT]} />
        <meshStandardMaterial color={preset.wallColor} roughness={0.85} />
      </mesh>
      <mesh position={[HALF, HEIGHT / 2, 0]} rotation-y={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[HALF * 2, HEIGHT]} />
        <meshStandardMaterial color={preset.wallColor} roughness={0.85} />
      </mesh>
      {/* Ceiling */}
      <mesh position={[0, HEIGHT, 0]} rotation-x={Math.PI / 2} receiveShadow>
        <planeGeometry args={[HALF * 2, HALF * 2]} />
        <meshStandardMaterial color={preset.ceilColor} roughness={1} />
      </mesh>

      {/* Corner pillars */}
      {(
        [
          [-HALF + 1.2, -HALF + 1.2],
          [HALF - 1.2, -HALF + 1.2],
          [-HALF + 1.2, HALF - 1.2],
          [HALF - 1.2, HALF - 1.2],
        ] as [number, number][]
      ).map(([x, z], i) => (
        <mesh key={i} position={[x, HEIGHT / 2, z]} castShadow receiveShadow>
          <boxGeometry args={[0.9, HEIGHT, 0.9]} />
          <meshStandardMaterial
            color={preset.pillarColor}
            emissive={preset.pillarGlowColor}
            emissiveIntensity={0.35}
          />
        </mesh>
      ))}

      {/* DJ alcove shell behind +Z wall */}
      <group position={[0, 0, zFront]}>
        <mesh position={[0, DJ_FLOOR_Y - 0.15, DJ_DEPTH / 2]} receiveShadow>
          <boxGeometry args={[8, 0.3, DJ_DEPTH + 0.4]} />
          <meshStandardMaterial color={0x0c0f17} metalness={0.5} roughness={0.6} />
        </mesh>
        <mesh position={[0, (DJ_FLOOR_Y + 9.6) / 2, DJ_DEPTH]} receiveShadow>
          <planeGeometry args={[8, 5.2]} />
          <meshStandardMaterial color={0x0c0f17} />
        </mesh>
        {/* Neon window frame */}
        {(
          [
            [7.5, 0.16, 0, DJ_FLOOR_Y],
            [7.5, 0.16, 0, 9.4],
            [0.16, 4.5, -3.6, (DJ_FLOOR_Y + 9.4) / 2],
            [0.16, 4.5, 3.6, (DJ_FLOOR_Y + 9.4) / 2],
          ] as [number, number, number, number][]
        ).map(([w, h, x, y], i) => (
          <mesh key={`frame-${i}`} position={[x, y, -0.08]} rotation-y={Math.PI}>
            <planeGeometry args={[w, h]} />
            <meshBasicMaterial color={0xff2bd6} transparent opacity={0.85} />
          </mesh>
        ))}
      </group>

      {preset.accents.map((a, i) => (
        <pointLight
          key={i}
          color={a.color}
          intensity={a.intensity}
          distance={a.distance}
          position={a.pos}
        />
      ))}
    </group>
  );
}

/** World anchor for Racalvin + booth (matches grudgecontroller DangerRoom). */
export const DJ_BOOTH_ANCHOR = new THREE.Vector3(0, DJ_FLOOR_Y, HALF + DJ_DEPTH * 0.62);