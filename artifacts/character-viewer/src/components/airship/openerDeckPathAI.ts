/**
 * Mesh-anchor deck path AI for opener-scene (stairs / wheel / cannon / chest).
 * Replaces UV DeckCrewAI + abstract DECK_LOCATIONS for FloatingIslandsCinema.
 */
import * as THREE from "three";
import {
  type DeckPathNodeId,
  type OpenerDeckAnchors,
  pathOnDeck,
  clampToOpenerShip,
  sampleShipDeckY,
} from "./openerDeckMeshSsot";

export type OpenerCrewAnim = "idle" | "walk";

export interface OpenerCrewAgent {
  slotIndex: number;
  position: THREE.Vector3;
  yaw: number;
  path: DeckPathNodeId[];
  pathIndex: number;
  current: DeckPathNodeId;
  home: DeckPathNodeId;
  goal: DeckPathNodeId | null;
  waitLeft: number;
  anim: OpenerCrewAnim;
  walkSpeed: number;
  seed: number;
  locked: boolean;
}

function rand(seed: number, t: number): number {
  const x = Math.sin(seed * 12.9898 + t * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function createOpenerCrewAgent(
  slotIndex: number,
  home: DeckPathNodeId,
  anchors: OpenerDeckAnchors,
  walkSpeed = 1.15,
): OpenerCrewAgent {
  const feet = anchors.nodes.get(home)?.feet ?? anchors.slotFeet[slotIndex]!;
  return {
    slotIndex,
    position: feet.clone(),
    yaw: 0,
    path: [],
    pathIndex: 0,
    current: home,
    home,
    goal: null,
    waitLeft: 0.8 + slotIndex * 0.35,
    anim: "idle",
    walkSpeed,
    seed: 11 + slotIndex * 29,
    locked: false,
  };
}

function pickPatrolGoal(
  agent: OpenerCrewAgent,
  anchors: OpenerDeckAnchors,
  now: number,
): DeckPathNodeId {
  const reach = (id: DeckPathNodeId) => id !== agent.current && pathOnDeck(anchors.nodes, agent.current, id)[0] === agent.current;
  const ids = [...anchors.nodes.keys()].filter(reach);
  if (!ids.length) return agent.home;
  // Prefer iconic props over pure UV fill-ins
  const prefer: DeckPathNodeId[] = [
    "chest",
    "cannon",
    "cannon_alt",
    "wheel",
    "stairs_base",
    "stairs_top",
    "bow",
    "stern",
  ].filter((id) => anchors.nodes.has(id as DeckPathNodeId) && reach(id as DeckPathNodeId)) as DeckPathNodeId[];
  const pool = prefer.length ? prefer : ids;
  // From home: leave to a neighbor prop; else return home sometimes
  if (agent.current === agent.home && rand(agent.seed, now) < 0.7) {
    return pool[Math.floor(rand(agent.seed, now + 1) * pool.length)]!;
  }
  if (rand(agent.seed, now + 2) < 0.45) return agent.home;
  return pool[Math.floor(rand(agent.seed, now + 3) * pool.length)]!;
}

export function updateOpenerCrewAgent(
  agent: OpenerCrewAgent,
  anchors: OpenerDeckAnchors,
  dt: number,
  now: number,
  raycaster: THREE.Raycaster,
): void {
  if (agent.locked) {
    agent.anim = "idle";
    return;
  }

  if (agent.waitLeft > 0) {
    agent.waitLeft -= dt;
    agent.anim = "idle";
    if (agent.waitLeft > 0) return;
    // start new patrol leg
    const dest = pickPatrolGoal(agent, anchors, now);
    agent.goal = dest;
    agent.path = pathOnDeck(anchors.nodes, agent.current, dest);
    if (agent.path[0] === agent.current) agent.path = agent.path.slice(1);
    agent.pathIndex = 0;
    agent.anim = agent.path.length ? "walk" : "idle";
    if (!agent.path.length) {
      agent.waitLeft = 1.2 + rand(agent.seed, now) * 2;
    }
    return;
  }

  if (!agent.goal || !agent.path.length) {
    agent.waitLeft = 0.5;
    return;
  }

  const nextId = agent.path[agent.pathIndex];
  if (!nextId) {
    agent.current = agent.goal;
    agent.goal = null;
    agent.path = [];
    agent.waitLeft = 1.5 + rand(agent.seed, now) * 2.5;
    agent.anim = "idle";
    return;
  }

  const target = anchors.nodes.get(nextId)?.feet;
  if (!target) {
    agent.pathIndex += 1;
    return;
  }

  const dx = target.x - agent.position.x;
  const dz = target.z - agent.position.z;
  const dist = Math.hypot(dx, dz);
  agent.anim = "walk";
  const arrive = 0.42;
  if (dist < arrive) {
    agent.position.copy(target);
    agent.current = nextId;
    agent.pathIndex += 1;
    if (agent.pathIndex >= agent.path.length) {
      agent.goal = null;
      agent.path = [];
      agent.waitLeft = 1.2 + rand(agent.seed, now) * 2.2;
      agent.anim = "idle";
    }
    return;
  }

  const step = Math.min(agent.walkSpeed * dt, dist);
  let nx = agent.position.x + (dx / dist) * step;
  let nz = agent.position.z + (dz / dist) * step;
  const c = clampToOpenerShip(nx, nz, anchors.shipBox, 0.92);
  nx = c.x;
  nz = c.z;
  // Raycast hull only when possible — stairs/props as ray target cause Y flicker
  const groundObj = anchors.meshes?.get?.("hull") ?? anchors.ship;
  const yRaw = sampleShipDeckY(
    raycaster,
    groundObj,
    nx,
    nz,
    agent.position.y,
    anchors.deckY,
    { smooth: true, maxStep: 0.55 },
  );
  // Exponential smooth Y (visual shake fix) — XZ stays exact for path follow
  // Snap hard if still far from deck (spawn lag / first frames after load)
  const ySmooth =
    Math.abs(yRaw - agent.position.y) > 1.2
      ? yRaw
      : agent.position.y + (yRaw - agent.position.y) * Math.min(1, dt * 14);
  agent.position.set(nx, ySmooth, nz);
  // Graphical identity for debug / multiplayer hooks
  (agent as OpenerCrewAgent & { worldUuid?: string }).worldUuid =
    (agent as OpenerCrewAgent & { worldUuid?: string }).worldUuid ||
    THREE.MathUtils.generateUUID();
  // Smooth yaw (no 180° snap each frame)
  const targetYaw = Math.atan2(dx, dz);
  let dyaw = targetYaw - agent.yaw;
  while (dyaw > Math.PI) dyaw -= Math.PI * 2;
  while (dyaw < -Math.PI) dyaw += Math.PI * 2;
  agent.yaw += dyaw * Math.min(1, dt * 10);
}

/** First path: muster → slot home */
export function startPathToHome(
  agent: OpenerCrewAgent,
  anchors: OpenerDeckAnchors,
  from: DeckPathNodeId = "muster",
): void {
  agent.current = from;
  agent.goal = agent.home;
  agent.path = pathOnDeck(anchors.nodes, from, agent.home);
  if (agent.path[0] === from) agent.path = agent.path.slice(1);
  agent.pathIndex = 0;
  agent.waitLeft = 0;
  agent.anim = agent.path.length ? "walk" : "idle";
  const start = anchors.nodes.get(from)?.feet ?? anchors.slotFeet[agent.slotIndex]!;
  agent.position.copy(start);
}
