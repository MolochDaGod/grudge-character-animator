import type { Server as HttpServer } from "node:http";
import { randomUUID } from "node:crypto";
import { WebSocketServer, type WebSocket } from "ws";
import {
  MP_DEFAULT_TICK_HZ,
  mpClientMessageSchema,
  mpServerMessageSchema,
} from "@workspace/game-content";
import { logger } from "../lib/logger";

interface ClientState {
  id: string;
  ws: WebSocket;
  x: number;
  z: number;
}

const clients = new Map<string, ClientState>();
let tick = 0;
let tickTimer: ReturnType<typeof setInterval> | null = null;

function sendJson(ws: WebSocket, payload: unknown): void {
  if (ws.readyState !== ws.OPEN) return;
  const parsed = mpServerMessageSchema.safeParse(payload);
  if (!parsed.success) return;
  ws.send(JSON.stringify(parsed.data));
}

function broadcastSnapshot(): void {
  tick += 1;
  const entities = [...clients.values()].map((c) => ({
    id: c.id,
    x: c.x,
    y: 0,
    z: c.z,
    yaw: 0,
  }));

  const snapshot = {
    type: "snapshot" as const,
    tick,
    entities,
  };

  for (const client of clients.values()) {
    sendJson(client.ws, snapshot);
  }
}

function ensureTickLoop(): void {
  if (tickTimer) return;
  const intervalMs = Math.round(1000 / MP_DEFAULT_TICK_HZ);
  tickTimer = setInterval(broadcastSnapshot, intervalMs);
}

function stopTickLoopIfEmpty(): void {
  if (clients.size > 0 || !tickTimer) return;
  clearInterval(tickTimer);
  tickTimer = null;
}

function handleMessage(client: ClientState, raw: string): void {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return;
  }

  const msg = mpClientMessageSchema.safeParse(parsed);
  if (!msg.success) return;

  switch (msg.data.type) {
    case "hello":
      sendJson(client.ws, {
        type: "welcome",
        clientId: client.id,
        tickHz: MP_DEFAULT_TICK_HZ,
      });
      break;
    case "move": {
      // Server-authoritative stub: accept intent, integrate naïvely for now.
      client.x += msg.data.dx * 0.1;
      client.z += msg.data.dz * 0.1;
      break;
    }
  }
}

function attachClient(ws: WebSocket): void {
  const id = randomUUID();
  const state: ClientState = { id, ws, x: 0, z: 0 };
  clients.set(id, state);
  ensureTickLoop();

  ws.on("message", (data) => {
    const raw = typeof data === "string" ? data : data.toString("utf8");
    handleMessage(state, raw);
  });

  ws.on("close", () => {
    clients.delete(id);
    stopTickLoopIfEmpty();
  });

  sendJson(ws, {
    type: "welcome",
    clientId: id,
    tickHz: MP_DEFAULT_TICK_HZ,
  });
}

/**
 * Mount a WebSocket server on the shared HTTP server at `/api/ws`.
 * First slice: room broadcast + move intents + fixed-tick snapshots.
 */
export function attachWebSocketServer(server: HttpServer): WebSocketServer {
  const wss = new WebSocketServer({ server, path: "/api/ws" });

  wss.on("connection", (ws) => {
    attachClient(ws);
  });

  wss.on("error", (err) => {
    logger.error({ err }, "WebSocket server error");
  });

  logger.info({ path: "/api/ws", tickHz: MP_DEFAULT_TICK_HZ }, "Realtime server ready");
  return wss;
}