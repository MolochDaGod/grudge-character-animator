// AI assistant worker client (Task #12 / T003).
//
// Calls the Cloudflare worker brain (POST /api/ai) which proposes — never
// applies — skill-animation / VFX / catalog changes. The worker degrades to a
// deterministic keyword planner when no model key is set, so this client only
// has to handle the worker being unreachable (network / not deployed).

import type {
  AiAssistantResponse,
  AiAssistantRequest,
} from "@workspace/game-content";

// Bare origin of the worker (no trailing /api). Set VITE_AI_WORKER_BASE at build
// time to the deployed worker (e.g. https://grudge-worker.<acct>.workers.dev).
// When unset the client reports the assistant is offline rather than guessing a
// host — durable skill data degrades to localStorage independently.
const WORKER_BASE = (import.meta.env.VITE_AI_WORKER_BASE ?? "")
  .toString()
  .replace(/\/$/, "");

export interface AiAskResult {
  ok: boolean;
  response?: AiAssistantResponse;
  error?: string;
}

export function aiWorkerConfigured(): boolean {
  return WORKER_BASE.length > 0;
}

/** Ask the worker to turn a plain-English request into proposed actions. */
export async function askAiWorker(req: AiAssistantRequest): Promise<AiAskResult> {
  if (!WORKER_BASE) {
    return {
      ok: false,
      error:
        "AI assistant is offline (set VITE_AI_WORKER_BASE to the deployed worker).",
    };
  }
  try {
    const res = await fetch(`${WORKER_BASE}/api/ai`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(req),
    });
    if (!res.ok) {
      return { ok: false, error: `Assistant error (${res.status}).` };
    }
    const response = (await res.json()) as AiAssistantResponse;
    return { ok: true, response };
  } catch {
    return { ok: false, error: "Couldn't reach the assistant." };
  }
}
