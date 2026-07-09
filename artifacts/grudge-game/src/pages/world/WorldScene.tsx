import { CuboidCollider, Physics, RigidBody } from "@react-three/rapier";
import type { PresetId, RaceId } from "@workspace/character-kit";
import type { CameraMode } from "./worldStore.modes";
import type { SkyPreset } from "./skybox";
import { Atmosphere } from "./Atmosphere";
import { CameraRig } from "./CameraRig";
import { Dummies } from "./Dummies";
import { Environment } from "./Environment";
import { GameCharacter } from "./GameCharacter";
import { GrassField } from "./GrassField";
import { ProceduralForest } from "./ProceduralForest";
import { PetLayer } from "./PetLayer";
import { SkillVfxOverlay } from "./SkillVfxOverlay";
import { ParryVfxLayer } from "./ParryVfxLayer";
import { ClashVfxLayer } from "./ClashVfxLayer";
import { DodgeSmokeVfx } from "./vfx/DodgeSmokeVfx";
import { TrainingCourse } from "./TrainingCourse";
import { WorldReticle } from "./WorldReticle";
import { TargetHighlight } from "./TargetHighlight";
import { WorldVfxLayer } from "./WorldVfxLayer";
import { FantasyVfxLayer } from "./FantasyVfxLayer";
import { SpearGrabVfx } from "./SpearGrabVfx";
import { VfxPreload } from "./vfx/VfxPreload";
import { SpellSpriteLayer } from "./SpellSpriteLayer";
import { EffectDeploySurface } from "./EffectDeploySurface";
import { GrimoireProp } from "./props/GrimoireProp";

// Lit ground/background + physics world. Fixed floor collider sits with its top
// at y=0; a soil plane backs the interactive grass field (GrassField — purely
// visual, no colliders). Environment adds solid cave/entryway structures
// (block-perfect fixed colliders). The player (GameCharacter) is the only
// dynamic body for this prototype.
export function WorldScene({
  race,
  presetId,
  mode,
  sky,
  apiWeaponId,
  visibleMeshes,
}: {
  race: RaceId;
  presetId: PresetId;
  mode: CameraMode;
  sky: SkyPreset;
  /** Active API weapon type (equipped or lab override) for attack combos. */
  apiWeaponId?: string | null;
  /** Character-truth mesh list (overrides preset when authenticated). */
  visibleMeshes?: string[] | null;
}) {
  return (
    <>
      {/* Gradient sky + fog + lights + weather, all driven by the chosen preset. */}
      <Atmosphere preset={sky} />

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

        <GameCharacter
          race={race}
          presetId={presetId}
          apiWeaponId={apiWeaponId}
          visibleMeshes={visibleMeshes}
        />

        <SkillVfxOverlay />
        <ParryVfxLayer />
        <ClashVfxLayer />
        <DodgeSmokeVfx />
      </Physics>

      {/* Effect Library click-to-deploy pick surface (armed only while pending). */}
      <EffectDeploySurface />

      {/* Interactive grass — purely visual, outside <Physics> (collision unchanged). */}
      <GrassField sky={sky} />

      {/* Procedural instanced trees — 2 draw calls, shader LOD (visual only). */}
      <ProceduralForest />

      {/* Ranger beast companion — a cosmetic follower (no collider), trails the
          live player position. Outside <Physics>, like the grass. */}
      <PetLayer />

      {/* Ported weapon-skill VFX (HotHands aura + blade-trail slash). Attaches to
          the live character bones / weapon tip; no physics, no colliders. */}
      <WorldVfxLayer />
      <VfxPreload />
      <FantasyVfxLayer />
      {/* Spear grab-throw line + hook (wall_grab skill — Scorpion/Link style). */}
      <SpearGrabVfx />

      {/* 2D ObjectStore spell sprites layered on catalog / skill casts. */}
      <SpellSpriteLayer />

      {/* Off-hand grimoire GLB — rides the left hand, plays its own cast/channel clips. */}
      <GrimoireProp />

      {/* Aim reticle + soft-lock highlight (Danger Room parity). */}
      <WorldReticle />
      <TargetHighlight />

      <CameraRig mode={mode} />
    </>
  );
}
