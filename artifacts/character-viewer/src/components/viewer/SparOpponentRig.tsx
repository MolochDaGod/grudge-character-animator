import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  AnimationDirector,
  BlendLayer,
  attachBlendLayer,
  loadBakedClip,
  loadRaceCharacter,
  type LocoClips,
} from "@workspace/character-kit";
import {
  ERA_ROSTER_BY_ID,
  REQUIRED_STUDIO_ROLES,
  SPAR_AI_BY_ID,
  conditionsFromSparIntent,
  locoBakedForPack,
  tickSparAi,
  type AiDifficulty,
  type SparAiProfileId,
  type SparIntent,
} from "@workspace/game-content";
import { useCharacterStore } from "../../hooks/useCharacterStore";

/** Stand clearly to the hero's right so the orbit camera sees both. */
const OPPONENT_OFFSET = new THREE.Vector3(2.6, 0, 1.4);

/**
 * Second character for studio Spar mode. Loads through the shared race/toon
 * pipeline (same as Warlords/Nexus), then drives AnimationDirector + BlendLayer
 * from Spar AI intents — no era-specific animator forks.
 */
export function SparOpponentRig() {
  const spar = useCharacterStore((s) => s.spar);
  const combatStats = useCharacterStore((s) => s.combatStats);
  const entry = ERA_ROSTER_BY_ID[spar.opponentId];
  const [group, setGroup] = useState<THREE.Group | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const layerRef = useRef<BlendLayer | null>(null);
  const directorRef = useRef<AnimationDirector | null>(null);
  const intentRef = useRef<SparIntent | null>(null);
  const sinceDecision = useRef(0);
  const clock = useRef(0);
  const hitsAtSpawn = useRef(0);

  const profile = useMemo(() => {
    const id = (spar.profileId in SPAR_AI_BY_ID
      ? spar.profileId
      : "sparring") as SparAiProfileId;
    return SPAR_AI_BY_ID[id];
  }, [spar.profileId]);

  useEffect(() => {
    if (!spar.enabled || !entry) {
      setGroup(null);
      layerRef.current?.dispose();
      layerRef.current = null;
      directorRef.current?.dispose();
      directorRef.current = null;
      return;
    }

    let cancelled = false;
    hitsAtSpawn.current = useCharacterStore.getState().combatStats.hits;
    setLoadError(null);

    (async () => {
      try {
        const raceId = entry.raceKitId ?? "western-kingdoms";
        const presetId =
          entry.defaultAnimPack === "magic"
            ? "mage"
            : entry.defaultAnimPack === "longbow"
              ? "ranger"
              : entry.defaultAnimPack === "sword_shield"
                ? "warrior"
                : "unarmed";
        const loaded = await loadRaceCharacter(raceId, { presetId });
        if (cancelled) {
          loaded.group.removeFromParent();
          return;
        }

        const pack = entry.defaultAnimPack;
        const [idle, walk, run] = await Promise.all([
          loadBakedClip(locoBakedForPack(pack, "idle")),
          loadBakedClip(locoBakedForPack(pack, "walk")),
          loadBakedClip(locoBakedForPack(pack, "run")),
        ]);
        if (cancelled) return;

        const mixer = loaded.mixer;
        const sprint = run.clone();
        const loco: LocoClips = { idle, walk, run, sprint };
        const dir = new AnimationDirector(mixer, loco);
        dir.primeLocomotion();
        const layer = attachBlendLayer(dir);
        await layer.prefetch([...REQUIRED_STUDIO_ROLES].slice(0, 12));

        loaded.group.position.copy(OPPONENT_OFFSET);
        loaded.group.rotation.y = Math.PI;

        directorRef.current?.dispose();
        layerRef.current?.dispose();
        directorRef.current = dir;
        layerRef.current = layer;
        setGroup(loaded.group);
      } catch (err) {
        if (!cancelled) {
          console.warn("[spar] opponent load failed", err);
          setLoadError(err instanceof Error ? err.message : String(err));
          setGroup(null);
        }
      }
    })();

    return () => {
      cancelled = true;
      layerRef.current?.dispose();
      layerRef.current = null;
      directorRef.current?.dispose();
      directorRef.current = null;
      setGroup(null);
    };
  }, [spar.enabled, spar.opponentId, entry]);

  useFrame((_, delta) => {
    if (!spar.enabled || !layerRef.current || !directorRef.current) return;
    clock.current += delta;
    sinceDecision.current += delta;

    const hitsLanded = Math.max(0, combatStats.hits - hitsAtSpawn.current);
    const hp = Math.max(0, 1 - hitsLanded * 0.08);
    if (Math.abs(hp - spar.opponentHp) > 0.01) {
      useCharacterStore.getState().setSpar({ opponentHp: hp });
    }

    const distance = OPPONENT_OFFSET.length();
    const threatening = spar.mode === "fight" && combatStats.hits > hitsAtSpawn.current;

    if (!intentRef.current || sinceDecision.current >= (intentRef.current.holdSec || 0.3)) {
      intentRef.current = tickSparAi(profile, {
        distance,
        angleToPlayer: Math.PI,
        playerThreatening: threatening && sinceDecision.current < 0.8,
        hp,
        sinceDecision: sinceDecision.current,
        difficulty: spar.difficulty as AiDifficulty,
      }, clock.current);
      sinceDecision.current = 0;

      const intent = intentRef.current;
      layerRef.current.setConditions(conditionsFromSparIntent(intent));
    }

    // Face player (+ root offset sway from AI direction).
    if (group) {
      const sway = Math.sin(clock.current * 0.7) * 0.15 * (intentRef.current?.speed ?? 0);
      group.position.x = OPPONENT_OFFSET.x + sway;
      group.position.z = OPPONENT_OFFSET.z;
    }

    layerRef.current.update(delta);
  });

  if (!spar.enabled) return null;

  const markerColor = loadError ? "#7f1d1d" : (entry?.color ?? "#38bdf8");

  return (
    <group>
      {group && <primitive object={group} />}
      {/* Always-on spar marker so the opponent slot is visible even while assets load. */}
      <mesh position={[OPPONENT_OFFSET.x, 0.02, OPPONENT_OFFSET.z]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.45, 0.62, 32]} />
        <meshBasicMaterial color={markerColor} transparent opacity={0.85} side={THREE.DoubleSide} />
      </mesh>
      {!group && (
        <mesh position={[OPPONENT_OFFSET.x, 0.95, OPPONENT_OFFSET.z]}>
          <capsuleGeometry args={[0.32, 1.15, 4, 10]} />
          <meshStandardMaterial
            color={markerColor}
            transparent
            opacity={loadError ? 0.55 : 0.4}
            emissive={markerColor}
            emissiveIntensity={0.35}
          />
        </mesh>
      )}
    </group>
  );
}
