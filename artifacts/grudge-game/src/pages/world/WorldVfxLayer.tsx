import { useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { charAnchors, vfxAura, vfxSlash } from "./worldStore";
import { HotHands } from "./vfx/HotHands";
import { BladeTrail, type BladeSpawn } from "./vfx/BladeTrail";
import type { FireParams } from "./vfx/FireAura";

// The play-mode home for the ported vfx-sandbox effects. NO import of the lab's
// effect hooks — this is the world's own seam, driven by the `vfxAura` / `vfxSlash`
// singletons in worldStore (mutated by HUD buttons). It polls those + the live
// character-bone registry each frame and re-renders only when a token changes, so
// it never adds React churn to the frame loop.
//
// First two phases of the weapon-skill VFX port:
//   • HotHands — a persistent hand-fire aura attached to the live hand bones (the
//     "aura / buff" phase). Toggled by `vfxAura`.
//   • Blade trail — a one-shot weapon-tip arc (the "weapon-mesh / slash" phase).
//     Fired by `vfxSlash`.

// Fixed fire profile for the hand aura (tunable later via the VFX editor).
const HOT_HANDS_FIRE: FireParams = {
  innerColor: "#fff3b0",
  outerColor: "#ff5a1e",
  count: 90,
  size: 0.16,
  height: 0.5,
  rise: 1.0,
  radius: 0.2,
  turbulence: 1.0,
};

const SLASH_LIFE = 0.45; // seconds the blade arc lingers
const SLASH_COLOR = "#ffb14d";

let spawnSeq = 0;

export function WorldVfxLayer() {
  // A single rev counter forces a re-render when the bones swap (character
  // reload) or the aura toggles — both read live from the singletons in render.
  const [rev, setRev] = useState(0);
  const [slashes, setSlashes] = useState<BladeSpawn[]>([]);
  const boneTok = useRef(charAnchors.token);
  const auraTok = useRef(vfxAura.token);
  const slashTok = useRef(vfxSlash.token);

  useFrame(() => {
    if (charAnchors.token !== boneTok.current || vfxAura.token !== auraTok.current) {
      boneTok.current = charAnchors.token;
      auraTok.current = vfxAura.token;
      setRev((r) => r + 1);
    }
    if (vfxSlash.token !== slashTok.current) {
      slashTok.current = vfxSlash.token;
      const id = ++spawnSeq;
      setSlashes((s) => [...s, { id, life: SLASH_LIFE, color: SLASH_COLOR }]);
    }
  });

  const bones = [charAnchors.handR, charAnchors.handL].filter(
    (b): b is THREE.Object3D => !!b,
  );
  const showAura = vfxAura.on && bones.length > 0;

  return (
    <>
      {showAura && <HotHands key={`hh-${rev}`} bones={bones} params={HOT_HANDS_FIRE} />}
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
