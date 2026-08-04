import { useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  charAnchors,
  ephemeralAura,
  fantasyPersistent,
  frostWaveSpawns,
  getsugaSpawns,
  groundSlamSpawns,
  moonBeamSpawns,
  tickEphemeralAura,
  vfxAura,
  vfxSlash,
} from "./worldStore";
import { HotHands } from "./vfx/HotHands";
import { BodyAura } from "./vfx/BodyAura";
import { BladeTrail, type BladeSpawn } from "./vfx/BladeTrail";
import { GetsugaFins } from "./vfx/GetsugaFin";
import { FrostWaveMesh } from "./vfx/FrostWave";
import { MoonBeamMesh } from "./vfx/MoonBeam";
import { GroundSlamMesh } from "./vfx/GroundSlam";
import type { FireParams } from "./vfx/FireAura";
import { vfxCatalogById } from "@workspace/game-content";

// Play-mode home for ported vfx-sandbox effects. Driven by fantasyPersistent
// (Effect Library), ephemeralAura (skill cast auras), and legacy vfxAura /
// vfxSlash HUD toggles. Polls tokens each frame — no React churn in the loop.

const HAND_FIRE: FireParams = {
  innerColor: "#fff3b0",
  outerColor: "#ff5a1e",
  count: 90,
  size: 0.16,
  height: 0.5,
  rise: 1.0,
  radius: 0.2,
  turbulence: 1.0,
};

const BODY_FIRE_AURA: FireParams = {
  innerColor: "#fff3b0",
  outerColor: "#ff6b35",
  count: 180,
  size: 0.24,
  height: 1.5,
  rise: 1.15,
  radius: 0.58,
  turbulence: 1.25,
};

const SLASH_LIFE = 0.45;

function handFireParams(effectId: string | null): FireParams {
  const entry = effectId ? vfxCatalogById(effectId) : null;
  const inner = entry?.secondaryColor ?? "#fff3b0";
  const outer = entry?.color ?? "#ff5a1e";
  const count =
    effectId === "fire_aura" || effectId === "arcane_swirl" ? 120 : 90;
  return {
    innerColor: inner,
    outerColor: outer,
    count,
    size: effectId === "holy_hands" ? 0.12 : 0.16,
    height: effectId === "fire_aura" ? 0.9 : 0.5,
    rise: effectId === "arcane_swirl" ? 0.6 : 1.0,
    radius: effectId === "fire_aura" ? 0.35 : 0.2,
    turbulence: effectId === "arcane_swirl" ? 1.4 : 1.0,
  };
}

let spawnSeq = 0;

export function WorldVfxLayer() {
  const [rev, setRev] = useState(0);
  const [slashes, setSlashes] = useState<BladeSpawn[]>([]);
  const boneTok = useRef(charAnchors.token);
  const vfxAuraTok = useRef(vfxAura.token);
  const persistTok = useRef(fantasyPersistent.token);
  const ephemeralTok = useRef(ephemeralAura.token);
  const getsugaTok = useRef(getsugaSpawns.token);
  const frostTok = useRef(frostWaveSpawns.token);
  const moonTok = useRef(moonBeamSpawns.token);
  const slamTok = useRef(groundSlamSpawns.token);
  const slashTok = useRef(vfxSlash.token);
  const [getsugas, setGetsugas] = useState(getsugaSpawns.list);
  const [frosts, setFrosts] = useState(frostWaveSpawns.list);
  const [moons, setMoons] = useState(moonBeamSpawns.list);
  const [slams, setSlams] = useState(groundSlamSpawns.list);

  useFrame(() => {
    tickEphemeralAura();

    const boneChanged = charAnchors.token !== boneTok.current;
    const auraChanged = vfxAura.token !== vfxAuraTok.current;
    const persistChanged = fantasyPersistent.token !== persistTok.current;
    const ephemeralChanged = ephemeralAura.token !== ephemeralTok.current;
    if (boneChanged || auraChanged || persistChanged || ephemeralChanged) {
      boneTok.current = charAnchors.token;
      vfxAuraTok.current = vfxAura.token;
      persistTok.current = fantasyPersistent.token;
      ephemeralTok.current = ephemeralAura.token;
      setRev((r) => r + 1);
    }

    if (vfxSlash.token !== slashTok.current) {
      slashTok.current = vfxSlash.token;
      const id = ++spawnSeq;
      setSlashes((s) => [
        ...s,
        { id, life: SLASH_LIFE, color: vfxSlash.color },
      ]);
    }
    if (getsugaSpawns.token !== getsugaTok.current) {
      getsugaTok.current = getsugaSpawns.token;
      setGetsugas([...getsugaSpawns.list]);
    }
    if (frostWaveSpawns.token !== frostTok.current) {
      frostTok.current = frostWaveSpawns.token;
      setFrosts([...frostWaveSpawns.list]);
    }
    if (moonBeamSpawns.token !== moonTok.current) {
      moonTok.current = moonBeamSpawns.token;
      setMoons([...moonBeamSpawns.list]);
    }
    if (groundSlamSpawns.token !== slamTok.current) {
      slamTok.current = groundSlamSpawns.token;
      setSlams([...groundSlamSpawns.list]);
    }
  });

  const persistEffectId = fantasyPersistent.effectId;
  const handBones = [charAnchors.handR, charAnchors.handL].filter(
    (b): b is THREE.Object3D => !!b,
  );

  // Persistent catalog fire_hand / fire_aura, or HUD aura toggle.
  const showHandFire =
    handBones.length > 0 &&
    (persistEffectId === "fire_hand" ||
      (vfxAura.on && persistEffectId !== "fire_aura"));

  const showBodyFire =
    persistEffectId === "fire_aura" && !!charAnchors.spine;

  // Ephemeral skill-cast aura (timed, skill-driven).
  const auraId = ephemeralAura.effectId;
  const showEphemeralAura = handBones.length > 0 && !!auraId;
  const handParams = handFireParams(auraId);

  return (
    <>
      {showHandFire && (
        <HotHands key={`hh-persist-${rev}`} bones={handBones} params={HAND_FIRE} />
      )}
      {showBodyFire && charAnchors.spine && (
        <BodyAura
          key={`ba-${rev}`}
          bone={charAnchors.spine}
          params={BODY_FIRE_AURA}
        />
      )}
      {showEphemeralAura && (
        <HotHands
          key={`hh-ephem-${rev}-${auraId}`}
          bones={handBones}
          params={handParams}
        />
      )}
      {slashes.map((s) => (
        <BladeTrail
          key={s.id}
          spawn={s}
          onDone={() => setSlashes((p) => p.filter((x) => x.id !== s.id))}
        />
      ))}
      <GetsugaFins spawns={getsugas} />
      {frosts.map((f) => (
        <FrostWaveMesh
          key={f.id}
          spawn={f}
          onDone={() => setFrosts((p) => p.filter((x) => x.id !== f.id))}
        />
      ))}
      {moons.map((m) => (
        <MoonBeamMesh
          key={m.id}
          spawn={m}
          onDone={() => setMoons((p) => p.filter((x) => x.id !== m.id))}
        />
      ))}
      {slams.map((g) => (
        <GroundSlamMesh
          key={g.id}
          spawn={g}
          onDone={() => setSlams((p) => p.filter((x) => x.id !== g.id))}
        />
      ))}
    </>
  );
}
