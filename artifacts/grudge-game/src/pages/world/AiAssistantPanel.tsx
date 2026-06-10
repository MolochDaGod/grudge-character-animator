import { useCallback, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Cpu,
  Link2,
  Loader2,
  Play,
  Repeat,
  Send,
  Sparkles,
  Square,
} from "lucide-react";
import { WEAPON_SKILL_TREES, type WeaponSkillNode } from "@workspace/game-content";
import { clearPreview, requestPreview } from "./worldStore";
import { setBinding, type BindTarget } from "./animBindings";
import { setVfxConfig, vfxConfigFor, type SkillVfxConfig } from "./skillVfx";
import {
  askWorldAi,
  AiNotConfiguredError,
  getAiBase,
  isAiConfigured,
  type AiAction,
  type AiRequestBody,
  type ClipCandidate,
} from "./aiClient";

// ── In-world AI assistant chat panel ──────────────────────────────────────────
//
// The chat surface for the /world AI worker. It carries the conversation to the
// Cloudflare Worker brain (aiClient → cloudflare/grudge-worker), lists the
// worker's already-validated proposed actions, lets you PREVIEW each candidate
// baked clip on the live character (with a blend slider), and APPLY one — which
// writes the live binding / VFX singletons and persists through the durable
// backend (the parent's `persist`, scoped to the account's GRUDGE ID). The
// brain never writes the DB; all writes happen here. lucide icons only.

export interface AiAssistantPanelProps {
  /** The account's deterministic GRUDGE ID (scopes durable persistence). */
  accountGid: string;
  /** Loadout context sent to the worker so candidates fit the equipped weapon. */
  context: AiRequestBody["context"];
  /** Push the live binding/VFX snapshots to the durable backend; never throws. */
  persist: () => Promise<boolean>;
  /** Called after any applied binding so the parent re-reads the singletons. */
  onApplied: () => void;
}

interface ChatMessage {
  role: "user" | "assistant";
  text: string;
  source?: "gemini" | "heuristic";
  actions?: AiAction[];
}

// Flat skill-id → node map, built once from the weapon skill trees. Lets a
// vfxPatch action resolve the node it targets so we can merge onto the skill's
// effective VFX config (override or derived default).
const SKILL_NODE_BY_ID: Map<string, WeaponSkillNode> = (() => {
  const m = new Map<string, WeaponSkillNode>();
  for (const tree of WEAPON_SKILL_TREES) for (const n of tree.nodes) m.set(n.id, n);
  return m;
})();

// Shallow two-level merge of an AI VFX patch onto the current config. The config
// is exactly one level of nested sections (charge/slashTrail/travel/…), so a
// per-section spread is enough; unknown keys are ignored by setVfxConfig's type.
function mergeVfxPatch(
  base: SkillVfxConfig,
  patch: Record<string, unknown>,
): SkillVfxConfig {
  const out = JSON.parse(JSON.stringify(base)) as Record<string, unknown>;
  for (const [k, v] of Object.entries(patch)) {
    const cur = out[k];
    if (v && typeof v === "object" && !Array.isArray(v) && cur && typeof cur === "object") {
      out[k] = { ...(cur as object), ...(v as object) };
    } else {
      out[k] = v;
    }
  }
  return out as unknown as SkillVfxConfig;
}

const STARTERS = [
  "Skill 1 should be a quick left-hand attack",
  "Make the run more aggressive",
  "Give me a backward dodge roll",
];

export function AiAssistantPanel({
  accountGid,
  context,
  persist,
  onApplied,
}: AiAssistantPanelProps) {
  const [open, setOpen] = useState(true);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [error, setError] = useState<string | null>(null);
  // Crossfade time (s) used when previewing a candidate — the blend slider.
  const [blend, setBlend] = useState(0.15);
  // Keys of applied actions/candidates so the UI can mark them done.
  const [applied, setApplied] = useState<Set<string>>(new Set());
  const abortRef = useRef<AbortController | null>(null);

  const configured = isAiConfigured();

  const send = useCallback(
    async (raw: string) => {
      const message = raw.trim();
      if (!message || busy) return;
      setError(null);
      setInput("");
      setMessages((m) => [...m, { role: "user", text: message }]);
      setBusy(true);
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      try {
        const res = await askWorldAi({ message, gid: accountGid, context }, ctrl.signal);
        setMessages((m) => [
          ...m,
          { role: "assistant", text: res.reply, source: res.source, actions: res.actions },
        ]);
      } catch (e) {
        if (ctrl.signal.aborted) return;
        if (e instanceof AiNotConfiguredError) {
          setError(
            "AI brain not configured — set VITE_AI_BASE to your deployed grudge-worker.",
          );
        } else {
          setError(
            `Couldn't reach the AI worker${
              getAiBase() ? ` at ${getAiBase()}` : ""
            }. It may be offline — try again, or bind clips manually in Anim Test.`,
          );
        }
      } finally {
        if (!ctrl.signal.aborted) setBusy(false);
      }
    },
    [accountGid, context, busy],
  );

  // Loop loco clips (they hold), one-shot everything else.
  const previewCandidate = (action: AiAction, c: ClipCandidate) => {
    requestPreview(c.baked, action.kind === "bindLoco", blend);
  };

  const targetFor = (action: AiAction): BindTarget | null => {
    switch (action.kind) {
      case "bindSkill":
        return { cat: "skill", slot: action.slot, label: action.label };
      case "bindLoco":
        return { cat: "loco", state: action.state, label: action.label };
      case "bindRoll":
        return { cat: "roll", dir: action.dir, label: action.label };
      default:
        return null;
    }
  };

  const applyBinding = async (key: string, action: AiAction, c: ClipCandidate) => {
    const target = targetFor(action);
    if (!target) return;
    setBinding(target, c.baked);
    onApplied();
    setApplied((s) => new Set(s).add(key));
    void persist();
  };

  const applyVfx = async (
    key: string,
    action: Extract<AiAction, { kind: "vfxPatch" }>,
  ) => {
    const node = SKILL_NODE_BY_ID.get(action.skillId);
    if (!node) {
      setError(`AI referenced unknown skill "${action.skillId}".`);
      return;
    }
    setVfxConfig(node.id, mergeVfxPatch(vfxConfigFor(node), action.patch));
    onApplied();
    setApplied((s) => new Set(s).add(key));
    void persist();
  };

  const candidateLoopIcon = (action: AiAction) =>
    action.kind === "bindLoco" ? (
      <Repeat className="h-3 w-3 shrink-0 text-sky-400" />
    ) : (
      <Play className="h-3 w-3 shrink-0 text-amber-400" />
    );

  const renderAction = (action: AiAction, mi: number, ai: number) => {
    if (action.kind === "vfxPatch") {
      const key = `${mi}:${ai}:vfx`;
      const done = applied.has(key);
      const known = SKILL_NODE_BY_ID.has(action.skillId);
      return (
        <div key={key} className="rounded-md border border-fuchsia-400/25 bg-fuchsia-950/20 p-2">
          <div className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-fuchsia-200/70">
            <Sparkles className="h-3 w-3" />
            {action.label}
          </div>
          <pre className="mb-1.5 max-h-20 overflow-auto rounded bg-black/40 p-1.5 text-[10px] leading-snug text-white/55">
            {JSON.stringify(action.patch, null, 1)}
          </pre>
          <button
            type="button"
            disabled={!known || done}
            onClick={() => applyVfx(key, action)}
            className={
              "flex w-full items-center justify-center gap-1.5 rounded border px-2 py-1 text-[11px] font-semibold transition-colors " +
              (done
                ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
                : known
                  ? "border-fuchsia-400/40 bg-fuchsia-500/20 text-fuchsia-100 hover:bg-fuchsia-500/35"
                  : "cursor-not-allowed border-white/10 bg-black/30 text-white/35")
            }
          >
            {done ? <Check className="h-3 w-3" /> : <Sparkles className="h-3 w-3" />}
            {done ? "Applied" : known ? "Apply VFX patch" : "Unknown skill"}
          </button>
        </div>
      );
    }

    return (
      <div key={`${mi}:${ai}`} className="rounded-md border border-amber-400/20 bg-black/30 p-2">
        <div className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-amber-200/70">
          <Link2 className="h-3 w-3" />
          {action.label}
        </div>
        {action.candidates.length === 0 ? (
          <p className="text-[10px] text-white/40">No matching baked clips.</p>
        ) : (
          <div className="space-y-1">
            {action.candidates.map((c, ci) => {
              const key = `${mi}:${ai}:${ci}`;
              const done = applied.has(key);
              return (
                <div
                  key={key}
                  className="flex items-center gap-1 rounded border border-white/10 bg-white/5 px-1.5 py-1"
                >
                  <button
                    type="button"
                    title={c.reason ? `${c.category} · ${c.reason}` : c.category}
                    onClick={() => previewCandidate(action, c)}
                    className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                  >
                    {candidateLoopIcon(action)}
                    <span className="min-w-0">
                      <span className="block truncate text-[11px] font-medium text-white/85">
                        {c.label}
                      </span>
                      {c.reason && (
                        <span className="block truncate text-[9px] text-white/40">{c.reason}</span>
                      )}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={done}
                    onClick={() => applyBinding(key, action, c)}
                    title={done ? "Applied" : "Apply this clip"}
                    className={
                      "flex h-6 shrink-0 items-center gap-1 rounded border px-1.5 text-[10px] font-semibold transition-colors " +
                      (done
                        ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
                        : "border-amber-400/40 bg-amber-500/15 text-amber-100 hover:bg-amber-500/30")
                    }
                  >
                    {done ? <Check className="h-3 w-3" /> : "Apply"}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="rounded-lg border border-white/10 bg-black/55 backdrop-blur">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-xs font-semibold uppercase tracking-widest text-white/60 hover:text-white/90"
      >
        <span className="flex items-center gap-1.5">
          <Cpu className="h-3.5 w-3.5 text-fuchsia-300" />
          AI Assistant
        </span>
        {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
      </button>

      {open && (
        <div className="space-y-2 px-3 pb-3">
          {!configured && (
            <div className="flex items-start gap-1.5 rounded-md border border-amber-400/30 bg-amber-950/40 p-2 text-[10px] leading-snug text-amber-100/90">
              <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0 text-amber-300" />
              <span>
                AI brain offline. Deploy the grudge-worker (Cloudflare + Gemini) and set
                <span className="font-semibold"> VITE_AI_BASE</span> to its origin. Until then,
                bind clips manually in Anim Test.
              </span>
            </div>
          )}

          {/* Conversation */}
          {messages.length > 0 && (
            <div className="max-h-[42vh] space-y-2 overflow-y-auto pr-0.5">
              {messages.map((m, mi) =>
                m.role === "user" ? (
                  <div key={mi} className="flex justify-end">
                    <div className="max-w-[85%] rounded-lg rounded-br-sm bg-amber-500/20 px-2.5 py-1.5 text-[11px] text-amber-50">
                      {m.text}
                    </div>
                  </div>
                ) : (
                  <div key={mi} className="space-y-1.5">
                    <div className="flex items-start gap-1.5">
                      <Cpu className="mt-0.5 h-3 w-3 shrink-0 text-fuchsia-300" />
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] leading-snug text-white/80">{m.text}</p>
                        {m.source && (
                          <span className="text-[9px] uppercase tracking-widest text-white/35">
                            {m.source === "gemini" ? "Gemini" : "Heuristic"}
                          </span>
                        )}
                      </div>
                    </div>
                    {m.actions && m.actions.length > 0 && (
                      <div className="space-y-1.5 pl-4">
                        {m.actions.map((a, ai) => renderAction(a, mi, ai))}
                      </div>
                    )}
                  </div>
                ),
              )}
            </div>
          )}

          {/* Starter prompts (only before the first message) */}
          {messages.length === 0 && configured && (
            <div className="flex flex-wrap gap-1">
              {STARTERS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => void send(s)}
                  className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] text-white/65 hover:bg-white/15 hover:text-white/90"
                >
                  {s}
                </button>
              ))}
            </div>
          )}

          {error && (
            <div className="flex items-start gap-1.5 rounded-md border border-rose-400/30 bg-rose-950/40 p-2 text-[10px] leading-snug text-rose-100/90">
              <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0 text-rose-300" />
              <span>{error}</span>
            </div>
          )}

          {/* Blend slider + stop preview */}
          <div className="flex items-center gap-2 rounded-md border border-white/10 bg-black/30 px-2 py-1.5">
            <span className="text-[9px] font-semibold uppercase tracking-widest text-white/45">
              Blend
            </span>
            <input
              type="range"
              min={0}
              max={0.6}
              step={0.01}
              value={blend}
              onChange={(e) => setBlend(Number(e.target.value))}
              className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-white/15 accent-fuchsia-500"
              title="Crossfade time used when previewing a candidate"
            />
            <span className="w-9 text-right text-[9px] tabular-nums text-fuchsia-200/70">
              {blend.toFixed(2)}s
            </span>
            <button
              type="button"
              onClick={() => clearPreview()}
              title="Stop preview · resume locomotion"
              className="flex h-5 w-5 shrink-0 items-center justify-center rounded border border-white/15 bg-black/40 text-white/55 hover:bg-white/15 hover:text-white/90"
            >
              <Square className="h-3 w-3" />
            </button>
          </div>

          {/* Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void send(input);
            }}
            className="flex items-center gap-1.5"
          >
            <input
              type="text"
              value={input}
              disabled={!configured || busy}
              onChange={(e) => setInput(e.target.value)}
              placeholder={configured ? "Describe a skill, move, or dodge…" : "AI brain offline"}
              className="min-w-0 flex-1 rounded-md border border-white/15 bg-black/50 px-2 py-1.5 text-[11px] text-white placeholder:text-white/30 focus:border-fuchsia-400/50 focus:outline-none disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!configured || busy || !input.trim()}
              title="Send"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-fuchsia-400/40 bg-fuchsia-500/20 text-fuchsia-100 transition-colors hover:bg-fuchsia-500/35 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
