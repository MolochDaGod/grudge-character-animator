import http from "node:http";
import app from "./app";
import { logger } from "./lib/logger";
import { seedCharacterBase } from "./lib/seed";
import { attachWebSocketServer } from "./realtime/ws";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

const server = http.createServer(app);
attachWebSocketServer(server);

server.on("error", (err) => {
  logger.error({ err }, "Error listening on port");
  process.exit(1);
});

server.listen(port, () => {
  logger.info({ port }, "Server listening");

  // Idempotent seed of the character base store (roster + presets). Failure
  // here must not crash the server — overrides/saves endpoints still work, and
  // the read endpoints simply return whatever has been seeded so far.
  seedCharacterBase(logger).catch((err) => {
    logger.error({ err }, "Failed to seed character base store");
  });
});