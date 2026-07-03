// ── In-world AI assistant chat panel (Task #12 / T004) ────────────────────────
//
// A collapsible /world HUD panel where the player types plain-English requests
// ("skill 1 should be a quick left-hand attack", "make fireball's impact bigger
// and more orange"). The Cloudflare worker brain PROPOSES actions; nothing is
// applied until the player confirms. Animation requests are never auto-assigned:
// the AI proposes up to ~3 candidate baked clips the player previews live on the
// character (per-candidate, with a blend slider) and then picks one to bind.
//
// Apply loop:
//   • animation → runtime binding singleton (setBinding) + durable skillSync.
//   • vfx       → skillVfx applyVfxPatch (runtime + localStorage) + durable.
//   • catalog   → the existing animation upsert API (durable override/addition).
//
// Degrades gracefully: when the worker is unreachable we run the deterministic
// fallback planner locally; when the api-server is down, durable writes fall back
// to localStorage. lucide icons only (no emoji).

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Cpu,
  Loader2,
  Play,
  Send,
  Square,
  WifiOff,
} from "lucide-react";
import {
  ANIM_BY_KEY,
  LOCO_BEHAVIOR_GROUPS,
  fallbackAiPlan,
  type AiAction,
  type AiAnimationAction,
  type AiAppearanceAction,
  type AiCatalogAction,
  type AiLocoBehaviorAction,
  type AiParkourAction,
  type AiPhysicsTuneAction,
  type AiVfxAction,
  type AiAssistantResponse,
  type WorldAiContext,
} from "@workspace/game-content";
import {
  useListAnimations,
  useUpsertAnimation,
  type AnimationClip,
  type AnimationInput,
} from "@workspace/api-client-react";
import { usePanelStore } from "@/state/panelStore";
import { worldGrudgeId } from "@/lib/worldIdentity";
import { useSkillBindings, useSkillVfx } from "@/lib/skillSync";
import { askAiWorker, aiWorkerConfigured } from "@/lib/aiWorker";
import { inferWeaponTypeId } from "@/lib/equipmentSlots";
import { useAppearanceStore } from "./appearanceStore";
import { captureWorldAiContext } from "./worldAiContext";
import { pushAgentLog } from "./worldAgentLog";
import { clearPreview, requestPreview, setParkourEnabled, setPhysicsTune } from "./worldStore";
import {
  clearSkillBindings,
  setBehaviorBinding,
  setBinding,
  SKILL_SLOT_COUNT,
} from "./animBindings";
import {
  applyVfxPatch,
  replaceAllVfxOverrides,
  type SkillVfxConfig,
} from "./skillVfx";

interface ChatMessage {
  role: "you" | "ai";
  text: string;
}

// Per-animation-action review state: which candidate is selected + the blend.
interface AnimReview {
  cand: number;
  blend: number;
}

// AI proposals use 1-based slot numbers (skill 1..6 as the player says them);
// convert to the 0-based runtime/durable index.
const SLOT0 = (slot: number): number =>
  Math.min(SKILL_SLOT_COUNT - 1, Math.max(0, Math.round(slot) - 1));

// Durable rows already store the 0-based slot index — clamp to bounds only,
// never re-run SLOT0 (that would shift every binding left by one on reload).
const clampSlot = (slot: number): number =>
  Math.min(SKILL_SLOT_COUNT - 1, Math.max(0, Math.round(slot)));

export function AiAssistantPanel({
  onBindingsChanged,
}: {
  /** Notify the host so its action-bar re-reads the runtime bindings. */
  onBindingsChanged: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [actions, setActions] = useState<AiAction[]>([]);
  const [source, setSource] = useState<AiAssistantResponse["source"] | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [animReview, setAnimReview] = useState<Record<number, AnimReview>>({});
  const [done, setDone] = useState<Record<number, string>>({});

  const race = usePanelStore((s) => s.race);
  const gear = usePanelStore((s) => s.gear);
  const selectedLoadout = usePanelStore((s) => s.selectedLoadout);
  const liveMeshes = useAppearanceStore((s) => s.liveMeshes);
  const setMeshOverride = useAppearanceStore((s) => s.setMeshOverride);
  const grudgeId = useMemo(
    () => worldGrudgeId(race, selectedLoadout),
    [race, selectedLoadout],
  );
  const classId =
    selectedLoadout.kind === "class" ? selectedLoadout.classId : undefined;
  const weaponType = useMemo(
    () => inferWeaponTypeId(gear.equipped.mainhand),
    [gear.equipped.mainhand],
  );
  const [lastContext, setLastContext] = useState<WorldAiContext | null>(null);

  const bindings = useSkillBindings(grudgeId);
  const vfx = useSkillVfx(grudgeId);
  const { data: catalog } = useListAnimations();
  const upsertAnim = useUpsertAnimation();

  const logRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [messages, actions]);

  // ── Hydrate durable rows → live /world singletons ───────────────────────────
  // Backend (or its localStorage mirror) is the source of truth for a build's
  // AI-authored bindings/VFX. Authoritative hydration: reset the runtime skill
  // slots first, then apply this GRUDGE ID's durable rows. The runtime store is
  // a global singleton, so an additive merge would leak the previous
  // character's bindings when race/loadout (and thus grudgeId) changes — the
  // reset keeps state scoped per character. Signature-guarded so refetches of
  // identical data don't loop.
  const bindSig = `${grudgeId}|${JSON.stringify(bindings.bindings)}`;
  useEffect(() => {
    clearSkillBindings();
    for (const row of bindings.bindings) {
      const slot = clampSlot(row.slot);
      setBinding(
        { cat: "skill", slot, label: `Weapon Skill ${slot + 1}` },
        row.baked,
        row.blend,
      );
    }
    onBindingsChanged();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bindSig]);

  // Authoritative VFX hydration: replace the whole override set so overrides
  // from a prior GRUDGE ID never linger on the new character.
  const vfxSig = `${grudgeId}|${JSON.stringify(vfx.overrides)}`;
  useEffect(() => {
    const next: Record<string, SkillVfxConfig> = {};
    for (const row of vfx.overrides) {
      next[row.skillId] = row.config as unknown as SkillVfxConfig;
    }
    replaceAllVfxOverrides(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vfxSig]);

  // ── Send a request to the worker (fallback to the local planner) ────────────
  const send = async (): Promise<void> => {
    const message = input.trim();
    if (!message || loading) return;
    setInput("");
    setMessages((m) => [...m, { role: "you", text: message }]);
    setLoading(true);
    setNotice(null);
    setActions([]);
    setAnimReview({});
    setDone({});

    const context = captureWorldAiContext({
      grudgeId,
      race,
      classId,
      weaponType: weaponType ?? undefined,
      liveMeshes,
    });
    setLastContext(context);
    pushAgentLog("chat", `You: ${message}`);

    const req = {
      message,
      grudgeId,
      weaponType: weaponType ?? undefined,
      context,
    };
    let response: AiAssistantResponse;
    const res = await askAiWorker(req);
    if (res.ok && res.response) {
      response = res.response;
    } else {
      response = fallbackAiPlan(req);
      setNotice(
        aiWorkerConfigured()
          ? (res.error ?? "Assistant unreachable — used local matching.")
          : "AI worker not configured — using local keyword matching.",
      );
    }

    setMessages((m) => [...m, { role: "ai", text: response.reply }]);
    pushAgentLog("agent", response.reply);
    setActions(response.actions);
    setSource(response.source);
    // Seed per-animation review state from the AI's suggested defaults.
    const seed: Record<number, AnimReview> = {};
    response.actions.forEach((a, i) => {
      if (a.kind === "animation") seed[i] = { cand: 0, blend: a.blend };
      if (a.kind === "locoBehavior") seed[i] = { cand: 0, blend: 1 };
    });
    setAnimReview(seed);
    setLoading(false);
  };

  // ── Apply handlers ──────────────────────────────────────────────────────────
  const previewCandidate = (animKey: string, baked: string, blend: number) => {
    const loop = ANIM_BY_KEY[animKey]?.loop ?? false;
    requestPreview(baked, loop, blend);
  };

  const applyAnimation = async (idx: number, action: AiAnimationAction) => {
    const review = animReview[idx];
    const cand = action.candidates[review?.cand ?? 0];
    if (!cand) return;
    const blend = review?.blend ?? action.blend;
    const slot = SLOT0(action.slot);
    setBinding(
      { cat: "skill", slot, label: `Weapon Skill ${slot + 1}` },
      cand.baked,
      blend,
    );
    onBindingsChanged();
    clearPreview();
    void bindings.setBinding(slot, cand.baked, blend);
    setDone((d) => ({ ...d, [idx]: `Bound to skill ${slot + 1}.` }));
  };

  const applyVfx = async (idx: number, action: AiVfxAction) => {
    const cfg = applyVfxPatch(action.skillId, action.patch);
    if (!cfg) {
      setDone((d) => ({ ...d, [idx]: "That skill has no VFX target." }));
      return;
    }
    void vfx.setOverride(action.skillId, cfg as unknown as Record<string, unknown>);
    setDone((d) => ({ ...d, [idx]: "VFX updated." }));
  };

  const applyLocoBehavior = async (idx: number, action: AiLocoBehaviorAction) => {
    const review = animReview[idx];
    const cand = action.candidates[review?.cand ?? 0];
    if (!cand) return;
    setBehaviorBinding(action.behaviorId, cand.baked);
    onBindingsChanged();
    clearPreview();
    const label =
      LOCO_BEHAVIOR_GROUPS.flatMap((g) => g.behaviors).find((b) => b.id === action.behaviorId)
        ?.label ?? action.behaviorId;
    setDone((d) => ({ ...d, [idx]: `Bound ${label} behavior.` }));
    pushAgentLog("apply", `locoBehavior ${action.behaviorId} → ${cand.animKey}`);
  };

  const applyPhysics = async (idx: number, action: AiPhysicsTuneAction) => {
    setPhysicsTune(action.patch);
    setDone((d) => ({ ...d, [idx]: "Physics updated." }));
    pushAgentLog("apply", `physics ${JSON.stringify(action.patch)}`);
  };

  const applyParkour = async (idx: number, action: AiParkourAction) => {
    setParkourEnabled(action.enabled);
    setDone((d) => ({
      ...d,
      [idx]: action.enabled ? "Parkour enabled." : "Parkour disabled.",
    }));
    pushAgentLog("apply", `parkour ${action.enabled ? "on" : "off"}`);
  };

  const applyAppearance = async (idx: number, action: AiAppearanceAction) => {
    setMeshOverride(action.meshName, action.visible);
    setDone((d) => ({
      ...d,
      [idx]: `${action.visible ? "Showing" : "Hiding"} ${action.meshName}.`,
    }));
    pushAgentLog("apply", `mesh ${action.meshName} visible=${action.visible}`);
  };

  const applyCatalog = async (idx: number, action: AiCatalogAction) => {
    const existing =
      catalog?.find((c) => c.key === action.animKey) ??
      catalogFromBaseline(action.animKey);
    if (!existing) {
      setDone((d) => ({ ...d, [idx]: "Unknown animation key." }));
      return;
    }
    const data: AnimationInput = {
      clip: existing.clip,
      category: action.category ?? existing.category,
      loop: action.loop ?? existing.loop,
      duration: existing.duration ?? null,
      label: action.label ?? existing.label ?? null,
      baked: existing.baked ?? null,
    };
    try {
      await upsertAnim.mutateAsync({ animKey: action.animKey, data });
      setDone((d) => ({ ...d, [idx]: "Catalog entry saved." }));
    } catch {
      setDone((d) => ({
        ...d,
        [idx]: "Backend offline — catalog edit needs the api-server.",
      }));
    }
  };

  return (
    <div className="rounded-lg border border-white/10 bg-black/55 backdrop-blur">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-xs font-semibold uppercase tracking-widest text-white/60 hover:text-white/90"
      >
        <span className="flex items-center gap-1.5">
          <Cpu className="h-3.5 w-3.5 text-violet-300" />
          World Agent
        </span>
        {open ? (
          <ChevronUp className="h-3.5 w-3.5" />
        ) : (
          <ChevronDown className="h-3.5 w-3.5" />
        )}
      </button>

      {open && (
        <div className="space-y-2 px-3 pb-3">
          {/* Chat transcript */}
          <div
            ref={logRef}
            className="max-h-44 space-y-1.5 overflow-y-auto rounded-md border border-white/10 bg-black/40 p-2"
          >
            {messages.length === 0 ? (
              <p className="text-[11px] leading-relaxed text-white/40">
                I see your live world: position, bindings, collider QA zones, mesh
                list, and recent logs. Try{" "}
                <span className="text-white/60">
                  “fix climb — bind a ladder clip”
                </span>
                ,{" "}
                <span className="text-white/60">
                  “skill 1 should be a heavy slam”
                </span>
                , or{" "}
                <span className="text-white/60">
                  “hide the shield mesh”
                </span>
                . I propose — you preview &amp; confirm.
              </p>
            ) : (
              messages.map((m, i) => (
                <div
                  key={i}
                  className={
                    m.role === "you"
                      ? "text-[11px] leading-snug text-sky-200"
                      : "text-[11px] leading-snug text-white/80"
                  }
                >
                  <span className="font-semibold uppercase tracking-wide text-white/40">
                    {m.role === "you" ? "You" : "AI"}
                  </span>{" "}
                  {m.text}
                </div>
              ))
            )}
            {loading && (
              <div className="flex items-center gap-1.5 text-[11px] text-white/50">
                <Loader2 className="h-3 w-3 animate-spin" />
                Thinking…
              </div>
            )}
          </div>

          {lastContext && (
            <p className="text-[10px] leading-snug text-white/35">
              Sees: pos ({lastContext.gameplay.position.map((n) => n.toFixed(1)).join(", ")})
              · {lastContext.animationLibrary.totalBakedClips} clips
              · parkour {lastContext.gameplay.parkourEnabled ? "on" : "off"}
              · {lastContext.equipment.liveMeshes.filter((m) => m.visible).length} visible meshes
            </p>
          )}

          {notice && (
            <p className="flex items-start gap-1.5 text-[10px] leading-snug text-amber-200/80">
              <WifiOff className="mt-0.5 h-3 w-3 shrink-0" />
              {notice}
            </p>
          )}

          {/* Proposed actions */}
          {actions.map((action, idx) => (
            <ActionCard
              key={idx}
              action={action}
              review={animReview[idx]}
              done={done[idx]}
              onPreview={previewCandidate}
              onPick={(cand) =>
                setAnimReview((r) => ({
                  ...r,
                  [idx]: { cand, blend: r[idx]?.blend ?? 1 },
                }))
              }
              onBlend={(blend) =>
                setAnimReview((r) => ({
                  ...r,
                  [idx]: { cand: r[idx]?.cand ?? 0, blend },
                }))
              }
              onStop={() => clearPreview()}
              onApply={() => {
                if (action.kind === "animation") void applyAnimation(idx, action);
                else if (action.kind === "locoBehavior") void applyLocoBehavior(idx, action);
                else if (action.kind === "vfx") void applyVfx(idx, action);
                else if (action.kind === "catalog") void applyCatalog(idx, action);
                else if (action.kind === "physicsTune") void applyPhysics(idx, action);
                else if (action.kind === "parkour") void applyParkour(idx, action);
                else if (action.kind === "appearance") void applyAppearance(idx, action);
              }}
            />
          ))}

          {source && actions.length === 0 && !loading && (
            <p className="text-[10px] text-white/40">
              No actionable changes proposed. Try naming an action or a colour.
            </p>
          )}

          {/* Composer */}
          <div className="flex items-center gap-1.5">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void send();
                }
              }}
              placeholder="Describe a change…"
              className="min-w-0 flex-1 rounded-md border border-white/10 bg-black/40 px-2 py-1.5 text-xs text-white/90 placeholder:text-white/30 focus:border-violet-400/50 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => void send()}
              disabled={loading || !input.trim()}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-violet-400/40 bg-violet-950/50 text-violet-200 hover:bg-violet-900/60 disabled:opacity-40"
              title="Send"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </div>
          <p className="text-[10px] text-white/30">
            Scoped to GRUDGE ID{" "}
            <span className="font-mono text-white/50">{grudgeId}</span> ·{" "}
            {bindings.source === "backend" ? "saved to backend" : "saved locally"}
          </p>
        </div>
      )}
    </div>
  );
}

// Baseline-only catalog fallback when the api-server isn't reachable, so a
// catalog edit can still resolve the clip's required fields locally.
function catalogFromBaseline(animKey: string): AnimationClip | null {
  const def = ANIM_BY_KEY[animKey];
  if (!def) return null;
  return {
    key: def.key,
    clip: def.clip,
    category: def.category,
    loop: def.loop,
    duration: def.duration ?? null,
    label: def.label ?? null,
    baked: (def.baked as string | undefined) ?? null,
    source: "baseline",
  };
}

// ── One proposed action card ──────────────────────────────────────────────────

function ActionCard({
  action,
  review,
  done,
  onPreview,
  onPick,
  onBlend,
  onStop,
  onApply,
}: {
  action: AiAction;
  review: AnimReview | undefined;
  done: string | undefined;
  onPreview: (animKey: string, baked: string, blend: number) => void;
  onPick: (cand: number) => void;
  onBlend: (blend: number) => void;
  onStop: () => void;
  onApply: () => void;
}) {
  return (
    <div className="rounded-md border border-violet-400/20 bg-violet-950/20 p-2">
      {action.kind === "animation" && (
        <AnimationCard
          title={`Animation → skill slot ${action.slot}`}
          action={action}
          review={review ?? { cand: 0, blend: action.blend }}
          onPreview={onPreview}
          onPick={onPick}
          onBlend={onBlend}
          onStop={onStop}
        />
      )}
      {action.kind === "locoBehavior" && (
        <AnimationCard
          title={`Loco behavior · ${action.behaviorId}`}
          action={{
            kind: "animation",
            slot: 1,
            blend: 1,
            candidates: action.candidates,
          }}
          review={review ?? { cand: 0, blend: 1 }}
          onPreview={onPreview}
          onPick={onPick}
          onBlend={onBlend}
          onStop={onStop}
        />
      )}
      {action.kind === "physicsTune" && (
        <div>
          <div className="text-[11px] font-medium text-white/85">Physics tune</div>
          <p className="mt-0.5 text-[10px] text-white/40">
            {Object.entries(action.patch)
              .map(([k, v]) => `${k}: ${String(v)}`)
              .join(" · ")}
          </p>
        </div>
      )}
      {action.kind === "parkour" && (
        <div>
          <div className="text-[11px] font-medium text-white/85">
            Parkour {action.enabled ? "enable" : "disable"}
          </div>
          {action.note && (
            <p className="mt-0.5 text-[10px] text-white/50">{action.note}</p>
          )}
        </div>
      )}
      {action.kind === "appearance" && (
        <div>
          <div className="text-[11px] font-medium text-white/85">
            Mesh {action.visible ? "show" : "hide"} ·{" "}
            <span className="font-mono text-white/60">{action.meshName}</span>
          </div>
          {action.note && (
            <p className="mt-0.5 text-[10px] text-white/50">{action.note}</p>
          )}
        </div>
      )}
      {action.kind === "vfx" && (
        <div>
          <div className="text-[11px] font-medium text-white/85">
            VFX · <span className="font-mono text-white/60">{action.skillId}</span>
          </div>
          {action.note && (
            <p className="mt-0.5 text-[10px] text-white/50">{action.note}</p>
          )}
          <p className="mt-0.5 text-[10px] text-white/40">
            {Object.entries(action.patch)
              .map(([k, v]) => `${k}: ${String(v)}`)
              .join(" · ")}
          </p>
        </div>
      )}
      {action.kind === "catalog" && (
        <div>
          <div className="text-[11px] font-medium text-white/85">
            Catalog ·{" "}
            <span className="font-mono text-white/60">{action.animKey}</span>
          </div>
          {action.note && (
            <p className="mt-0.5 text-[10px] text-white/50">{action.note}</p>
          )}
          <p className="mt-0.5 text-[10px] text-white/40">
            {[
              action.label !== undefined ? `label: ${action.label}` : null,
              action.category !== undefined ? `category: ${action.category}` : null,
              action.loop !== undefined ? `loop: ${action.loop}` : null,
            ]
              .filter(Boolean)
              .join(" · ") || "no metadata change"}
          </p>
        </div>
      )}

      {done ? (
        <p className="mt-2 flex items-center gap-1.5 text-[10px] font-medium text-emerald-300">
          <Check className="h-3 w-3" />
          {done}
        </p>
      ) : (
        <button
          type="button"
          onClick={onApply}
          className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-md border border-emerald-400/40 bg-emerald-950/40 px-2 py-1.5 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-900/50"
        >
          <Check className="h-3.5 w-3.5" />
          {action.kind === "animation" || action.kind === "locoBehavior"
            ? "Bind selected"
            : "Apply"}
        </button>
      )}
    </div>
  );
}

function AnimationCard({
  title,
  action,
  review,
  onPreview,
  onPick,
  onBlend,
  onStop,
}: {
  title: string;
  action: AiAnimationAction;
  review: AnimReview;
  onPreview: (animKey: string, baked: string, blend: number) => void;
  onPick: (cand: number) => void;
  onBlend: (blend: number) => void;
  onStop: () => void;
}) {
  return (
    <div>
      <div className="text-[11px] font-medium text-white/85">{title}</div>
      <div className="mt-1 space-y-1">
        {action.candidates.map((c, ci) => {
          const selected = review.cand === ci;
          return (
            <div
              key={c.animKey + ci}
              className={
                "flex items-center gap-1.5 rounded-md border px-2 py-1 " +
                (selected
                  ? "border-violet-400/60 bg-violet-900/30"
                  : "border-white/10 bg-white/5")
              }
            >
              <button
                type="button"
                onClick={() => onPick(ci)}
                className="min-w-0 flex-1 text-left"
                title={c.note ?? c.animKey}
              >
                <span className="block truncate text-xs text-white/85">
                  {c.label}
                </span>
                <span className="block truncate text-[10px] text-white/40">
                  {c.animKey}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onPick(ci);
                  onPreview(c.animKey, c.baked, review.blend);
                }}
                title="Preview on character"
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded border border-amber-400/40 bg-amber-950/50 text-amber-200 hover:bg-amber-900/60"
              >
                <Play className="h-3 w-3" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Blend slider + stop preview */}
      <div className="mt-1.5 flex items-center gap-2">
        <span className="text-[10px] uppercase tracking-wide text-white/40">
          Blend
        </span>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={review.blend}
          onChange={(e) => onBlend(Number(e.target.value))}
          className="h-1 flex-1 accent-violet-400"
        />
        <span className="w-8 text-right font-mono text-[10px] text-white/60">
          {Math.round(review.blend * 100)}%
        </span>
        <button
          type="button"
          onClick={onStop}
          title="Stop preview"
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded border border-white/15 bg-black/40 text-white/60 hover:bg-white/10"
        >
          <Square className="h-3 w-3" />
        </button>
      </div>
    </div>
  );
}
