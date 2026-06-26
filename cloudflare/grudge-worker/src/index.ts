// GRUDGE hero read API (Cloudflare Worker, D1 + R2).
//
// Routes:
//   GET  /api/heroes      list the seeded hero catalog (summary rows)
//   GET  /api/hero/:id    one hero with its full NpcSpec
//   POST /api/spawn       decode a portable code -> normalized spec
//                         body: { "code": "GRDGN1...." | "GRDG1...." }
//
// The schema is owned by @workspace/grudge-d1; all spec encode/decode logic is
// owned by @workspace/game-content. This worker is a thin transport layer.

import { drizzle } from "drizzle-orm/d1";
import { eq } from "drizzle-orm";
import { heroes } from "@workspace/grudge-d1/schema";
import {
  decodeSpawnCode,
  decodeNpcCode,
  describeSpec,
  specGrudgeId,
  npcSpecGrudgeId,
  buildAiSystemPrompt,
  coerceAiResponse,
  fallbackAiPlan,
  type AiAssistantRequest,
} from "@workspace/game-content";

export interface Env {
  DB: D1Database;
  ASSETS_BUCKET?: R2Bucket;
  /** Gemini API key (wrangler secret). When absent the worker degrades to the
   *  deterministic keyword planner in @workspace/game-content. */
  GEMINI_API_KEY?: string;
}

const GEMINI_MODEL = "gemini-2.5-flash";

/** Pull the first JSON object out of a model text reply (handles code fences). */
function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const body = fenced ? fenced[1] : text;
  const start = body.indexOf("{");
  const end = body.lastIndexOf("}");
  if (start === -1 || end === -1 || end < start) return null;
  try {
    return JSON.parse(body.slice(start, end + 1));
  } catch {
    return null;
  }
}

/** Call Gemini; throws on any non-OK so callers can fall back. */
async function callGemini(
  apiKey: string,
  req: AiAssistantRequest,
): Promise<unknown> {
  const url =
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=` +
    encodeURIComponent(apiKey);
  const userContext = [
    `Player request: ${req.message}`,
    req.weaponType ? `Equipped weapon: ${req.weaponType}` : "",
    req.grudgeId ? `Character GRUDGE ID: ${req.grudgeId}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: buildAiSystemPrompt() }] },
      contents: [{ role: "user", parts: [{ text: userContext }] }],
      generationConfig: {
        temperature: 0.4,
        responseMimeType: "application/json",
      },
    }),
  });
  if (!res.ok) {
    throw new Error(`gemini ${res.status}`);
  }
  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
  return extractJson(text);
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
        const body = (await request.json().catch(() => null)) as {
          message?: string;
          grudgeId?: string;
          weaponType?: string;
        } | null;
        const message = body?.message?.trim();
        if (!message) return json({ error: "missing 'message'" }, 400);

        const aiReq: AiAssistantRequest = {
          message,
          grudgeId: body?.grudgeId,
          weaponType: body?.weaponType,
        };

        // Try Gemini; fall back to the deterministic planner on any failure or
        // when no key is configured. The worker never writes durable data.
        if (env.GEMINI_API_KEY) {
          try {
            const raw = await callGemini(env.GEMINI_API_KEY, aiReq);
            const coerced = coerceAiResponse(raw, "gemini");
            if (coerced) return json(coerced);
          } catch {
            // fall through to deterministic planner
          }
        }
        return json(fallbackAiPlan(aiReq));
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
