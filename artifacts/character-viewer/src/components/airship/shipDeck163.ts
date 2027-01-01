/**
 * The airship in the Warlords scene file (scene 7, warlords_era_scene.glb).
 *
 * The ship's hull is the mesh Object_163_1. The older deck finder (openerDeckMeshSsot.ts) looks for Object_4 and Object_6,
 * which in this file are parts of a figure on the beach, so heroes were placed hundreds of metres away from the ship.
 *
 * Hero spots are the four the scene's author placed (project 6, also used by grudgewarlords.com/combat in
 * client/public/models/airship-zone/scene-camera.json). The pirates stand where the file has them.
 */
import * as THREE from "three";
import type { DeckPathNode, DeckPathNodeId, OpenerDeckAnchors } from "./openerDeckMeshSsot";
import { HERO_HEIGHT_M } from "./openerDeckMeshSsot";

const HULL = "Object_163_1";
/** How tall the file's own pirates stand on the ship, in the file's units. It sets the scale: they are people too. */
const AUTHOR_PERSON = 0.62;
const HERO_SPOTS: [number, number, number][] = [
  [-1.262, 32.73, -13.964],
  [-0.583, 32.73, -13.564],
  [0.062, 32.73, -13.964],
  [0.193, 32.73, -14.844],
];
const PIRATES = { wheel: /^johnwayne/i, bow: /^scourge/i, midship: /^racalvin/i } as const;

type Spots = Record<keyof typeof PIRATES, THREE.Vector3 | null>;
const KEY = "warlordsPirateSpots";

export const hasShip163 = (root: THREE.Object3D): boolean => !!root.getObjectByName(HULL);

/** Scales the scene so people are 1.8 m and puts the heroes' spot at the origin. Call once, before anything is measured. */
export function fitShip163(root: THREE.Object3D): { siScale: number; stairsHeightM: number; method: string } {
  root.updateMatrixWorld(true);
  const spots = { wheel: null, bow: null, midship: null } as Spots;
  const drop: THREE.Object3D[] = [];
  root.traverse((o) => {
    for (const id of Object.keys(PIRATES) as (keyof typeof PIRATES)[]) {
      // The file's pirates only mark where to stand. The page loads its own, which can talk and walk.
      if (!spots[id] && PIRATES[id].test(o.name) && /idle/i.test(o.name)) {
        spots[id] = root.worldToLocal(o.getWorldPosition(new THREE.Vector3()));
        drop.push(o);
      }
    }
  });
  // The file holds the islands twice, one copy exactly inside the other. One is enough.
  const copy = root.children.find((o) => /^scene_?\(?7/i.test(o.name));
  for (const o of copy?.children ?? []) if (/^(isola|interdimensional)/i.test(o.name)) drop.push(o);
  for (const o of drop) o.removeFromParent();

  const siScale = HERO_HEIGHT_M / AUTHOR_PERSON;
  root.scale.multiplyScalar(siScale);
  root.updateMatrixWorld(true);
  const mid = HERO_SPOTS.reduce((a, s) => a.add(new THREE.Vector3(...s)), new THREE.Vector3()).divideScalar(HERO_SPOTS.length);
  const at = root.localToWorld(mid);
  const hull = new THREE.Box3().setFromObject(root.getObjectByName(HULL)!);
  root.position.sub(new THREE.Vector3(at.x, hull.min.y, at.z));
  root.updateMatrixWorld(true);
  root.userData[KEY] = spots;
  return { siScale, stairsHeightM: 0, method: "ship163" };
}

/** Feet on the hull nearest to where the author put them. */
function onHull(hull: THREE.Object3D, p: THREE.Vector3): THREE.Vector3 {
  const ray = new THREE.Raycaster(new THREE.Vector3(p.x, p.y + 1.2, p.z), new THREE.Vector3(0, -1, 0), 0, 4);
  const hit = ray.intersectObject(hull, true)[0];
  return new THREE.Vector3(p.x, hit ? hit.point.y + 0.02 : p.y, p.z);
}

export function buildShip163Anchors(root: THREE.Object3D): OpenerDeckAnchors {
  const hull = root.getObjectByName(HULL)!;
  const shipBox = new THREE.Box3().setFromObject(hull);
  const spots = (root.userData[KEY] || {}) as Partial<Spots>;
  const homes: DeckPathNodeId[] = ["chest", "cannon", "stairs_base", "stairs_top"];
  const feet = HERO_SPOTS.map((s) => onHull(hull, root.localToWorld(new THREE.Vector3(...s))));
  const nodes = new Map<DeckPathNodeId, DeckPathNode>();
  const add = (id: DeckPathNodeId, at: THREE.Vector3, links: DeckPathNodeId[]) =>
    nodes.set(id, { id, label: id, feet: at, links });
  // Heroes walk between their own four spots. The pirates' posts are on other decks, so nothing leads there.
  feet.forEach((f, i) => add(homes[i]!, f, ["muster", ...homes.filter((_, k) => Math.abs(k - i) === 1)]));
  const mid = feet.reduce((a, f) => a.add(f), new THREE.Vector3()).divideScalar(feet.length);
  add("muster", onHull(hull, mid.clone()), [...homes]);
  for (const id of Object.keys(PIRATES) as (keyof Spots)[]) {
    const p = spots[id];
    add(id, p ? root.localToWorld(p.clone()) : mid.clone(), []);
  }
  const size = shipBox.getSize(new THREE.Vector3());
  return {
    meshes: new Map([["hull", hull]]),
    boxes: new Map([["hull", shipBox.clone()]]),
    siScale: 1,
    stairsHeightM: 0,
    hullLoaM: Math.max(size.x, size.z),
    deckY: mid.y,
    nodes,
    slotHomes: homes,
    slotFeet: feet.map((f) => f.clone()),
    ship: hull,
    shipBox,
    identified: [{ id: "hull", name: HULL, role: "Airship hull", size }],
  };
}
