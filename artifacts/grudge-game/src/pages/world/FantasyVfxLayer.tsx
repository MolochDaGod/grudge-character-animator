import { useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import {
  fireDragonSpawns,
  fireWispSpawns,
  frostWaveSpawns,
  getsugaSpawns,
  meteorBoltSpawns,
  moonBeamSpawns,
} from "./worldStore";
import { GetsugaFins } from "./vfx/GetsugaFin";
import { FrostWaveMesh } from "./vfx/FrostWave";
import { MoonBeamMesh } from "./vfx/MoonBeam";
import { FireWisps } from "./vfx/FireWisp";
import { FireDragons } from "./vfx/FireDragon";
import { MeteorBolts } from "./vfx/MeteorBolt";

/** Mesh / particle catalog VFX — polls worldStore spawn tokens each frame. */
export function FantasyVfxLayer() {
  const [getsuga, setGetsuga] = useState(() => [...getsugaSpawns.list]);
  const [frost, setFrost] = useState(() => [...frostWaveSpawns.list]);
  const [moon, setMoon] = useState(() => [...moonBeamSpawns.list]);
  const [wisps, setWisps] = useState(() => [...fireWispSpawns.list]);
  const [dragons, setDragons] = useState(() => [...fireDragonSpawns.list]);
  const [meteors, setMeteors] = useState(() => [...meteorBoltSpawns.list]);

  const gTok = useRef(getsugaSpawns.token);
  const fTok = useRef(frostWaveSpawns.token);
  const mTok = useRef(moonBeamSpawns.token);
  const wTok = useRef(fireWispSpawns.token);
  const dTok = useRef(fireDragonSpawns.token);
  const bTok = useRef(meteorBoltSpawns.token);

  useFrame(() => {
    if (getsugaSpawns.token !== gTok.current) {
      gTok.current = getsugaSpawns.token;
      setGetsuga([...getsugaSpawns.list]);
    }
    if (frostWaveSpawns.token !== fTok.current) {
      fTok.current = frostWaveSpawns.token;
      setFrost([...frostWaveSpawns.list]);
    }
    if (moonBeamSpawns.token !== mTok.current) {
      mTok.current = moonBeamSpawns.token;
      setMoon([...moonBeamSpawns.list]);
    }
    if (fireWispSpawns.token !== wTok.current) {
      wTok.current = fireWispSpawns.token;
      setWisps([...fireWispSpawns.list]);
    }
    if (fireDragonSpawns.token !== dTok.current) {
      dTok.current = fireDragonSpawns.token;
      setDragons([...fireDragonSpawns.list]);
    }
    if (meteorBoltSpawns.token !== bTok.current) {
      bTok.current = meteorBoltSpawns.token;
      setMeteors([...meteorBoltSpawns.list]);
    }
  });

  return (
    <>
      <GetsugaFins spawns={getsuga} />
      {frost.map((spawn) => (
        <FrostWaveMesh key={spawn.id} spawn={spawn} onDone={() => {}} />
      ))}
      {moon.map((spawn) => (
        <MoonBeamMesh key={spawn.id} spawn={spawn} onDone={() => {}} />
      ))}
      <FireWisps spawns={wisps} />
      <FireDragons spawns={dragons} />
      <MeteorBolts spawns={meteors} />
    </>
  );
}