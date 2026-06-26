---
name: grudge-multiplayer
description: GRUDGE networking / multiplayer foundation — how to add real-time multiplayer to the 3D world using the shared Express api-server, recommended transport/architecture, and where state and codecs already live. Use when starting the 'web-multiplayer' slice, adding a websocket/realtime server, syncing player state in /game/world, or designing server-authoritative gameplay. No multiplayer exists yet; this is the plan of record.
---

# GRUDGE Multiplayer (foundation)

There is **no multiplayer code yet** — this skill is the plan of record so the first slice
is built consistently with the existing architecture. Search before assuming: if
`socket.io` / `ws` / `peerjs` now appear in the repo, this skill is stale — update it.

## Where it goes

- **Server:** the shared `artifacts/api-server` (Express 5, `src/app.ts`, port 8080,
  paths `/api`). Add the realtime server here — do NOT spin up a new artifact for it.
  Leaf artifacts can't import each other, so all shared types/codecs come from
  `@workspace/game-content`.
- **Client:** `artifacts/grudge-game/src/pages/world/` — `worldStore.ts` already holds the
  frame-loop singletons (`playerPos`, `moveInput`, `camState`). Network state should feed
  these same singletons so rendering stays unchanged.

## Recommended architecture

- **Transport:** WebSockets (`ws` on the Express server; native `WebSocket` on the client).
  Use socket.io only if you need rooms/reconnection sugar and accept the overhead.
- **Authority:** server-authoritative for anything that matters (position validation,
  combat, harvest). Clients send intents (move/attack), server simulates and broadcasts
  snapshots. Never trust client-reported positions.
- **State sync:** fixed-tick snapshots (e.g. 10-20 Hz) of nearby entities; client
  interpolates between snapshots and dead-reckons the local player. Keep the per-tick
  payload small (quantize positions; send deltas).
- **Identity:** reuse the existing deterministic ID system from
  `@workspace/game-content/ids.ts` (`grudgeId`, `generateGrudgeUUID`) and the portable
  spec codecs (`EntitySpec` / `decodeSpawnCode` `GRDG1.`, `NpcSpec` / `decodeNpcCode`
  `GRDGN1.`). Spawn a remote player/NPC by decoding its code into a spec, then building the
  character via `@workspace/character-kit` exactly like the local player.

## Contract-first

This monorepo is OpenAPI-first for REST (`lib/api-spec/openapi.yaml` →
`pnpm --filter @workspace/api-spec run codegen`). Use that for lobby/matchmaking/save REST
endpoints. For the realtime channel, define message types as shared Zod schemas in a lib
(e.g. extend `@workspace/game-content`) so client and server validate the same shapes —
do not hand-roll untyped JSON.

## Persistence

- Hero/save data already has a foundation: `lib/grudge-d1` (D1 Drizzle schema:
  heroes/player_saves/inventory/faction_state/missions) + `cloudflare/grudge-worker` read
  API. Multiplayer session/world state can build on these; the user runs `wrangler` with
  their own creds (we write code/config only).

## First slice checklist

1. Add `ws` to `api-server` deps; mount a WebSocket server alongside Express in `src/app.ts`.
2. Define message schemas (Zod) in a shared lib; generate/export types for both sides.
3. Server: authoritative loop — accept intents, simulate, broadcast snapshots at fixed tick.
4. Client: connect in `worldStore.ts`; apply remote snapshots into the singletons; spawn
   remote characters via `character-kit` from decoded specs.
5. Interpolate remotes, dead-reckon local; reconcile on snapshot.
6. Test with two browser sessions against the same `/api` server through the proxy.
