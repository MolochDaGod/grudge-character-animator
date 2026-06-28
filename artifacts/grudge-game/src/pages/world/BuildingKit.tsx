import { useEffect, useState } from "react";
import { RigidBody } from "@react-three/rapier";
import type * as THREE from "three";
import { instantiateKitPiece, type KitPieceId } from "./kitPieceLoader";
import {
  registerLadder,
  registerSwim,
  unregisterLadder,
  unregisterSwim,
  type LadderVolume,
  type SwimVolume,
} from "./worldStore";

// Modular building kit layout for /world. Replaces the old primitive-box cave +
// arch structures with the supplied 1×1×1 GLB modules, scaled up to TILE units.
// Every solid piece gets a trimesh collider derived from its own geometry, so
// collision matches the rendered mesh exactly (doorways/openings included). Water
// is non-solid; ladders are non-solid but register a climb volume.

const TILE = 4; // world units per kit module (walls ~4 tall)

// ── Placement primitives ─────────────────────────────────────────────────────

interface Placement {
  id: KitPieceId;
  pos: [number, number, number];
  rotY?: number;
}

// A solid kit piece: cloned, kit-material'd, wrapped in a fixed trimesh body.
function SolidPiece({ id, pos, rotY = 0 }: Placement) {
  const obj = useKitObject(id);
  if (!obj) return null;
  return (
    <RigidBody type="fixed" colliders="trimesh" position={pos} rotation={[0, rotY, 0]}>
      <group scale={TILE}>
        <primitive object={obj} />
      </group>
    </RigidBody>
  );
}

// A decorative (non-colliding) kit piece — e.g. water.
function DecorPiece({ id, pos, rotY = 0 }: Placement) {
  const obj = useKitObject(id);
  if (!obj) return null;
  return (
    <group position={pos} rotation={[0, rotY, 0]} scale={TILE}>
      <primitive object={obj} />
    </group>
  );
}

// Water: decorative surface plus a swim volume so characters play swim locomotion.
function WaterPiece({ id, pos, rotY = 0 }: Placement) {
  const obj = useKitObject(id);
  useEffect(() => {
    const [x, y, z] = pos;
    const half = TILE * 0.48;
    const vol: SwimVolume = {
      minX: x - half,
      maxX: x + half,
      minY: y - 0.2,
      maxY: y + TILE * 0.55,
      minZ: z - half,
      maxZ: z + half,
    };
    registerSwim(vol);
    return () => unregisterSwim(vol);
  }, [pos, rotY]);
  if (!obj) return null;
  return (
    <group position={pos} rotation={[0, rotY, 0]} scale={TILE}>
      <primitive object={obj} />
    </group>
  );
}

// A ladder: rendered non-solid (so the player can step into the rungs) plus a
// registered climb volume spanning its footprint from the ground to just above
// its top, so GameCharacter drives the vertical climb.
function LadderPiece({ id, pos, rotY = 0 }: Placement) {
  const obj = useKitObject(id);
  useEffect(() => {
    const [x, y, z] = pos;
    const half = TILE * 0.6;
    const vol: LadderVolume = {
      minX: x - half,
      maxX: x + half,
      minY: y,
      maxY: y + TILE * 1.15,
      minZ: z - half,
      maxZ: z + half,
    };
    registerLadder(vol);
    return () => unregisterLadder(vol);
  }, [pos, rotY]);
  if (!obj) return null;
  return (
    <group position={pos} rotation={[0, rotY, 0]} scale={TILE}>
      <primitive object={obj} />
    </group>
  );
}

// Load + clone + material a kit piece once it resolves (async). The clone shares
// the module-cached geometry/materials; R3F removes the primitive on unmount
// WITHOUT disposing, so the shared cache stays intact for other placements.
function useKitObject(id: KitPieceId): THREE.Group | null {
  const [obj, setObj] = useState<THREE.Group | null>(null);
  useEffect(() => {
    let alive = true;
    instantiateKitPiece(id)
      .then((g) => {
        if (alive) setObj(g);
      })
      .catch((err) => console.error(`[world] kit piece "${id}" failed to load`, err));
    return () => {
      alive = false;
    };
  }, [id]);
  return obj;
}

// ── Layout ───────────────────────────────────────────────────────────────────

const HALF_PI = Math.PI / 2;

// Build the central keep: 3×3 interior floor, a 5×5 perimeter wall ring with a
// front doorway, a small porch roof, and a back balcony reached by a ladder.
function buildKeep(cx: number, cz: number): {
  solids: Placement[];
  decor: Placement[];
  ladders: Placement[];
} {
  const solids: Placement[] = [];
  const cell = (gx: number, gz: number): [number, number] => [cx + gx * TILE, cz + gz * TILE];
  const at = (gx: number, gz: number, y = 0): [number, number, number] => {
    const [x, z] = cell(gx, gz);
    return [x, y, z];
  };

  // 3×3 interior floor.
  for (let gx = -1; gx <= 1; gx++) {
    for (let gz = -1; gz <= 1; gz++) solids.push({ id: "floor", pos: at(gx, gz) });
  }

  // Perimeter walls. Side walls rotated 90° so the panel closes the side edge
  // whether the module is a full block or a single-faced panel.
  for (let gx = -2; gx <= 2; gx++) solids.push({ id: "wall", pos: at(gx, -2) }); // back row
  for (let gx = -2; gx <= 2; gx++) {
    if (gx === 0) solids.push({ id: "wall-door", pos: at(gx, 2) }); // front doorway
    else solids.push({ id: "wall", pos: at(gx, 2) });
  }
  for (let gz = -1; gz <= 1; gz++) {
    solids.push({ id: "wall", pos: at(-2, gz), rotY: HALF_PI });
    solids.push({ id: "wall", pos: at(2, gz), rotY: HALF_PI });
  }

  // Porch roof over the front door (sits on the wall tops at y = TILE).
  solids.push({ id: "roof-corner", pos: at(-1, 2, TILE), rotY: 0 });
  solids.push({ id: "roof-edge", pos: at(0, 2, TILE), rotY: 0 });
  solids.push({ id: "roof-corner", pos: at(1, 2, TILE), rotY: HALF_PI });
  solids.push({ id: "roof", pos: at(0, 1, TILE) });

  // Back balcony on the wall top + a low railing behind it.
  solids.push({ id: "wood-floor-half", pos: at(-1, -2, TILE) });
  solids.push({ id: "wood-floor-half", pos: at(1, -2, TILE) });
  solids.push({ id: "wall-low", pos: at(0, -2, TILE) });

  // Ladder against the outer back wall, climbing to the balcony.
  const [lx, , lz] = at(0, -2, 0);
  const ladders: Placement[] = [{ id: "ladder", pos: [lx, 0, lz - TILE * 0.45] }];

  return { solids, decor: [], ladders };
}

const keep = buildKeep(0, -16);

// Fortified outer gate (where the old central arch stood).
const GATE: Placement[] = [
  { id: "wall-fortified-gate", pos: [0, 0, -6] },
  { id: "wall-fortified-half", pos: [-TILE, 0, -6] },
  { id: "wall-fortified-half", pos: [TILE, 0, -6] },
  { id: "wall-fortified-door", pos: [-2 * TILE, 0, -6] },
  { id: "wall", pos: [2 * TILE, 0, -6] },
];

// Timber-frame structure (left).
const FRAME: Placement[] = [
  { id: "structure-pole", pos: [-18, 0, -11] },
  { id: "structure-pole", pos: [-14, 0, -11] },
  { id: "structure-pole", pos: [-18, 0, -7] },
  { id: "structure-pole", pos: [-14, 0, -7] },
  { id: "structure-wall", pos: [-16, 0, -11] },
  { id: "structure-wall-cross", pos: [-16, 0, -7] },
];

// Stairs/steps showcase + a small deck and fence (right). Both ramps face the
// spawn (+z) so the player walks up them; floor-steps climbs in its +z, so a 180°
// turn makes them rise away from the approach.
const STAIRS: Placement[] = [
  { id: "floor-stairs", pos: [16, 0, -10], rotY: Math.PI },
  { id: "floor-steps", pos: [20, 0, -10], rotY: Math.PI },
  { id: "wood-floor-half", pos: [16, 0, -14] },
  { id: "wall-detail", pos: [24, 0, -10] },
  { id: "wall-low", pos: [16, 0, -6] },
  { id: "wall-low", pos: [20, 0, -6] },
];

// Stepping path from spawn toward the gate/keep.
const PATH: Placement[] = [
  { id: "floor-flat", pos: [0, 0, -2] },
  { id: "floor-flat", pos: [0, 0, -10] },
];

// Water pool (right-front) — non-solid; the ground collider keeps the player up.
const WATER: Placement[] = [
  { id: "water", pos: [8, 0, -2] },
  { id: "water", pos: [12, 0, -2] },
  { id: "water", pos: [8, 0, 2] },
  { id: "water", pos: [12, 0, 2] },
];

const SOLIDS: Placement[] = [...keep.solids, ...GATE, ...FRAME, ...STAIRS, ...PATH];
const LADDERS: Placement[] = [...keep.ladders];

export function BuildingKit() {
  return (
    <>
      {SOLIDS.map((p, i) => (
        <SolidPiece key={`s${i}`} {...p} />
      ))}
      {LADDERS.map((p, i) => (
        <LadderPiece key={`l${i}`} {...p} />
      ))}
      {WATER.map((p, i) => (
        <WaterPiece key={`w${i}`} {...p} />
      ))}
    </>
  );
}
