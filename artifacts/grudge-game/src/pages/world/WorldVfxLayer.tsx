import { useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  charAnchors,
  ephemeralAura,
  frostWaveSpawns,
  tickEphemeralAura,
  getsugaSpawns,
  groundSlamSpawns,
  moonBeamSpawns,
  vfxSlash,
} from "./worldStore";
import { HotHands } from "./vfx/HotHands";
import { BladeTrail, type BladeSpawn } from "./vfx/BladeTrail";
import { GetsugaFins } from "./vfx/GetsugaFin";
import { FrostWaveMesh } from "./vfx/FrostWave";
import { MoonBeamMesh } from "./vfx/MoonBeam";
import { GroundSlamMesh } from "./vfx/GroundSlam";
import type { FireParams } from "./vfx/FireAura";
import { vfxCatalogById } from "@workspace/game-content";

// The play-mode home for the ported vfx-sandbox effects. NO import of the lab's
// effect hooks — this is the world's own seam, driven by `ephemeralAura` / `vfxSlash`
// singletons in worldStore (mutated by HUD buttons). It polls those + the live
// character-bone registry each frame and re-renders only when a token changes, so
// it never adds React churn to the frame loop.
//
// Weapon-skill VFX port:
//   • HotHands — timed hand/aura attachment (start → finish, then cleared).
//   • Blade trail — one-shot weapon-tip arc via `vfxSlash`.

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

const SLASH_LIFE = 0.45; // seconds the blade arc lingers

let spawnSeq = 0;

export function WorldVfxLayer() {
  // A single rev counter forces a re-render when the bones swap (character
  // reload) or the aura toggles — both read live from the singletons in render.
  const [rev, setRev] = useState(0);
  const [slashes, setSlashes] = useState<BladeSpawn[]>([]);
  const boneTok = useRef(charAnchors.token);
  const auraTok = useRef(ephemeralAura.token);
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
    if (
      charAnchors.token !== boneTok.current ||
      ephemeralAura.token !== auraTok.current
    ) {
      boneTok.current = charAnchors.token;
      auraTok.current = ephemeralAura.token;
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

  const bones = [charAnchors.handR, charAnchors.handL].filter(
    (b): b is THREE.Object3D => !!b,
  );
  const auraId = ephemeralAura.effectId;
  const showAura = bones.length > 0 && !!auraId;
  const handParams = handFireParams(auraId);

  return (
    <>
      {showAura && (
        <HotHands key={`hh-${rev}-${auraId}`} bones={bones} params={handParams} />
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
