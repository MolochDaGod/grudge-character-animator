// ── In-world AI assistant client (talks to the Cloudflare Worker brain) ───────
//
// The AI "brain" is a separate Cloudflare Worker (cloudflare/grudge-worker,
// Gemini-backed) the user deploys with their own creds. It is grounded on
// @workspace/game-content and returns a reply + proposed, already-validated
// actions (candidate baked clips to bind, or a VFX patch). It NEVER writes the
// durable DB — the in-world chat panel applies actions to the live singletons
// and persists through the api-server (useWorldOverridesSync), so this client
// only carries the conversation.
//
// The wire types below mirror the worker's exported shapes. grudge-game can't
// import cloudflare/grudge-worker (it's not a workspace dependency), so this is
// the one unavoidable, type-only duplication across the network boundary — kept
// minimal and in lockstep with cloudflare/grudge-worker/src/ai.ts.

export type LocoState = "idle" | "walk" | "run" | "sprint";
export type RollDir = "f" | "b" | "l" | "r";

export interface ClipCandidate {
  key: string;
  label: string;
  category: string;
  /** Baked Bip001 path under /anims/baked (no .json) — guaranteed to exist. */
  baked: string;
  reason?: string;
}

export type AiAction =
  | { kind: "bindSkill"; slot: number; label: string; candidates: ClipCandidate[] }
  | { kind: "bindLoco"; state: LocoState; label: string; candidates: ClipCandidate[] }
  | { kind: "bindRoll"; dir: RollDir; label: string; candidates: ClipCandidate[] }
  | { kind: "vfxPatch"; skillId: string; label: string; patch: Record<string, unknown> };

export interface AiRequestBody {
  message?: string;
  gid?: string;
  context?: {
    weaponType?: string;
    classId?: string;
    skillSlots?: { slot: number; skillId?: string; label?: string }[];
  };
}

export interface AiResponse {
  reply: string;
  source: "gemini" | "heuristic";
  actions: AiAction[];
}

// ── Configurable worker base (set from main.tsx via VITE_AI_BASE) ─────────────

let aiBase = "";

/** Set the AI worker origin (bare, no trailing /api). Empty = not configured. */
export function setAiBase(base: string): void {
  aiBase = base.replace(/\/+$/, "");
}

/** The configured worker origin (empty string when the brain isn't set up). */
export function getAiBase(): string {
  return aiBase;
}

/** True once VITE_AI_BASE points the panel at a deployed worker. */
export function isAiConfigured(): boolean {
  return aiBase.length > 0;
}

export class AiNotConfiguredError extends Error {
  constructor() {
    super("AI worker base not configured (set VITE_AI_BASE).");
    this.name = "AiNotConfiguredError";
  }
}

/**
 * Ask the AI worker for a reply + proposed actions. Throws AiNotConfiguredError
 * when no worker base is set, and a generic Error when the worker is unreachable
 * or returns a non-2xx — the panel catches both and degrades gracefully.
 */
export async function askWorldAi(
  body: AiRequestBody,
  signal?: AbortSignal,
): Promise<AiResponse> {
  if (!isAiConfigured()) throw new AiNotConfiguredError();
  const res = await fetch(`${aiBase}/api/ai`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  if (!res.ok) {
    throw new Error(`AI worker returned HTTP ${res.status}`);
  }
  return normalizeAiResponse(await res.json());
}

// ── Defensive response normalization ─────────────────────────────────────────
// The worker is trusted (the user's own deploy) but a partial/garbled payload
// must never crash the panel. We coerce to a well-formed AiResponse, dropping
// any action that doesn't match a known shape rather than throwing.

function isClipCandidate(v: unknown): v is ClipCandidate {
  if (!v || typeof v !== "object") return false;
  const c = v as Record<string, unknown>;
  return (
    typeof c.key === "string" &&
    typeof c.label === "string" &&
    typeof c.category === "string" &&
    typeof c.baked === "string"
  );
}

function normalizeCandidates(v: unknown): ClipCandidate[] {
  return Array.isArray(v) ? v.filter(isClipCandidate) : [];
}

function normalizeAction(v: unknown): AiAction | null {
  if (!v || typeof v !== "object") return null;
  const a = v as Record<string, unknown>;
  const label = typeof a.label === "string" ? a.label : "";
  switch (a.kind) {
    case "bindSkill":
      if (typeof a.slot !== "number") return null;
      return { kind: "bindSkill", slot: a.slot, label, candidates: normalizeCandidates(a.candidates) };
    case "bindLoco":
      if (typeof a.state !== "string") return null;
      return {
        kind: "bindLoco",
        state: a.state as LocoState,
        label,
        candidates: normalizeCandidates(a.candidates),
      };
    case "bindRoll":
      if (typeof a.dir !== "string") return null;
      return {
        kind: "bindRoll",
        dir: a.dir as RollDir,
        label,
        candidates: normalizeCandidates(a.candidates),
      };
    case "vfxPatch":
      if (typeof a.skillId !== "string" || !a.patch || typeof a.patch !== "object") return null;
      return { kind: "vfxPatch", skillId: a.skillId, label, patch: a.patch as Record<string, unknown> };
    default:
      return null;
  }
}

function normalizeAiResponse(v: unknown): AiResponse {
  const r = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const actions = Array.isArray(r.actions)
    ? r.actions.map(normalizeAction).filter((a): a is AiAction => a !== null)
    : [];
  return {
    reply: typeof r.reply === "string" ? r.reply : "",
    source: r.source === "gemini" ? "gemini" : "heuristic",
    actions,
  };
}
