import { useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { spellSpriteCast } from "./worldStore";
import {
  SpellSpriteBurst,
  type SpellSpriteSpawn,
} from "./vfx/SpellSpriteBurst";

const MAX = 8;

export function SpellSpriteLayer() {
  const [spawns, setSpawns] = useState<SpellSpriteSpawn[]>([]);
  const tokenRef = useRef(spellSpriteCast.token);
  const seq = useRef(0);

  useFrame(() => {
    if (spellSpriteCast.token === tokenRef.current) return;
    tokenRef.current = spellSpriteCast.token;
    const p = spellSpriteCast.payload;
    if (!p) return;
    const id = ++seq.current;
    setSpawns((s) => [
      ...s.slice(-(MAX - 1)),
      {
        id,
        spriteId: p.spriteId,
        position: p.position.clone(),
        dir: p.dir.clone(),
        groundNormal: p.groundNormal.clone(),
      },
    ]);
  });

  return (
    <>
      {spawns.map((s) => (
        <SpellSpriteBurst
          key={s.id}
          spawn={s}
          onDone={() => setSpawns((p) => p.filter((x) => x.id !== s.id))}
        />
      ))}
    </>
  );
}