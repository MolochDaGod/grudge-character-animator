// GRUDGE hero read API (Cloudflare Worker, D1 + R2).
//
// Routes:
//   GET  /api/heroes      list the seeded hero catalog (summary rows)
//   GET  /api/hero/:id    one hero with its full NpcSpec
//   POST /api/spawn       decode a portable code -> normalized spec
//                         body: { "code": "GRDGN1...." | "GRDG1...." }
//   POST /api/ai          in-world /world assistant: chat -> grounded proposals
//                         body: { "message": "...", "gid"?: "...", "context"?: {…} }
//
// The schema is owned by @workspace/grudge-d1; all spec encode/decode logic is
// owned by @workspace/game-content. This worker is a thin transport layer. The
// AI route NEVER writes the DB — durable persistence lives in the api-server.

import { drizzle } from "drizzle-orm/d1";
import { eq } from "drizzle-orm";
import { heroes } from "@workspace/grudge-d1/schema";
import {
  decodeSpawnCode,
  decodeNpcCode,
  describeSpec,
  specGrudgeId,
  npcSpecGrudgeId,
} from "@workspace/game-content";
import { runAi, type AiRequestBody } from "./ai";

export interface Env {
  DB: D1Database;
  ASSETS_BUCKET?: R2Bucket;
  /** Optional Gemini key (wrangler secret); absent => deterministic fallback. */
  GEMINI_API_KEY?: string;
}

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type",
};

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json", ...CORS },
  });
}

function safeParse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS });
    }

    try {
      const db = drizzle(env.DB, { schema: { heroes } });

      if (request.method === "GET" && path === "/api/heroes") {
        const rows = await db
          .select({
            id: heroes.id,
            name: heroes.name,
            title: heroes.title,
            faction: heroes.faction,
            raceId: heroes.raceId,
            classId: heroes.classId,
            stars: heroes.stars,
            level: heroes.level,
            grudgeId: heroes.grudgeId,
          })
          .from(heroes);
        return json({ count: rows.length, heroes: rows });
      }

      const heroMatch = path.match(/^\/api\/hero\/([^/]+)$/);
      if (request.method === "GET" && heroMatch) {
        const id = decodeURIComponent(heroMatch[1]);
        const row = (
          await db.select().from(heroes).where(eq(heroes.id, id)).limit(1)
        )[0];
        if (!row) return json({ error: "hero not found", id }, 404);
        return json({ ...row, spec: safeParse(row.spec) });
      }

      if (request.method === "POST" && path === "/api/ai") {
        const body = (await request.json().catch(() => null)) as AiRequestBody | null;
        if (!body || typeof body.message !== "string") {
          return json({ error: "missing 'message'" }, 400);
        }
        const result = await runAi(body, env);
        return json(result);
      }

      if (request.method === "POST" && path === "/api/spawn") {
        const body = (await request.json().catch(() => null)) as {
          code?: string;
        } | null;
        const code = body?.code?.trim();
        if (!code) return json({ error: "missing 'code'" }, 400);

        const npc = decodeNpcCode(code);
        if (npc) {
          return json({ kind: "npc", grudgeId: npcSpecGrudgeId(npc), spec: npc });
        }
        const entity = decodeSpawnCode(code);
        if (entity) {
          return json({
            kind: "entity",
            grudgeId: specGrudgeId(entity),
            spec: entity,
            readable: describeSpec(entity),
          });
        }
        return json({ error: "invalid spawn code" }, 422);
      }

      return json({ error: "not found", path }, 404);
    } catch (e) {
      return json(
        { error: "internal error", message: (e as Error).message },
        500,
      );
    }
  },
};
