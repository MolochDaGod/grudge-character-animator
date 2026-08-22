import { useState, useSyncExternalStore } from "react";
import {
  ChevronDown,
  ChevronUp,
  Flame,
  Play,
  RotateCcw,
  Sparkles,
  Swords,
  Wand2,
  Zap,
} from "lucide-react";
import {
  API_WEAPON_SKILL_TREES,
  CLASSES,
  type ClassId,
  type SkillVfxProfile,
} from "@workspace/game-content";
import {
  elementForSkill,
  elementProfile,
  hasVfxOverride,
  isMagicalSkill,
  resetVfxConfig,
  setVfxConfig,
  skillVfxRev,
  vfxConfigFor,
  type VfxSkillNode,
} from "../../lib/skillVfxOverrides";
import { useEquippedWeaponSkills } from "../../hooks/useWeaponSkillHotkeys";
import { fireWeaponSkill } from "../../hooks/useWeaponSkillActions";
import { useSkillEffects } from "../../hooks/useSkillEffects";
import { useGrudgeStore } from "../../hooks/useGrudgeStore";
import { useEditorStore } from "../../hooks/useEditorStore";

type Selected = { node: VfxSkillNode } | null;

const CLASS_COLORS: Record<ClassId, string> = {
  mage: "#8b5cf6",
  priest: "#fde68a",
  warrior: "#ef4444",
  raider: "#f97316",
  ranger: "#22c55e",
  thief: "#64748b",
  worge: "#f59e0b",
  verduror: "#34d399",
};

function Slider({
  label,
  value,
  min,
  max,
  step,
  fmt,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  fmt: (v: number) => string;
  onChange: (v: number) => void;
}) {
  return (
    <div>
      <div className="mb-0.5 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-500">
        <span>{label}</span>
        <span className="tabular-nums text-amber-300/80">{fmt(value)}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-slate-700 accent-amber-500"
      />
    </div>
  );
}

function Toggle({
  label,
  on,
  onChange,
}: {
  label: string;
  on: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-2 text-[11px] text-slate-300">
      <span>{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        onClick={() => onChange(!on)}
        className={
          "relative h-4 w-8 shrink-0 rounded-full transition-colors " +
          (on ? "bg-amber-500" : "bg-slate-600")
        }
      >
        <span
          className={
            "absolute top-0.5 h-3 w-3 rounded-full bg-white transition-all " +
            (on ? "left-[1.125rem]" : "left-0.5")
          }
        />
      </button>
    </label>
  );
}

function ColorRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
      <span>{label}</span>
      <input
        type="color"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-5 w-9 cursor-pointer rounded border border-slate-600 bg-transparent p-0"
      />
    </label>
  );
}

/**
 * Canonical weapon-skill VFX editor — ported from /world SkillVfxEditor.
 * Overrides persist to `grudge:world:skillVfx` (shared with live game).
 */
export function SkillVfxEditor() {
  const [open, setOpen] = useState(true);
  const [sel, setSel] = useState<Selected>(null);
  const [draft, setDraft] = useState<SkillVfxProfile | null>(null);
  const equipped = useEquippedWeaponSkills();
  const classId = useGrudgeStore((s) => s.classId);

  useSyncExternalStore(
    (cb) => {
      const t = skillVfxRev.token;
      const id = setInterval(() => {
        if (skillVfxRev.token !== t) cb();
      }, 200);
      return () => clearInterval(id);
    },
    () => skillVfxRev.token,
    () => skillVfxRev.token,
  );

  const selectSkill = (node: VfxSkillNode) => {
    setSel({ node });
    setDraft(vfxConfigFor(node));
    useEditorStore.getState().select({ kind: "skill", name: node.label });
  };

  const update = (mut: (c: SkillVfxProfile) => SkillVfxProfile) => {
    if (!sel || !draft) return;
    const next = mut(draft);
    setDraft(next);
    setVfxConfig(sel.node.id, next);
  };

  const resetSelected = () => {
    if (!sel) return;
    resetVfxConfig(sel.node.id);
    setDraft(vfxConfigFor(sel.node));
  };

  const fire = () => {
    if (!sel || !draft) return;
    const color =
      draft.impact.enabled ? draft.impact.color : draft.cast.enabled ? draft.cast.color : "#f59e0b";

    const ws = equipped.find((s) => s.id === sel.node.id);
    if (ws) {
      fireWeaponSkill(ws);
    } else if (classId) {
      useSkillEffects.getState().fire(
        {
          id: sel.node.id,
          n: sel.node.label,
          i: "✦",
          d: sel.node.description,
          icon: "",
          stats: { dmg: 0, type: "magical" },
        },
        { classId, tier: 0, color },
      );
    }

    if (draft.aoe.radius > 0 && draft.physics.impulse > 0) {
      useEditorStore.getState().patchImpactLab({
        aoeRadius: draft.aoe.radius,
        aoeImpulse: draft.physics.impulse,
        aoeUp: draft.physics.up,
        falloff: draft.physics.falloff,
        showAoeRing: true,
      });
      useEditorStore.getState().triggerExplosion(0, 2.5);
    }
  };

  const el = sel ? elementForSkill(sel.node) : null;
  const elProf = el ? elementProfile(el) : null;

  return (
    <div className="rounded-lg border border-fuchsia-500/20 bg-slate-900/60">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-xs font-semibold uppercase tracking-wider text-fuchsia-200/70 hover:text-fuchsia-100"
      >
        <span className="flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5" />
          Skill VFX Editor
        </span>
        {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
      </button>

      {open && (
        <div className="max-h-[50vh] space-y-2 overflow-y-auto px-2 pb-3">
          {!sel && (
            <div className="space-y-2">
              <p className="px-1 text-[10px] leading-relaxed text-slate-500">
                Author per-skill VFX + impact physics. Overrides sync with /world via localStorage.
              </p>
              {API_WEAPON_SKILL_TREES.map((tree) => (
                <div key={tree.apiId}>
                  <div className="mb-1 flex items-center gap-1.5 px-1 text-[10px] font-semibold uppercase tracking-wider text-amber-200/55">
                    <Swords size={12} />
                    {tree.label}
                  </div>
                  <div className="space-y-0.5">
                    {tree.nodes.map((node) => (
                      <button
                        key={node.id}
                        type="button"
                        onClick={() => selectSkill(node)}
                        className="flex w-full items-center gap-2 rounded border border-slate-700/50 bg-slate-800/40 px-2 py-1.5 text-left hover:bg-slate-700/50"
                      >
                        {isMagicalSkill(node) ? (
                          <Wand2 size={14} className="shrink-0 text-fuchsia-400" />
                        ) : (
                          <Zap size={14} className="shrink-0 text-slate-500" />
                        )}
                        <span className="min-w-0 flex-1 truncate text-[11px] text-slate-200">
                          {node.label}
                        </span>
                        {hasVfxOverride(node.id) && (
                          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
              {CLASSES.map((cls) => (
                <div key={cls.id}>
                  <div
                    className="mb-1 flex items-center gap-1.5 px-1 text-[10px] font-semibold uppercase tracking-wider"
                    style={{ color: CLASS_COLORS[cls.id] }}
                  >
                    <Wand2 size={12} />
                    {cls.name}
                  </div>
                  <div className="space-y-0.5">
                    {cls.tiers.flatMap((tier) =>
                      tier.skills
                        .filter((sk) => sk.animKey)
                        .map((sk) => {
                          const node: VfxSkillNode = {
                            id: sk.id,
                            label: sk.label,
                            effects: sk.effects,
                            animKey: sk.animKey!,
                            description: sk.description,
                            rank: Math.max(1, Math.floor(tier.level / 5) + 1),
                          };
                          return (
                            <button
                              key={sk.id}
                              type="button"
                              onClick={() => selectSkill(node)}
                              className="flex w-full items-center gap-2 rounded border border-violet-500/15 bg-violet-950/20 px-2 py-1.5 text-left hover:bg-violet-900/30"
                            >
                              <Wand2 size={14} className="shrink-0 text-violet-400" />
                              <span className="min-w-0 flex-1 truncate text-[11px] text-slate-200">
                                {sk.label}
                              </span>
                              {hasVfxOverride(sk.id) && (
                                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
                              )}
                            </button>
                          );
                        }),
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {sel && draft && (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSel(null)}
                  className="rounded border border-slate-600 bg-slate-800 px-2 py-1 text-[10px] font-semibold text-slate-400 hover:text-slate-200"
                >
                  ← All skills
                </button>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-bold text-amber-100">{sel.node.label}</div>
                  <div className="truncate text-[10px] text-slate-500">
                    {elProf?.label}
                    {isMagicalSkill(sel.node) ? " · magical" : " · mundane"}
                  </div>
                </div>
                {elProf && (
                  <span
                    className="h-3.5 w-3.5 shrink-0 rounded-full border border-slate-600"
                    style={{ backgroundColor: elProf.color }}
                  />
                )}
              </div>

              <Slider
                label="Cast time"
                value={draft.castTimeMs}
                min={0}
                max={2000}
                step={50}
                fmt={(v) => `${v} ms`}
                onChange={(v) => update((c) => ({ ...c, castTimeMs: v }))}
              />

              <div className="rounded border border-slate-700/50 bg-slate-800/40 p-2 space-y-1.5">
                <Toggle
                  label="Cast flash"
                  on={draft.cast.enabled}
                  onChange={(v) => update((c) => ({ ...c, cast: { ...c.cast, enabled: v } }))}
                />
                {draft.cast.enabled && (
                  <>
                    <ColorRow
                      label="Color"
                      value={draft.cast.color}
                      onChange={(v) => update((c) => ({ ...c, cast: { ...c.cast, color: v } }))}
                    />
                    <Slider
                      label="Size"
                      value={draft.cast.size}
                      min={0.02}
                      max={0.25}
                      step={0.01}
                      fmt={(v) => v.toFixed(2)}
                      onChange={(v) => update((c) => ({ ...c, cast: { ...c.cast, size: v } }))}
                    />
                  </>
                )}
              </div>

              <div className="rounded border border-slate-700/50 bg-slate-800/40 p-2 space-y-1.5">
                <Toggle
                  label="Slash trail"
                  on={draft.slashTrail.enabled}
                  onChange={(v) =>
                    update((c) => ({ ...c, slashTrail: { ...c.slashTrail, enabled: v } }))
                  }
                />
                {draft.slashTrail.enabled && (
                  <>
                    <ColorRow
                      label="Color"
                      value={draft.slashTrail.color}
                      onChange={(v) =>
                        update((c) => ({ ...c, slashTrail: { ...c.slashTrail, color: v } }))
                      }
                    />
                    <Slider
                      label="Reach"
                      value={draft.slashTrail.reach}
                      min={0.3}
                      max={6}
                      step={0.1}
                      fmt={(v) => `${v.toFixed(1)}m`}
                      onChange={(v) =>
                        update((c) => ({ ...c, slashTrail: { ...c.slashTrail, reach: v } }))
                      }
                    />
                  </>
                )}
              </div>

              <div className="rounded border border-slate-700/50 bg-slate-800/40 p-2 space-y-1.5">
                <Toggle
                  label="Impact burst"
                  on={draft.impact.enabled}
                  onChange={(v) => update((c) => ({ ...c, impact: { ...c.impact, enabled: v } }))}
                />
                {draft.impact.enabled && (
                  <ColorRow
                    label="Color"
                    value={draft.impact.color}
                    onChange={(v) => update((c) => ({ ...c, impact: { ...c.impact, color: v } }))}
                  />
                )}
              </div>

              <div className="rounded border border-orange-500/20 bg-orange-950/20 p-2 space-y-1.5">
                <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-orange-200/70">
                  <Flame size={12} />
                  AoE knockback
                </div>
                <Slider
                  label="Radius"
                  value={draft.aoe.radius}
                  min={0}
                  max={12}
                  step={0.5}
                  fmt={(v) => `${v.toFixed(1)} m`}
                  onChange={(v) => update((c) => ({ ...c, aoe: { ...c.aoe, radius: v } }))}
                />
                <Slider
                  label="Impulse"
                  value={draft.physics.impulse}
                  min={0}
                  max={30}
                  step={0.5}
                  fmt={(v) => v.toFixed(1)}
                  onChange={(v) => update((c) => ({ ...c, physics: { ...c.physics, impulse: v } }))}
                />
              </div>

              <div className="flex gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={fire}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded bg-amber-500/90 py-1.5 text-[11px] font-bold text-black hover:bg-amber-400"
                >
                  <Play size={13} />
                  Test on character
                </button>
                <button
                  type="button"
                  onClick={resetSelected}
                  className="flex items-center gap-1 rounded border border-slate-600 px-2 py-1.5 text-[10px] text-slate-400 hover:text-slate-200"
                  title="Reset to derived default"
                >
                  <RotateCcw size={12} />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}