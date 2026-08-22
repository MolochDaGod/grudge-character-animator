import { useEffect, useState } from "react";
import * as THREE from "three";
import {
  ChevronDown,
  ChevronUp,
  Flame,
  Footprints,
  Gauge,
  PersonStanding,
  Play,
  RotateCcw,
  Sparkles,
  Users,
  Wand2,
  Wind,
  Zap,
} from "lucide-react";
import {
  WEAPON_SKILL_TREES,
  castPhasesForSkill,
  type WeaponSkillNode,
} from "@workspace/game-content";
import { API_WEAPON_SKILL_TREES, CLASSES, type ClassId } from "@workspace/game-content";
import { itemIconFor, skillIconFor } from "@/lib/itemIcons";
import {
  camState,
  footIkTune,
  parkour,
  physicsTune,
  PHYSICS_TUNE_BOUNDS,
  playerPos,
  requestDummyReset,
  requestSkill,
  requestSkillVfx,
  resetFootIkTune,
  resetPhysicsTune,
  setFootIkTune,
  setParkourEnabled,
  setPhysicsTune,
} from "./worldStore";
import { FOOT_IK_BOUNDS } from "./footIkMath";
import {
  bakedClipForNode,
  elementForSkill,
  elementProfile,
  hasVfxOverride,
  isMagicalSkill,
  resetVfxConfig,
  setVfxConfig,
  skillVfxRev,
  vfxConfigFor,
  type EndAnchor,
  type SkillVfxConfig,
  type StartAnchor,
  type TravelMode,
  type VfxSkillNode,
} from "./skillVfx";

// ── In-world weapon-skill VFX editor (Task #66) ───────────────────────────────
//
// Browses every weapon's full skill tree (lucide icons only), lets you pick a
// skill and author its VFX + impact physics with live controls, and fires it on
// the live character with Test. Magical skills are auto-seeded from their defined
// ability (skillVfx.defaultVfxForSkill); you can override and persist per skill.
//
// Test/Fire: resolves the skill's anim (ANIM_BY_KEY → baked clip) and plays it on
// the character so ability → effect → animation line up, then emits the VFX cast
// at the player's position + facing. The overlay (SkillVfxOverlay) sequences the
// particles and applies the AoE knockback to the dummies.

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

// One labelled range row that edits a number on the working config.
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
      <div className="mb-0.5 flex items-center justify-between text-[10px] font-semibold uppercase tracking-widest text-white/45">
        <span>{label}</span>
        <span className="tabular-nums text-amber-200/70">{fmt(value)}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/15 accent-amber-500"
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
    <label className="flex cursor-pointer items-center justify-between gap-2 text-[11px] font-medium text-white/80">
      <span>{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        onClick={() => onChange(!on)}
        className={
          "relative h-4 w-8 shrink-0 rounded-full transition-colors " +
          (on ? "bg-amber-500" : "bg-white/20")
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
    <label className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-widest text-white/45">
      <span>{label}</span>
      <input
        type="color"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-5 w-9 cursor-pointer rounded border border-white/15 bg-transparent p-0"
      />
    </label>
  );
}

const TRAVEL_MODES: { id: TravelMode; label: string }[] = [
  { id: "none", label: "None" },
  { id: "directional", label: "Line" },
  { id: "spline", label: "Arc" },
];

// Explicit start-position anchors (where the cast emits from on the caster).
const START_ANCHORS: { id: StartAnchor; label: string }[] = [
  { id: "feet", label: "Feet" },
  { id: "hand", label: "Hand" },
  { id: "chest", label: "Chest" },
  { id: "weaponTip", label: "Weapon" },
];

// Explicit end-position anchors (where the path ends / the impact lands).
const END_ANCHORS: { id: EndAnchor; label: string }[] = [
  { id: "forward", label: "Downrange" },
  { id: "ground", label: "Ground" },
  { id: "atPlayer", label: "At caster" },
];

// A labelled segmented row of mutually-exclusive options.
function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { id: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div>
      <div className="mb-0.5 text-[10px] font-semibold uppercase tracking-widest text-white/45">
        {label}
      </div>
      <div className="flex gap-1">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            onClick={() => onChange(o.id)}
            className={
              "flex-1 rounded px-1.5 py-1 text-[10px] font-semibold transition-colors " +
              (value === o.id
                ? "bg-amber-500 text-black"
                : "bg-white/10 text-white/70 hover:bg-white/20")
            }
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

// Player facing as a unit vector (camera-forward — what the character faces at
// rest), matching GameCharacter's camFwd = (-sin yaw, -cos yaw).
function facingDir(): THREE.Vector3 {
  const yaw = camState.yaw;
  return new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
}

export function SkillVfxEditor() {
  const [open, setOpen] = useState(true);
  const [sel, setSel] = useState<Selected>(null);
  // Working copy of the selected skill's config; persisted on every edit.
  const [draft, setDraft] = useState<SkillVfxConfig | null>(null);
  const [rev, setRev] = useState(0); // re-render on external skillVfx changes

  // Load any persisted overrides once (loadSkillVfx is called by the overlay on
  // mount too; calling here is idempotent and ensures the editor sees them).
  useEffect(() => {
    void skillVfxRev.token;
  }, []);

  const selectSkill = (node: VfxSkillNode) => {
    setSel({ node });
    setDraft(vfxConfigFor(node));
  };

  // Persist + keep the working copy in sync. All edits go through here.
  const update = (mut: (c: SkillVfxConfig) => SkillVfxConfig) => {
    if (!sel || !draft) return;
    const next = mut(draft);
    setDraft(next);
    setVfxConfig(sel.node.id, next);
  };

  const resetSelected = () => {
    if (!sel) return;
    resetVfxConfig(sel.node.id);
    setDraft(vfxConfigFor(sel.node));
    setRev((n) => n + 1);
  };

  const fire = () => {
    if (!sel || !draft) return;
    // WYSIWYG: play the skill's animation WITHOUT the clip→VFX bridge (vfx=false)
    // and fire the EXACT working draft ourselves, so the preview is always this
    // skill's current edits — never another skill that happens to share the clip.
    const clip = bakedClipForNode(sel.node);
    if (clip) {
      // Caster skills: plant_seed cast-timer windup → skill strike.
      const phases = castPhasesForSkill(sel.node.id, clip);
      if (phases) {
        requestSkill(
          phases.windup,
          false,
          sel.node.id,
          1,
          phases.extend,
          phases.follow,
        );
      } else {
        requestSkill(clip, false, sel.node.id);
      }
    }
    requestSkillVfx(draft, playerPos, facingDir());
  };

  const el = sel ? elementForSkill(sel.node) : null;
  const elProf = el ? elementProfile(el) : null;

  return (
    <div className="rounded-lg border border-white/10 bg-black/55 backdrop-blur">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-xs font-semibold uppercase tracking-widest text-white/60 hover:text-white/90"
      >
        <span className="flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-fuchsia-300" />
          Skill VFX Lab
        </span>
        {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
      </button>

      {open && (
        <div className="max-h-[64vh] space-y-2 overflow-y-auto px-2 pb-3">
          {/* Dummy reset */}
          <button
            type="button"
            onClick={() => requestDummyReset()}
            className="flex w-full items-center gap-2 rounded-md border border-white/10 bg-white/5 px-2 py-1.5 text-left text-[11px] font-medium text-white/80 hover:bg-white/15"
          >
            <Users className="h-3.5 w-3.5 shrink-0 text-sky-300" />
            Respawn knockback dummies
          </button>

          {/* Skill browser — every weapon's full tree */}
          {!sel && (
            <div className="space-y-2">
              <p className="px-1 text-[10px] leading-relaxed text-white/40">
                Pick a weapon skill to author its VFX. Magical abilities are auto-seeded from
                their defined effect; mundane ones get a steel slash.
              </p>
              {API_WEAPON_SKILL_TREES.map((tree) => {
                const WIcon = itemIconFor(tree.type);
                return (
                  <div key={tree.apiId}>
                    <div className="mb-1 flex items-center gap-1.5 px-1 text-[10px] font-semibold uppercase tracking-widest text-amber-200/55">
                      <WIcon size={13} />
                      {tree.label}
                    </div>
                    <div className="space-y-1">
                      {tree.nodes.map((node) => {
                        const SIcon = skillIconFor(node.label);
                        const magical = isMagicalSkill(node);
                        return (
                          <button
                            key={node.id}
                            type="button"
                            onClick={() => selectSkill(node)}
                            title={`${node.description} · rank ${node.rank}`}
                            className="flex w-full items-center gap-2 rounded-md border border-white/10 bg-white/5 px-2 py-1.5 text-left hover:bg-white/15"
                          >
                            <SIcon size={15} className="shrink-0 text-amber-300" />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-xs font-medium text-white/85">
                                {node.label}
                              </span>
                              <span className="block truncate text-[10px] text-white/40">
                                {elementProfile(elementForSkill(node)).label} · rank {node.rank ?? 1}
                              </span>
                            </span>
                            {magical ? (
                              <Wand2 className="h-3.5 w-3.5 shrink-0 text-fuchsia-300" />
                            ) : (
                              <Zap className="h-3.5 w-3.5 shrink-0 text-white/35" />
                            )}
                            {hasVfxOverride(node.id) && (
                              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
              {CLASSES.map((cls) => (
                <div key={cls.id}>
                  <div
                    className="mb-1 flex items-center gap-1.5 px-1 text-[10px] font-semibold uppercase tracking-widest"
                    style={{ color: CLASS_COLORS[cls.id] }}
                  >
                    <Wand2 size={13} />
                    {cls.name} — Class
                  </div>
                  <div className="space-y-1">
                    {cls.tiers.flatMap((tier) =>
                      tier.skills
                        .filter((sk) => sk.animKey)
                        .map((sk) => {
                          const node: VfxSkillNode = {
                            id: sk.id,
                            label: sk.label,
                            effects: sk.effects,
                            animKey: sk.animKey,
                            description: sk.description,
                            rank: Math.max(1, Math.floor(tier.level / 5) + 1),
                          };
                          const magical = isMagicalSkill(node);
                          return (
                            <button
                              key={sk.id}
                              type="button"
                              onClick={() => selectSkill(node)}
                              title={sk.description}
                              className="flex w-full items-center gap-2 rounded-md border border-violet-500/20 bg-violet-950/20 px-2 py-1.5 text-left hover:bg-violet-900/25"
                            >
                              <Wand2 size={15} className="shrink-0 text-violet-300" />
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-xs font-medium text-white/85">
                                  {sk.label}
                                </span>
                                <span className="block truncate text-[10px] text-white/40">
                                  {elementProfile(elementForSkill(node)).label} · tier {tier.level}
                                </span>
                              </span>
                              {magical ? (
                                <Sparkles className="h-3.5 w-3.5 shrink-0 text-fuchsia-300" />
                              ) : (
                                <Zap className="h-3.5 w-3.5 shrink-0 text-white/35" />
                              )}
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

          {/* Editor for the selected skill */}
          {sel && draft && (
            <div className="space-y-2.5" key={`${sel.node.id}:${rev}`}>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSel(null)}
                  className="rounded border border-white/15 bg-black/40 px-2 py-1 text-[10px] font-semibold text-white/60 hover:bg-white/15 hover:text-white/90"
                >
                  ← All skills
                </button>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-bold text-amber-100">{sel.node.label}</div>
                  <div className="truncate text-[10px] text-white/45">
                    {elProf?.label}
                    {isMagicalSkill(sel.node) ? " · magical" : " · mundane"}
                  </div>
                </div>
                {elProf && (
                  <span
                    className="h-3.5 w-3.5 shrink-0 rounded-full border border-white/30"
                    style={{ backgroundColor: elProf.color }}
                  />
                )}
              </div>

              {/* Cast timer */}
              <Slider
                label="Cast time"
                value={draft.castTimeMs}
                min={0}
                max={2000}
                step={50}
                fmt={(v) => `${v} ms`}
                onChange={(v) => update((c) => ({ ...c, castTimeMs: v }))}
              />

              {/* Charge VFX */}
              <div className="rounded-md border border-white/10 bg-black/30 p-2 space-y-1.5">
                <Toggle
                  label="Charge wind-up"
                  on={draft.charge.enabled}
                  onChange={(v) => update((c) => ({ ...c, charge: { ...c.charge, enabled: v } }))}
                />
                {draft.charge.enabled && (
                  <>
                    <ColorRow
                      label="Color"
                      value={draft.charge.color}
                      onChange={(v) => update((c) => ({ ...c, charge: { ...c.charge, color: v } }))}
                    />
                    <Slider
                      label="Size"
                      value={draft.charge.size}
                      min={0.02}
                      max={0.25}
                      step={0.01}
                      fmt={(v) => v.toFixed(2)}
                      onChange={(v) => update((c) => ({ ...c, charge: { ...c.charge, size: v } }))}
                    />
                  </>
                )}
              </div>

              {/* Cast flash */}
              <div className="rounded-md border border-white/10 bg-black/30 p-2 space-y-1.5">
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

              {/* Slash trail */}
              <div className="rounded-md border border-white/10 bg-black/30 p-2 space-y-1.5">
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
                      label="Reach (m)"
                      value={draft.slashTrail.reach ?? 1.6}
                      min={0.3}
                      max={6}
                      step={0.1}
                      fmt={(v) => `${v.toFixed(1)}m`}
                      onChange={(v) =>
                        update((c) => ({ ...c, slashTrail: { ...c.slashTrail, reach: v } }))
                      }
                    />
                    <Slider
                      label="Arc width"
                      value={draft.slashTrail.arcDeg ?? 150}
                      min={40}
                      max={300}
                      step={5}
                      fmt={(v) => `${Math.round(v)}°`}
                      onChange={(v) =>
                        update((c) => ({ ...c, slashTrail: { ...c.slashTrail, arcDeg: v } }))
                      }
                    />
                    <Toggle
                      label="Force wave"
                      on={draft.slashTrail.wave ?? true}
                      onChange={(v) =>
                        update((c) => ({ ...c, slashTrail: { ...c.slashTrail, wave: v } }))
                      }
                    />
                    {(draft.slashTrail.wave ?? true) && (
                      <Slider
                        label="Knockback"
                        value={draft.slashTrail.knockback ?? 5}
                        min={0}
                        max={20}
                        step={0.5}
                        fmt={(v) => v.toFixed(1)}
                        onChange={(v) =>
                          update((c) => ({ ...c, slashTrail: { ...c.slashTrail, knockback: v } }))
                        }
                      />
                    )}
                  </>
                )}
              </div>

              {/* Travel */}
              <div className="rounded-md border border-white/10 bg-black/30 p-2 space-y-1.5">
                <div className="text-[10px] font-semibold uppercase tracking-widest text-amber-200/55">
                  Travel
                </div>
                <div className="flex gap-1">
                  {TRAVEL_MODES.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => update((c) => ({ ...c, travel: { ...c.travel, mode: m.id } }))}
                      className={
                        "flex-1 rounded px-1.5 py-1 text-[10px] font-semibold transition-colors " +
                        (draft.travel.mode === m.id
                          ? "bg-amber-500 text-black"
                          : "bg-white/10 text-white/70 hover:bg-white/20")
                      }
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
                <Segmented
                  label="Start position"
                  value={draft.travel.startAnchor ?? "hand"}
                  options={START_ANCHORS}
                  onChange={(v) =>
                    update((c) => ({ ...c, travel: { ...c.travel, startAnchor: v } }))
                  }
                />
                {draft.travel.mode !== "none" && (
                  <>
                    <Segmented
                      label="End position"
                      value={draft.travel.endAnchor ?? "forward"}
                      options={END_ANCHORS}
                      onChange={(v) =>
                        update((c) => ({ ...c, travel: { ...c.travel, endAnchor: v } }))
                      }
                    />
                    <ColorRow
                      label="Color"
                      value={draft.travel.color}
                      onChange={(v) => update((c) => ({ ...c, travel: { ...c.travel, color: v } }))}
                    />
                    <Slider
                      label="Distance"
                      value={draft.travel.distance}
                      min={0}
                      max={20}
                      step={0.5}
                      fmt={(v) => `${v.toFixed(1)} m`}
                      onChange={(v) =>
                        update((c) => ({ ...c, travel: { ...c.travel, distance: v } }))
                      }
                    />
                    <Slider
                      label="Speed"
                      value={draft.travel.speed}
                      min={4}
                      max={40}
                      step={1}
                      fmt={(v) => `${v} m/s`}
                      onChange={(v) => update((c) => ({ ...c, travel: { ...c.travel, speed: v } }))}
                    />
                    {draft.travel.mode === "spline" && (
                      <Slider
                        label="Arc height"
                        value={draft.travel.arc}
                        min={0}
                        max={8}
                        step={0.25}
                        fmt={(v) => `${v.toFixed(2)} m`}
                        onChange={(v) => update((c) => ({ ...c, travel: { ...c.travel, arc: v } }))}
                      />
                    )}
                  </>
                )}
              </div>

              {/* Impact + ground */}
              <div className="rounded-md border border-white/10 bg-black/30 p-2 space-y-1.5">
                <Toggle
                  label="Impact burst"
                  on={draft.impact.enabled}
                  onChange={(v) => update((c) => ({ ...c, impact: { ...c.impact, enabled: v } }))}
                />
                {draft.impact.enabled && (
                  <>
                    <ColorRow
                      label="Color"
                      value={draft.impact.color}
                      onChange={(v) => update((c) => ({ ...c, impact: { ...c.impact, color: v } }))}
                    />
                    <Slider
                      label="Size"
                      value={draft.impact.size}
                      min={0.02}
                      max={0.4}
                      step={0.01}
                      fmt={(v) => v.toFixed(2)}
                      onChange={(v) => update((c) => ({ ...c, impact: { ...c.impact, size: v } }))}
                    />
                  </>
                )}
                <Toggle
                  label="Ground ring"
                  on={draft.ground.enabled}
                  onChange={(v) => update((c) => ({ ...c, ground: { ...c.ground, enabled: v } }))}
                />
                {draft.ground.enabled && (
                  <ColorRow
                    label="Ring color"
                    value={draft.ground.color}
                    onChange={(v) => update((c) => ({ ...c, ground: { ...c.ground, color: v } }))}
                  />
                )}
              </div>

              {/* AoE + physics */}
              <div className="rounded-md border border-white/10 bg-black/30 p-2 space-y-1.5">
                <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-amber-200/55">
                  <Flame className="h-3 w-3" />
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
                <Toggle
                  label="Around player"
                  on={draft.aoe.aroundPlayer}
                  onChange={(v) => update((c) => ({ ...c, aoe: { ...c.aoe, aroundPlayer: v } }))}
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
                <Slider
                  label="Upward bias"
                  value={draft.physics.up}
                  min={0}
                  max={12}
                  step={0.25}
                  fmt={(v) => v.toFixed(2)}
                  onChange={(v) => update((c) => ({ ...c, physics: { ...c.physics, up: v } }))}
                />
                <Toggle
                  label="Distance falloff"
                  on={draft.physics.falloff}
                  onChange={(v) =>
                    update((c) => ({ ...c, physics: { ...c.physics, falloff: v } }))
                  }
                />
              </div>

              {/* Actions */}
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={fire}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-md border border-amber-400/40 bg-amber-500/25 px-2 py-2 text-xs font-bold text-amber-100 hover:bg-amber-500/40"
                >
                  <Play className="h-4 w-4" />
                  Test · Fire
                </button>
                <button
                  type="button"
                  onClick={resetSelected}
                  title="Reset to derived default"
                  className="flex items-center justify-center gap-1 rounded-md border border-white/15 bg-black/40 px-2 py-2 text-xs font-medium text-white/70 hover:bg-white/15 hover:text-white/90"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className="px-1 text-[10px] leading-relaxed text-white/40">
                Fire casts at your position + facing. Edits save instantly per skill.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Parkour training panel ────────────────────────────────────────────────────
// Toggles the parkour pass and explains the controls. Climb/grab is held key (G);
// wall-run and wall-jump are automatic against the training course walls.
export function ParkourPanel() {
  const [open, setOpen] = useState(false);
  const [on, setOn] = useState(parkour.enabled);

  const toggle = (v: boolean) => {
    setParkourEnabled(v);
    setOn(v);
  };

  return (
    <div className="rounded-lg border border-white/10 bg-black/55 backdrop-blur">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-xs font-semibold uppercase tracking-widest text-white/60 hover:text-white/90"
      >
        <span className="flex items-center gap-1.5">
          <PersonStanding className="h-3.5 w-3.5 text-emerald-300" />
          Parkour Training
        </span>
        {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
      </button>
      {open && (
        <div className="space-y-2 px-3 pb-3">
          <Toggle label="Enable parkour" on={on} onChange={toggle} />
          <div className="space-y-1 border-t border-white/10 pt-2 text-[10px] leading-relaxed text-white/55">
            <div className="flex items-center gap-1.5">
              <Footprints className="h-3 w-3 shrink-0 text-emerald-300/80" />
              <span>
                <b className="text-white/75">Wall run</b> — run forward into the corridor walls
                while airborne.
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <ChevronUp className="h-3 w-3 shrink-0 text-emerald-300/80" />
              <span>
                <b className="text-white/75">Wall jump</b> — press Space near a wall to kick off it.
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <PersonStanding className="h-3 w-3 shrink-0 text-emerald-300/80" />
              <span>
                <b className="text-white/75">Climb</b> — jump at a wall while holding{" "}
                <kbd className="rounded border border-white/15 bg-black/50 px-1 font-bold text-white/65">
                  G
                </kbd>
                , then W/S to go up/down.
              </span>
            </div>
          </div>
          <p className="text-[10px] leading-relaxed text-white/40">
            Parkour course west of spawn (x≈-22). Swim pool east (x≈10).
          </p>
        </div>
      )}
    </div>
  );
}

// ── Play-mode physics tuning (gravity + agility burst force) ───────────────────
//
// Gravity stays "normal" by default; the agility multiplier scales the burst
// speed of jump / dash / roll / dodge relative to normal run speed (default
// 1.5×). Edits apply live (GameCharacter reads the singleton each frame) and
// persist to localStorage. `rev` re-renders this panel after reset; the value
// reads come straight off the singleton so external changes stay in sync.
export function PhysicsPanel() {
  const [open, setOpen] = useState(false);
  const [, setRev] = useState(0);
  const bump = () => setRev((n) => n + 1);

  const gravity = physicsTune.gravity;
  const agility = physicsTune.agilityMult;
  const gB = PHYSICS_TUNE_BOUNDS.gravity;
  const aB = PHYSICS_TUNE_BOUNDS.agilityMult;

  return (
    <div className="rounded-lg border border-white/10 bg-black/55 backdrop-blur">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-xs font-semibold uppercase tracking-widest text-white/60 hover:text-white/90"
      >
        <span className="flex items-center gap-1.5">
          <Gauge className="h-3.5 w-3.5 text-sky-300" />
          Physics
        </span>
        {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
      </button>
      {open && (
        <div className="space-y-3 px-3 pb-3">
          <Slider
            label="Gravity"
            value={gravity}
            min={gB.min}
            max={gB.max}
            step={gB.step}
            fmt={(v) => `${v.toFixed(2)} m/s²`}
            onChange={(v) => {
              setPhysicsTune({ gravity: v });
              bump();
            }}
          />
          <Slider
            label="Agility force (× run speed)"
            value={agility}
            min={aB.min}
            max={aB.max}
            step={aB.step}
            fmt={(v) => `${v.toFixed(1)}×`}
            onChange={(v) => {
              setPhysicsTune({ agilityMult: v });
              bump();
            }}
          />
          <div className="flex items-start gap-1.5 border-t border-white/10 pt-2 text-[10px] leading-relaxed text-white/55">
            <Wind className="mt-0.5 h-3 w-3 shrink-0 text-sky-300/80" />
            <span>
              <b className="text-white/75">Agility force</b> scales the burst of jump, dash, roll and
              dodge. At 1.5× they hit ~50% harder than a normal run.
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              resetPhysicsTune();
              bump();
            }}
            className="flex w-full items-center justify-center gap-1.5 rounded-md border border-white/15 bg-white/5 py-1.5 text-[11px] font-semibold text-white/70 hover:bg-white/10 hover:text-white/90"
          >
            <RotateCcw className="h-3 w-3" />
            Reset to normal
          </button>
        </div>
      )}
    </div>
  );
}

// ── Foot-IK tuning (plant feet on ground + kit stairs) ────────────────────────
//
// Foot IK runs after the animation mixer and poses the leg bones so the feet rest
// flush on the ground / kit steps; it NEVER touches the Rapier capsule or world
// colliders (collision is unchanged). Edits apply live (the rig reads the singleton
// each frame) and persist to localStorage. Defaults + bounds come from footIkMath.ts.
export function FootIkPanel() {
  const [open, setOpen] = useState(false);
  const [, setRev] = useState(0);
  const bump = () => setRev((n) => n + 1);

  const dropB = FOOT_IK_BOUNDS.maxPelvisDrop;
  const stepB = FOOT_IK_BOUNDS.maxStep;
  const rateB = FOOT_IK_BOUNDS.weightRate;

  return (
    <div className="rounded-lg border border-white/10 bg-black/55 backdrop-blur">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-xs font-semibold uppercase tracking-widest text-white/60 hover:text-white/90"
      >
        <span className="flex items-center gap-1.5">
          <Footprints className="h-3.5 w-3.5 text-lime-300" />
          Foot Planting
        </span>
        {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
      </button>
      {open && (
        <div className="space-y-3 px-3 pb-3">
          <Toggle
            label="Enable foot IK"
            on={footIkTune.enabled}
            onChange={(v) => {
              setFootIkTune({ enabled: v });
              bump();
            }}
          />
          <Slider
            label="Max pelvis drop"
            value={footIkTune.maxPelvisDrop}
            min={dropB.min}
            max={dropB.max}
            step={dropB.step}
            fmt={(v) => `${v.toFixed(2)} m`}
            onChange={(v) => {
              setFootIkTune({ maxPelvisDrop: v });
              bump();
            }}
          />
          <Slider
            label="Max step reach"
            value={footIkTune.maxStep}
            min={stepB.min}
            max={stepB.max}
            step={stepB.step}
            fmt={(v) => `${v.toFixed(2)} m`}
            onChange={(v) => {
              setFootIkTune({ maxStep: v });
              bump();
            }}
          />
          <Slider
            label="Blend speed"
            value={footIkTune.weightRate}
            min={rateB.min}
            max={rateB.max}
            step={rateB.step}
            fmt={(v) => `${v.toFixed(1)}/s`}
            onChange={(v) => {
              setFootIkTune({ weightRate: v });
              bump();
            }}
          />
          <div className="flex items-start gap-1.5 border-t border-white/10 pt-2 text-[10px] leading-relaxed text-white/55">
            <Footprints className="mt-0.5 h-3 w-3 shrink-0 text-lime-300/80" />
            <span>
              Feet snap to the ground and kit steps. <b className="text-white/75">Pelvis drop</b>{" "}
              lets the hips sink so a foot on lower ground still reaches;{" "}
              <b className="text-white/75">step reach</b> caps how far a foot adapts.
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              resetFootIkTune();
              bump();
            }}
            className="flex w-full items-center justify-center gap-1.5 rounded-md border border-white/15 bg-white/5 py-1.5 text-[11px] font-semibold text-white/70 hover:bg-white/10 hover:text-white/90"
          >
            <RotateCcw className="h-3 w-3" />
            Reset to normal
          </button>
        </div>
      )}
    </div>
  );
}
