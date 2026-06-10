// GRUDGE in-world AI worker (the "/world assistant" brain).
//
// A stateless reasoning layer that turns a chat message ("skill 1 should be a
// quick left-hand jab", "make the run faster", "give fireball a bigger blast")
// into GROUNDED, previewable proposals the in-world chat panel can apply:
//   • bindSkill / bindLoco / bindRoll → up to 3 candidate baked clips
//   • vfxPatch                        → a partial SkillVfxConfig tweak
//
// Grounding is the whole point: every candidate clip is resolved server-side
// against the real ANIM_LIBRARY baked catalog, so a hallucinated clip name can
// never reach the client (a preview would 404). Gemini does the *understanding*;
// this worker does the *grounding + validation*. With no GEMINI_API_KEY (or on
// any Gemini error) it degrades to a deterministic keyword ranker so the panel
// always gets ~3 real candidates.
//
// This layer NEVER writes the DB — durable persistence is the api-server's job.

import {
  ANIM_BY_KEY,
  ANIM_LIBRARY_BAKED,
  WEAPON_SKILL_TREES,
  type AnimClipDef,
} from "@workspace/game-content";

export interface AiEnv {
  GEMINI_API_KEY?: string;
}

const GEMINI_MODEL = "gemini-2.5-flash";

// ── Wire types (shared in spirit with the grudge-game chat panel) ─────────────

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

// ── Grounding helpers ─────────────────────────────────────────────────────────

function candidateFromDef(def: AnimClipDef, reason?: string): ClipCandidate | null {
  if (!def.baked) return null;
  return {
    key: def.key,
    label: def.label ?? def.key,
    category: def.category,
    baked: def.baked,
    reason,
  };
}

/** Resolve a clip key to a real baked candidate, or null if unknown / no asset. */
function candidateForKey(key: string, reason?: string): ClipCandidate | null {
  const def = ANIM_BY_KEY[key];
  return def ? candidateFromDef(def, reason) : null;
}

const STOPWORDS = new Set([
  "the", "a", "an", "to", "be", "is", "should", "make", "set", "use", "with",
  "for", "and", "of", "on", "my", "me", "it", "as", "that", "this", "want",
  "please", "can", "you", "give", "have", "more", "less", "like", "into",
]);

function tokenize(s: string): string[] {
  return s
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 1 && !STOPWORDS.has(t));
}

/** Deterministic keyword ranking over the real baked catalog (always grounded). */
function rankClips(message: string, limit = 3, restrictCategory?: (c: string) => boolean): ClipCandidate[] {
  const tokens = tokenize(message);
  const pool = restrictCategory
    ? ANIM_LIBRARY_BAKED.filter((d) => restrictCategory(d.category))
    : ANIM_LIBRARY_BAKED;
  const scored = pool
    .map((def) => {
      const hay = `${def.key} ${def.label ?? ""} ${def.clip} ${def.category}`.toLowerCase();
      let score = 0;
      for (const t of tokens) if (hay.includes(t)) score += 1;
      return { def, score };
    })
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score);

  const chosen = (scored.length > 0 ? scored.map((s) => s.def) : pool).slice(0, limit);
  return chosen
    .map((d) => candidateFromDef(d))
    .filter((c): c is ClipCandidate => c !== null);
}

const isCombat = (c: string) => c.startsWith("combat");
const isLoco = (c: string) => c === "locomotion";

// ── Heuristic target classification (no LLM) ──────────────────────────────────

const ORDINALS: Record<string, number> = {
  first: 1, second: 2, third: 3, fourth: 4, fifth: 5,
  "1st": 1, "2nd": 2, "3rd": 3, "4th": 4, "5th": 5,
};

function classifyHeuristicAction(message: string): AiAction {
  const m = message.toLowerCase();

  // Locomotion targets.
  const loco: [RegExp, LocoState, string][] = [
    [/\bsprint(ing)?\b/, "sprint", "Sprint"],
    [/\bidle\b|\bstand(ing)?\b/, "idle", "Idle"],
    [/\bwalk(ing)?\b/, "walk", "Walk"],
    [/\brun(ning)?\b|\bjog(ging)?\b/, "run", "Run"],
  ];
  for (const [re, state, label] of loco) {
    if (re.test(m)) {
      return { kind: "bindLoco", state, label, candidates: rankClips(message, 3, isLoco) };
    }
  }

  // Roll / dodge targets.
  if (/\broll\b|\bdodge\b/.test(m)) {
    const dir: RollDir = /\bback|behind\b/.test(m)
      ? "b"
      : /\bleft\b/.test(m)
        ? "l"
        : /\bright\b/.test(m)
          ? "r"
          : "f";
    const label = { f: "Roll Forward", b: "Roll Back", l: "Roll Left", r: "Roll Right" }[dir];
    return { kind: "bindRoll", dir, label, candidates: rankClips(message, 3, isCombat) };
  }

  // Default: a weapon-skill slot. Find "skill 3", "slot 2", an ordinal, or a digit.
  let slot = 1;
  const explicit = m.match(/\b(?:skill|slot|ability)\s*([1-5])\b/) ?? m.match(/\b([1-5])\b/);
  if (explicit) slot = Number(explicit[1]);
  else {
    for (const [word, n] of Object.entries(ORDINALS)) {
      if (m.includes(word)) { slot = n; break; }
    }
  }
  return {
    kind: "bindSkill",
    slot: slot - 1,
    label: `Weapon Skill ${slot}`,
    candidates: rankClips(message, 3, isCombat),
  };
}

// ── Catalog + skill summaries for the model prompt ────────────────────────────

function catalogLines(): string {
  return ANIM_LIBRARY_BAKED
    .map((d) => `${d.key} | ${d.label ?? d.key} | ${d.category}`)
    .join("\n");
}

interface SkillSummary { id: string; label: string; weapon: string; animKey?: string; effects: string[]; }

function skillSummaries(): SkillSummary[] {
  const out: SkillSummary[] = [];
  for (const tree of WEAPON_SKILL_TREES) {
    for (const n of tree.nodes) {
      out.push({ id: n.id, label: n.label, weapon: tree.type, animKey: n.animKey, effects: n.effects });
    }
  }
  return out;
}

const VALID_SKILL_IDS = new Set(skillSummaries().map((s) => s.id));

// ── Gemini structured-output schema ───────────────────────────────────────────

const RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    reply: { type: "STRING" },
    bindings: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          target: { type: "STRING", enum: ["skill", "loco", "roll"] },
          slot: { type: "INTEGER" },
          state: { type: "STRING", enum: ["idle", "walk", "run", "sprint"] },
          dir: { type: "STRING", enum: ["f", "b", "l", "r"] },
          clipKeys: { type: "ARRAY", items: { type: "STRING" } },
        },
        required: ["target", "clipKeys"],
      },
    },
    vfx: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          skillId: { type: "STRING" },
          // A JSON object string of partial SkillVfxConfig fields to merge.
          patchJson: { type: "STRING" },
        },
        required: ["skillId", "patchJson"],
      },
    },
  },
  required: ["reply", "bindings"],
} as const;

interface GeminiBinding {
  target: "skill" | "loco" | "roll";
  slot?: number;
  state?: LocoState;
  dir?: RollDir;
  clipKeys?: string[];
}
interface GeminiVfx { skillId: string; patchJson: string; }
interface GeminiParsed { reply: string; bindings?: GeminiBinding[]; vfx?: GeminiVfx[]; }

const SYSTEM_PROMPT = `You are the GRUDGE in-world animation & VFX assistant for the /world sandbox.
The player describes how a weapon-skill, locomotion state, or dodge should look/feel, and you
propose changes. You may ONLY reference baked animation clips from the CLIP CATALOG by their
exact key — never invent clip names. Prefer 3 candidate keys per binding, best first.

For locomotion targets use target "loco" + state (idle|walk|run|sprint).
For dodge/roll use target "roll" + dir (f=forward,b=back,l=left,r=right).
For a numbered weapon-skill slot use target "skill" + slot (ZERO-BASED: skill 1 => slot 0).
If the player asks for a VFX change to a named skill, add a vfx entry whose skillId is one of
the VALID SKILL IDS and whose patchJson is a JSON object of SkillVfxConfig fields to merge
(e.g. {"aoe":{"radius":5},"physics":{"impulse":12}}). Keep "reply" short and concrete.`;

async function callGemini(body: AiRequestBody, key: string): Promise<GeminiParsed> {
  const userPrompt = [
    `PLAYER MESSAGE: ${body.message ?? ""}`,
    body.context ? `CONTEXT: ${JSON.stringify(body.context)}` : "",
    `\nCLIP CATALOG (key | label | category):\n${catalogLines()}`,
    `\nVALID SKILL IDS: ${[...VALID_SKILL_IDS].join(", ")}`,
  ]
    .filter(Boolean)
    .join("\n");

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${key}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents: [{ role: "user", parts: [{ text: userPrompt }] }],
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: RESPONSE_SCHEMA,
        temperature: 0.4,
      },
    }),
  });
  if (!res.ok) throw new Error(`gemini ${res.status}`);
  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error("gemini empty response");
  return JSON.parse(text) as GeminiParsed;
}

// ── Mapping Gemini output → grounded, validated actions ───────────────────────

const LOCO_LABEL: Record<LocoState, string> = {
  idle: "Idle", walk: "Walk", run: "Run", sprint: "Sprint",
};
const ROLL_LABEL: Record<RollDir, string> = {
  f: "Roll Forward", b: "Roll Back", l: "Roll Left", r: "Roll Right",
};

function bindingToAction(b: GeminiBinding, message: string): AiAction | null {
  const candidates = (b.clipKeys ?? [])
    .map((k) => candidateForKey(k))
    .filter((c): c is ClipCandidate => c !== null);

  if (b.target === "loco" && b.state && b.state in LOCO_LABEL) {
    const list = candidates.length > 0 ? candidates : rankClips(message, 3, isLoco);
    return { kind: "bindLoco", state: b.state, label: LOCO_LABEL[b.state], candidates: list };
  }
  if (b.target === "roll" && b.dir && b.dir in ROLL_LABEL) {
    const list = candidates.length > 0 ? candidates : rankClips(message, 3, isCombat);
    return { kind: "bindRoll", dir: b.dir, label: ROLL_LABEL[b.dir], candidates: list };
  }
  if (b.target === "skill") {
    const slot = Math.max(0, Math.min(4, Number(b.slot ?? 0)));
    const list = candidates.length > 0 ? candidates : rankClips(message, 3, isCombat);
    return { kind: "bindSkill", slot, label: `Weapon Skill ${slot + 1}`, candidates: list };
  }
  return null;
}

function vfxToAction(v: GeminiVfx): AiAction | null {
  if (!VALID_SKILL_IDS.has(v.skillId)) return null;
  let patch: Record<string, unknown>;
  try {
    const parsed = JSON.parse(v.patchJson);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    patch = parsed as Record<string, unknown>;
  } catch {
    return null;
  }
  if (Object.keys(patch).length === 0) return null;
  return { kind: "vfxPatch", skillId: v.skillId, label: `VFX · ${v.skillId}`, patch };
}

// ── Entry point ───────────────────────────────────────────────────────────────

export async function runAi(body: AiRequestBody, env: AiEnv): Promise<AiResponse> {
  const message = (body.message ?? "").trim();
  if (!message) {
    return { reply: "Tell me how a skill, movement, or dodge should look.", source: "heuristic", actions: [] };
  }

  if (env.GEMINI_API_KEY) {
    try {
      const parsed = await callGemini(body, env.GEMINI_API_KEY);
      const actions: AiAction[] = [];
      for (const b of parsed.bindings ?? []) {
        const a = bindingToAction(b, message);
        if (a) actions.push(a);
      }
      for (const v of parsed.vfx ?? []) {
        const a = vfxToAction(v);
        if (a) actions.push(a);
      }
      // If the model gave prose but no usable grounded action, still help out.
      if (actions.length === 0) actions.push(classifyHeuristicAction(message));
      return {
        reply: parsed.reply?.trim() || "Here are a few options to try.",
        source: "gemini",
        actions,
      };
    } catch {
      // fall through to the deterministic ranker
    }
  }

  return {
    reply: "Here are some matching clips from the catalog you can preview and apply.",
    source: "heuristic",
    actions: [classifyHeuristicAction(message)],
  };
}
