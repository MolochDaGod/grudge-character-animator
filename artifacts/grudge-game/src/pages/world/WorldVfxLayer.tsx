import { useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { charAnchors, fantasyPersistent, vfxAura, vfxSlash } from "./worldStore";
import { HotHands } from "./vfx/HotHands";
import { BodyAura } from "./vfx/BodyAura";
import { BladeTrail, type BladeSpawn } from "./vfx/BladeTrail";
import type { FireParams } from "./vfx/FireAura";

// Play-mode home for ported vfx-sandbox effects. Driven by fantasyPersistent
// (Effect Library) and legacy vfxAura / vfxSlash HUD toggles.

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
const SLASH_COLOR = "#ffb14d";

let spawnSeq = 0;

export function WorldVfxLayer() {
  const [rev, setRev] = useState(0);
  const [slashes, setSlashes] = useState<BladeSpawn[]>([]);
  const boneTok = useRef(charAnchors.token);
  const auraTok = useRef(vfxAura.token);
  const persistTok = useRef(fantasyPersistent.token);
  const slashTok = useRef(vfxSlash.token);

  useFrame(() => {
    const boneChanged = charAnchors.token !== boneTok.current;
    const auraChanged = vfxAura.token !== auraTok.current;
    const persistChanged = fantasyPersistent.token !== persistTok.current;
    if (boneChanged || auraChanged || persistChanged) {
      boneTok.current = charAnchors.token;
      auraTok.current = vfxAura.token;
      persistTok.current = fantasyPersistent.token;
      setRev((r) => r + 1);
    }
    if (vfxSlash.token !== slashTok.current) {
      slashTok.current = vfxSlash.token;
      const id = ++spawnSeq;
      setSlashes((s) => [...s, { id, life: SLASH_LIFE, color: SLASH_COLOR }]);
    }
  });

  const effectId = fantasyPersistent.effectId;
  const handBones = [charAnchors.handR, charAnchors.handL].filter(
    (b): b is THREE.Object3D => !!b,
  );

  // fire_hand from catalog, or HUD aura toggle when no body aura is active.
  const showHandFire =
    handBones.length > 0 &&
    (effectId === "fire_hand" || (vfxAura.on && effectId !== "fire_aura"));

  const showBodyFire =
    effectId === "fire_aura" && !!charAnchors.spine;

  return (
    <>
      {showHandFire && (
        <HotHands key={`hh-${rev}`} bones={handBones} params={HAND_FIRE} />
      )}
      {showBodyFire && charAnchors.spine && (
        <BodyAura key={`ba-${rev}`} bone={charAnchors.spine} params={BODY_FIRE_AURA} />
      )}
      {slashes.map((s) => (
        <BladeTrail
          key={s.id}
          spawn={s}
          onDone={() => setSlashes((p) => p.filter((x) => x.id !== s.id))}
        />
      ))}
    </>
  );
}