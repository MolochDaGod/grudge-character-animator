import { CuboidCollider, Physics, RigidBody } from "@react-three/rapier";
import type { PresetId, RaceId } from "@workspace/character-kit";
import type { CameraMode } from "./worldStore.modes";
import { CameraRig } from "./CameraRig";
import { Dummies } from "./Dummies";
import { Environment } from "./Environment";
import { GameCharacter } from "./GameCharacter";
import { GrassField } from "./GrassField";
import { SkillVfxOverlay } from "./SkillVfxOverlay";
import { TrainingCourse } from "./TrainingCourse";
import { WorldReticle } from "./WorldReticle";

// Lit ground/background + physics world. Fixed floor collider sits with its top
// at y=0; a soil plane backs the interactive grass field (GrassField — purely
// visual, no colliders). Environment adds solid cave/entryway structures
// (block-perfect fixed colliders). The player (GameCharacter) is the only
// dynamic body for this prototype.
export function WorldScene({
  race,
  presetId,
  mode,
}: {
  race: RaceId;
  presetId: PresetId;
  mode: CameraMode;
}) {
  return (
    <>
      <color attach="background" args={["#15131d"]} />
      <fog attach="fog" args={["#15131d", 22, 60]} />

      <hemisphereLight args={["#cdd6ff", "#241d33", 0.7]} />
      <ambientLight intensity={0.25} />
      <directionalLight
        position={[8, 14, 6]}
        intensity={1.4}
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

      <Physics gravity={[0, -9.81, 0]}>
        <RigidBody type="fixed" colliders={false}>
          <CuboidCollider args={[60, 0.5, 60]} position={[0, -0.5, 0]} />
        </RigidBody>

        <mesh rotation-x={-Math.PI / 2} position={[0, 0, 0]} receiveShadow>
          <planeGeometry args={[140, 140]} />
          <meshStandardMaterial color="#241c16" roughness={1} metalness={0} />
        </mesh>

        <Environment />
        <TrainingCourse />
        <Dummies />

        <GameCharacter race={race} presetId={presetId} />

        <SkillVfxOverlay />
      </Physics>

      {/* Interactive grass — purely visual, outside <Physics> (collision unchanged). */}
      <GrassField />

      {/* Aim reticle on the ground ahead of the character (cosmetic, no physics). */}
      <WorldReticle />

      <CameraRig mode={mode} />
    </>
  );
}
