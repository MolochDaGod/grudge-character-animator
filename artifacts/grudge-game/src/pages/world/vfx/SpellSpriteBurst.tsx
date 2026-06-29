import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import {
  slideOnGround,
  spellSpriteForAnimationId,
  spellSpriteFramePath,
  type SpellSpriteDef,
} from "@workspace/game-content";
import { grudgeAssetUrl } from "@/lib/grudge-api/client";

export interface SpellSpriteSpawn {
  id: number;
  spriteId: string;
  position: THREE.Vector3;
  dir: THREE.Vector3;
  groundNormal: THREE.Vector3;
}

function sheetUv(
  def: SpellSpriteDef,
  frame: number,
  tex: THREE.Texture,
): void {
  const cols = def.sheetColumns ?? def.frameCount;
  const rows = def.sheetRows ?? 1;
  const row = def.sheetRow ?? 0;
  const col = frame % cols;
  tex.repeat.set(1 / cols, 1 / rows);
  tex.offset.set(col / cols, 1 - (row + 1) / rows);
}

function SpellSpriteMesh({
  spawn,
  onDone,
}: {
  spawn: SpellSpriteSpawn;
  onDone: () => void;
}) {
  const def = spellSpriteForAnimationId(spawn.spriteId);
  const matRef = useRef<THREE.SpriteMaterial>(null);
  const spriteRef = useRef<THREE.Sprite>(null);
  const elapsed = useRef(0);
  const travel = useRef(0);
  const phase = useRef<"travel" | "impact">("travel");
  const [tex, setTex] = useState<THREE.Texture | null>(null);
  const seqFrames = useRef<THREE.Texture[]>([]);
  const done = useRef(false);
  const { camera } = useThree();

  const scale = def?.worldScale ?? 2;
  const playMode = def?.playMode ?? "burst";
  const facing = def?.facing ?? (playMode === "projectile" ? "travel" : "ground");

  useEffect(() => {
    if (!def) {
      onDone();
      return;
    }
    const loader = new THREE.TextureLoader();
    let cancelled = false;

    const finish = (t: THREE.Texture) => {
      if (cancelled) {
        t.dispose();
        return;
      }
      t.colorSpace = THREE.SRGBColorSpace;
      if (def.type === "sheet") {
        t.wrapS = THREE.ClampToEdgeWrapping;
        t.wrapT = THREE.ClampToEdgeWrapping;
        sheetUv(def, 0, t);
      }
      setTex(t);
    };

    if (def.type === "sequence") {
      const paths = Array.from({ length: def.frameCount }, (_, i) =>
        grudgeAssetUrl(spellSpriteFramePath(def, i)),
      );
      let loaded = 0;
      const frames: THREE.Texture[] = [];
      paths.forEach((url, i) => {
        loader.load(
          url,
          (t) => {
            if (cancelled) {
              t.dispose();
              return;
            }
            t.colorSpace = THREE.SRGBColorSpace;
            frames[i] = t;
            loaded++;
            if (loaded === paths.length) {
              seqFrames.current = frames;
              setTex(frames[0]);
            }
          },
          undefined,
          () => onDone(),
        );
      });
    } else {
      loader.load(
        grudgeAssetUrl(def.basePath),
        finish,
        undefined,
        () => onDone(),
      );
    }

    return () => {
      cancelled = true;
    };
  }, [def, onDone]);

  useEffect(
    () => () => {
      tex?.dispose();
      for (const t of seqFrames.current) t.dispose();
      seqFrames.current = [];
      matRef.current?.dispose();
    },
    [tex],
  );

  const basis = useMemo(() => {
    const normal = spawn.groundNormal.clone().normalize();
    const forward = spawn.dir.clone().normalize();
    if (forward.lengthSq() < 0.01) forward.set(0, 0, 1);
    const right = new THREE.Vector3().crossVectors(normal, forward).normalize();
    if (right.lengthSq() < 0.01) right.set(1, 0, 0);
    const fwd = new THREE.Vector3().crossVectors(right, normal).normalize();
    return { normal, right, fwd };
  }, [spawn]);

  const pos = useMemo(() => spawn.position.clone(), [spawn]);

  useFrame((_, delta) => {
    if (!def || !tex || !matRef.current || !spriteRef.current || done.current) return;
    const dt = Math.min(delta, 0.05);
    elapsed.current += dt;

    const isProjectile = playMode === "projectile";
    const maxDist = def.travelDistance ?? 10;
    const speed = def.travelSpeed ?? 8;

    if (isProjectile && phase.current === "travel") {
      travel.current += speed * dt;
      if (travel.current >= maxDist) {
        if (def.sheetRows && def.sheetRows > 1) {
          phase.current = "impact";
          elapsed.current = 0;
        } else {
          done.current = true;
          onDone();
          return;
        }
      }
    }

    const frameDur = 1 / def.fps;
    const impactFrames = def.sheetRows && def.sheetRows > 1 ? def.frameCount : def.frameCount;
    const activeCount =
      phase.current === "impact" && def.sheetRows && def.sheetRows > 1
        ? impactFrames
        : def.frameCount;
    const activeLoop = isProjectile && phase.current === "travel" ? true : def.loop;
    const total = activeLoop ? Number.POSITIVE_INFINITY : activeCount * frameDur;

    if (!activeLoop && elapsed.current >= total) {
      done.current = true;
      onDone();
      return;
    }

    const frame = activeLoop
      ? Math.floor(elapsed.current / frameDur) % activeCount
      : Math.min(activeCount - 1, Math.floor(elapsed.current / frameDur));

    if (def.type === "sheet" && def.sheetColumns) {
      const row =
        phase.current === "impact" && def.sheetRows && def.sheetRows > 1
          ? 1
          : (def.sheetRow ?? 0);
      sheetUv({ ...def, sheetRow: row }, frame, tex);
    } else if (def.type === "sequence" && seqFrames.current[frame]) {
      matRef.current.map = seqFrames.current[frame];
    }

    const fade = activeLoop
      ? 1
      : Math.min(1, (total - elapsed.current) / Math.max(0.08, frameDur * 2));
    matRef.current.opacity = (def.opacity ?? 1) * fade;

    const nx = spawn.groundNormal.x;
    const ny = spawn.groundNormal.y;
    const nz = spawn.groundNormal.z;
    const baseY = spawn.position.y;

    let px = pos.x;
    let py = pos.y;
    let pz = pos.z;

    if (isProjectile) {
      px += spawn.dir.x * travel.current;
      pz += spawn.dir.z * travel.current;
      py = slideOnGround(px, pz, baseY, nx, ny, nz, 0.55 * scale * 0.2);
    } else if (playMode === "ground" || playMode === "aura") {
      py = slideOnGround(px, pz, baseY, nx, ny, nz, 0.08);
    } else {
      py = baseY + 0.55 * scale * 0.25;
    }

    spriteRef.current.position.set(px, py, pz);

    const grow =
      playMode === "ground"
        ? 0.65 + Math.min(1, elapsed.current / Math.max(0.35, total * 0.5)) * 0.55
        : 1;
    spriteRef.current.scale.set(scale * grow, scale * 1.1 * grow, 1);

    if (facing === "camera") {
      spriteRef.current.quaternion.copy(camera.quaternion);
    } else if (facing === "travel") {
      const m = new THREE.Matrix4();
      m.lookAt(
        new THREE.Vector3(0, 0, 0),
        basis.fwd,
        basis.normal,
      );
      spriteRef.current.quaternion.setFromRotationMatrix(m);
    } else {
      const m = new THREE.Matrix4();
      m.makeBasis(basis.right, basis.normal, basis.fwd);
      spriteRef.current.quaternion.setFromRotationMatrix(m);
    }
  });

  if (!def || !tex) return null;

  return (
    <sprite ref={spriteRef} position={spawn.position.toArray()}>
      <spriteMaterial
        ref={matRef}
        map={tex}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        opacity={def.opacity ?? 1}
      />
    </sprite>
  );
}

export function SpellSpriteBurst({
  spawn,
  onDone,
}: {
  spawn: SpellSpriteSpawn;
  onDone: () => void;
}) {
  return <SpellSpriteMesh spawn={spawn} onDone={onDone} />;
}