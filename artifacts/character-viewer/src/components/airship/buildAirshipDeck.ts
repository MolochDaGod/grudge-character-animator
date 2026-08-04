/**
 * Visible pirate airship deck mesh for Foundry cinema.
 * SI metres — wood hull, rails, masts, cannons, helm — not pedestals.
 */
import * as THREE from "three";
import { DECK_HALF_W, DECK_Y, CROW_Y } from "./deck/DeckLocations";
import { buildHelmWheel } from "./deck/DeckPhysics";

const wood = () =>
  new THREE.MeshStandardMaterial({
    color: 0x5c3d24,
    roughness: 0.88,
    metalness: 0.04,
  });
const woodDark = () =>
  new THREE.MeshStandardMaterial({
    color: 0x3a2618,
    roughness: 0.92,
    metalness: 0.05,
  });
const metal = () =>
  new THREE.MeshStandardMaterial({
    color: 0x4a4a52,
    roughness: 0.45,
    metalness: 0.75,
  });
const canvasSail = () =>
  new THREE.MeshStandardMaterial({
    color: 0xd4c4a0,
    roughness: 0.95,
    metalness: 0,
    side: THREE.DoubleSide,
  });

function box(
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/** Full visible ship deck for cinema */
export function buildVisibleAirship(): THREE.Group {
  const root = new THREE.Group();
  root.name = "TheGrudgeAirship";

  const w = wood();
  const wd = woodDark();
  const mt = metal();

  // Main hull deck
  const deck = box(DECK_HALF_W * 2.2, 0.18, 3.6, w, 0, DECK_Y - 0.02, -0.15);
  root.add(deck);

  // Hull sides
  root.add(box(DECK_HALF_W * 2.15, 1.1, 0.18, wd, 0, 0.4, -1.85));
  root.add(box(DECK_HALF_W * 2.15, 1.1, 0.18, wd, 0, 0.4, 1.55));
  // Bow / stern
  root.add(box(0.35, 1.2, 3.4, wd, DECK_HALF_W + 0.1, 0.45, -0.15));
  root.add(box(0.45, 1.4, 3.2, wd, -DECK_HALF_W - 0.15, 0.55, -0.15));

  // Plank lines (visual)
  for (let i = -5; i <= 5; i++) {
    const p = box(DECK_HALF_W * 2.05, 0.02, 0.08, wd, 0, DECK_Y + 0.08, i * 0.28);
    p.material = new THREE.MeshStandardMaterial({
      color: 0x4a3018,
      roughness: 0.9,
    });
    root.add(p);
  }

  // Rails
  for (const z of [-1.55, 1.25]) {
    for (let x = -DECK_HALF_W + 0.3; x <= DECK_HALF_W - 0.3; x += 0.9) {
      root.add(box(0.08, 0.85, 0.08, w, x, 0.5, z));
    }
    root.add(box(DECK_HALF_W * 2, 0.06, 0.06, w, 0, 0.92, z));
  }

  // Main mast + yard
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 7.5, 10), w);
  mast.position.set(0.3, 3.7, -0.2);
  mast.castShadow = true;
  root.add(mast);
  root.add(box(5.5, 0.1, 0.12, w, 0.3, 5.8, -0.2));
  // Sail
  const sail = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 3.2), canvasSail());
  sail.position.set(0.3, 4.2, -0.35);
  sail.castShadow = true;
  root.add(sail);

  // Foremast
  const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 4.5, 8), w);
  fore.position.set(3.2, 2.3, -0.15);
  fore.castShadow = true;
  root.add(fore);

  // Crow nest
  const crow = box(1.2, 0.15, 1.1, w, 3.85, CROW_Y, 0);
  root.add(crow);
  root.add(box(1.15, 0.55, 0.08, wd, 3.85, CROW_Y + 0.35, 0.5));
  root.add(box(1.15, 0.55, 0.08, wd, 3.85, CROW_Y + 0.35, -0.5));

  // Stairs
  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    root.add(
      box(
        0.55,
        0.08,
        1.0,
        w,
        2.0 + t * 1.9,
        0.05 + t * CROW_Y,
        -0.15,
      ),
    );
  }

  // Cannons (main battery + fore)
  for (const x of [-1.5, 1.2]) {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 1.4, 10), mt);
    barrel.rotation.z = Math.PI / 2;
    barrel.position.set(x, 0.45, 0.85);
    barrel.castShadow = true;
    root.add(barrel);
    root.add(box(0.5, 0.35, 0.55, wd, x, 0.25, 0.75));
  }

  // Helm pedestal + wheel
  root.add(box(1.1, 0.4, 1.0, wd, -3.6, 0.2, 0.35));
  const wheel = buildHelmWheel();
  wheel.position.set(-3.6, 1.05, 0.35);
  wheel.scale.setScalar(1.15);
  root.add(wheel);

  // Rigging ropes (simple lines as thin cylinders)
  for (const sx of [-1.5, 1.5]) {
    const rope = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, 5.5, 4),
      new THREE.MeshStandardMaterial({ color: 0x8a7a60, roughness: 1 }),
    );
    rope.position.set(sx, 2.8, -0.2);
    rope.rotation.z = sx > 0 ? 0.25 : -0.25;
    root.add(rope);
  }

  // Gold selection markers base plates (work stations)
  const gold = new THREE.MeshBasicMaterial({
    color: 0xd4a017,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  for (const [x, z] of [
    [-3.6, 0.35],
    [-1.5, 0.15],
    [1.2, 0.2],
    [3.8, 0.05],
  ] as const) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.48, 28), gold);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.12, z);
    root.add(ring);
  }

  // Hull underside shadow volume
  const belly = new THREE.Mesh(
    new THREE.BoxGeometry(DECK_HALF_W * 2, 1.4, 2.8),
    new THREE.MeshStandardMaterial({ color: 0x2a1a10, roughness: 0.95 }),
  );
  belly.position.set(0, -0.75, -0.1);
  belly.castShadow = true;
  root.add(belly);

  return root;
}

/** Soft volumetric clouds / fog volume for depth */
export function buildSkyAccent(): THREE.Group {
  const g = new THREE.Group();
  const cloudMat = new THREE.MeshBasicMaterial({
    color: 0xffe8c8,
    transparent: true,
    opacity: 0.08,
    depthWrite: false,
  });
  for (let i = 0; i < 8; i++) {
    const c = new THREE.Mesh(new THREE.SphereGeometry(2 + Math.random() * 3, 8, 6), cloudMat);
    c.position.set(
      (Math.random() - 0.5) * 40,
      6 + Math.random() * 8,
      -15 - Math.random() * 20,
    );
    c.scale.set(1.5, 0.4, 1);
    g.add(c);
  }
  return g;
}
