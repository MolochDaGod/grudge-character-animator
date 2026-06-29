import { useMemo, useState } from "react";
import { Star, Repeat, Play } from "lucide-react";
import { useCharacterStore } from "../../hooks/useCharacterStore";
import { useGameContent } from "../../hooks/useGameContent";
import { resolveViewerLoadout } from "../../lib/viewerLoadout";
import {
  arsenalWeapons,
  labelForType,
  typesPresent,
  type ArsenalMode,
} from "../../lib/weaponArsenal";
import type { EffectDef, SkillDef, WeaponContentDef } from "../../types/gameContent";
import { WEAPON_REGISTRY, WEAPON_TYPE_COLORS, animPackForWeapon, combatForWeapon, gripForWeapon } from "../../types/weapons";
import type { WeaponType, WeaponDef, WeaponDamageRole } from "../../types/weapons";
import { WEAPON_PACKS, LOCOMOTION_ANIMS, type AnimationClip } from "../../types/animations";

/** Combat pack a weapon loads when equipped (label + anim count), if any. */
function packInfoFor(w: WeaponDef): { label: string; count: number } | null {
  const id = animPackForWeapon(w);
  if (id === "unarmed") return null;
  const pack = WEAPON_PACKS.find((p) => p.weapon === id);
  return pack ? { label: pack.label, count: pack.anims.length } : null;
}

const HAND_BADGE: Record<string, string> = {
  right: "1H",
  left:  "1H",
  both:  "2H",
  off:   "Off",
};

const HAND_BADGE_COLOR: Record<string, string> = {
  right: "bg-amber-600",
  left:  "bg-amber-600",
  both:  "bg-indigo-600",
  off:   "bg-sky-600",
};

function getAttachmentLabel(weaponId: string | null): string | null {
  if (!weaponId) return null;
  const def = WEAPON_REGISTRY.find((w) => w.id === weaponId);
  if (!def) return null;
  if (def.hands === 2) return "Attached to: Bip001 R Hand + Bip001 L Hand";
  if (def.hand === "off") return "Attached to: Bip001 L Hand";
  return "Attached to: Bip001 R Hand";
}

type Vec3 = [number, number, number];

/** Three labelled X/Y/Z range+number rows for a position or rotation vector. */
function GripVec3({
  label,
  value,
  kind,
  onChange,
}: {
  label: string;
  value: Vec3;
  kind: "pos" | "rot";
  onChange: (v: Vec3) => void;
}) {
  const min = kind === "pos" ? -1 : -180;
  const max = kind === "pos" ? 1 : 180;
  const step = kind === "pos" ? 0.005 : 1;
  const axes = ["X", "Y", "Z"] as const;
  return (
    <div className="flex flex-col gap-1">
      <div className="text-[9px] font-semibold uppercase tracking-wider text-slate-400">
        {label}
        <span className="text-slate-600 normal-case font-normal">
          {" "}
          ({kind === "pos" ? "units" : "deg"})
        </span>
      </div>
      {axes.map((ax, i) => (
        <div key={ax} className="flex items-center gap-1.5">
          <span className="text-[9px] w-2.5 text-slate-500">{ax}</span>
          <input
            type="range"
            min={min}
            max={max}
            step={step}
            value={value[i]}
            onChange={(e) => {
              const next = [...value] as Vec3;
              next[i] = parseFloat(e.target.value);
              onChange(next);
            }}
            className="flex-1 h-1 accent-amber-500"
          />
          <input
            type="number"
            min={min}
            max={max}
            step={step}
            value={Number(value[i].toFixed(kind === "pos" ? 3 : 0))}
            onChange={(e) => {
              const next = [...value] as Vec3;
              next[i] = parseFloat(e.target.value) || 0;
              onChange(next);
            }}
            className="w-12 text-[9px] bg-slate-800 border border-slate-700 rounded px-1 py-0.5 text-slate-200"
          />
        </div>
      ))}
    </div>
  );
}

/**
 * Live grip / stow offset editor for the equipped weapon. The 3D sandbox can't
 * always be eyeballed by the agent, so this lets the USER dial in how a weapon
 * sits in the hand (primary + 2H secondary grip) and on the quiver socket when
 * stowed. Edits apply live and persist to localStorage; "Copy" emits a
 * weapons.ts snippet so good values can be baked in as the new default.
 */
function GripTuner({ def }: { def: WeaponDef }) {
  const weaponOffsets = useCharacterStore((s) => s.weaponOffsets);
  const setWeaponOffset = useCharacterStore((s) => s.setWeaponOffset);
  const resetWeaponOffset = useCharacterStore((s) => s.resetWeaponOffset);
  const weaponTypeOffsets = useCharacterStore((s) => s.weaponTypeOffsets);
  const setWeaponTypeOffset = useCharacterStore((s) => s.setWeaponTypeOffset);
  const resetWeaponTypeOffset = useCharacterStore((s) => s.resetWeaponTypeOffset);
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [applied, setApplied] = useState(false);

  const ov = weaponOffsets[def.id] ?? {};
  const tov = weaponTypeOffsets[def.type] ?? {};
  // Effective grip = per-weapon override ?? per-TYPE override ?? weapons.ts default.
  const grip = gripForWeapon(def);
  const is2H = def.hands === 2;
  const Z: Vec3 = [0, 0, 0];
  const primaryPos = (ov.pos ?? tov.pos ?? grip.posOffset ?? Z) as Vec3;
  const primaryRot = (ov.rot ?? tov.rot ?? grip.rotOffset ?? Z) as Vec3;
  const secPos = (ov.lhPos ?? tov.lhPos ?? grip.lhPosOffset ?? Z) as Vec3;
  const secRot = (ov.lhRot ?? tov.lhRot ?? grip.lhRotOffset ?? Z) as Vec3;
  const stowPos = (ov.stowPos ?? tov.stowPos ?? [0, 0.12, -0.1]) as Vec3;
  const stowRot = (ov.stowRot ?? tov.stowRot ?? [0, 0, 155]) as Vec3;
  const hasOverride = Object.keys(ov).length > 0;
  const hasTypeOverride = Object.keys(tov).length > 0;
  const typeLabel = labelForType(def.type);

  // Push the current grip down to the whole TYPE so every weapon of this type
  // inherits one consistent pose (the core "tune one → all match" workflow).
  const applyToType = () => {
    setWeaponTypeOffset(def.type, {
      pos: primaryPos,
      rot: primaryRot,
      ...(is2H ? { lhPos: secPos, lhRot: secRot } : {}),
    });
    setApplied(true);
    setTimeout(() => setApplied(false), 1500);
  };

  const copySnippet = () => {
    const fmt = (v: Vec3, deg = false) =>
      `[${v.map((n) => (deg ? Math.round(n) : Number(n.toFixed(3)))).join(", ")}]`;
    // Emit a WEAPON_TYPE_GRIP snippet so a good per-type grip can be baked in as
    // the shared default for every weapon of this type in weapons.ts.
    const lines = [
      `// ${typeLabel} — paste into WEAPON_TYPE_GRIP["${def.type}"] in weapons.ts`,
      `${def.type}: { posOffset: ${fmt(primaryPos)}, rotOffset: ${fmt(primaryRot, true)}${
        is2H ? `, lhPosOffset: ${fmt(secPos)}, lhRotOffset: ${fmt(secRot, true)}` : ""
      } },`,
    ];
    void navigator.clipboard?.writeText(lines.join("\n"));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="flex-shrink-0 rounded bg-slate-800/40 border border-slate-700/50">
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between px-2 py-1.5 text-left"
      >
        <span className="text-[10px] font-semibold uppercase tracking-wider text-sky-300/80">
          Grip Tuning {hasOverride && <span className="text-amber-400">•</span>}
        </span>
        <span className="text-[10px] text-slate-500">{open ? "▾" : "▸"}</span>
      </button>
      {open && (
        <div className="px-2 pb-2 flex flex-col gap-2.5">
          <p className="text-[9px] text-slate-500 leading-snug">
            Adjust how this weapon sits in the hand and on the back. Changes apply
            live and are saved on this device.
          </p>

          <GripVec3
            label="In-hand · position"
            value={primaryPos}
            kind="pos"
            onChange={(v) => setWeaponOffset(def.id, { pos: v })}
          />
          <GripVec3
            label="In-hand · rotation"
            value={primaryRot}
            kind="rot"
            onChange={(v) => setWeaponOffset(def.id, { rot: v })}
          />

          {is2H && (
            <>
              <GripVec3
                label="Off-hand (2H) · position"
                value={secPos}
                kind="pos"
                onChange={(v) => setWeaponOffset(def.id, { lhPos: v })}
              />
              <GripVec3
                label="Off-hand (2H) · rotation"
                value={secRot}
                kind="rot"
                onChange={(v) => setWeaponOffset(def.id, { lhRot: v })}
              />
            </>
          )}

          <div className="border-t border-slate-700/50 pt-2 flex flex-col gap-2.5">
            <GripVec3
              label="Stowed (quiver) · position"
              value={stowPos}
              kind="pos"
              onChange={(v) => setWeaponOffset(def.id, { stowPos: v })}
            />
            <GripVec3
              label="Stowed (quiver) · rotation"
              value={stowRot}
              kind="rot"
              onChange={(v) => setWeaponOffset(def.id, { stowRot: v })}
            />
          </div>

          {/* Per-TYPE grip — apply this in-hand grip to EVERY weapon of this type */}
          <div className="border-t border-slate-700/50 pt-2 flex flex-col gap-1.5">
            <div className="text-[9px] font-semibold uppercase tracking-wider text-emerald-300/80">
              Whole type · {typeLabel}
              {hasTypeOverride && <span className="text-amber-400"> •</span>}
            </div>
            <p className="text-[9px] text-slate-500 leading-snug">
              Apply this in-hand grip to every {typeLabel.toLowerCase()} (all races) so
              the whole type sits consistently. A per-weapon tweak above still wins.
            </p>
            <div className="flex gap-1.5">
              <button
                onClick={applyToType}
                className="flex-1 px-2 py-1 rounded text-[10px] font-semibold bg-emerald-700/70 text-emerald-100 hover:bg-emerald-600 transition-colors"
              >
                {applied ? "Applied to all!" : `Apply to all ${typeLabel.toLowerCase()}`}
              </button>
              <button
                onClick={() => resetWeaponTypeOffset(def.type)}
                disabled={!hasTypeOverride}
                className={`px-2 py-1 rounded text-[10px] font-semibold transition-colors ${
                  hasTypeOverride
                    ? "bg-slate-700 text-slate-300 hover:bg-red-900 hover:text-red-200"
                    : "bg-slate-800 text-slate-600 cursor-not-allowed"
                }`}
              >
                Reset type
              </button>
            </div>
          </div>

          <div className="flex gap-1.5">
            <button
              onClick={copySnippet}
              className="flex-1 px-2 py-1 rounded text-[10px] font-semibold bg-sky-700/70 text-sky-100 hover:bg-sky-600 transition-colors"
            >
              {copied ? "Copied!" : "Copy type grip"}
            </button>
            <button
              onClick={() => resetWeaponOffset(def.id)}
              disabled={!hasOverride}
              className={`px-2 py-1 rounded text-[10px] font-semibold transition-colors ${
                hasOverride
                  ? "bg-slate-700 text-slate-300 hover:bg-red-900 hover:text-red-200"
                  : "bg-slate-800 text-slate-600 cursor-not-allowed"
              }`}
            >
              Reset
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** One labelled range + number row for a single scalar aim value. */
function AimSlider({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="text-[9px] w-20 text-slate-400">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="flex-1 h-1 accent-cyan-500"
      />
      <input
        type="number"
        min={min}
        max={max}
        step={step}
        value={Number(value.toFixed(3))}
        onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
        className="w-12 text-[9px] bg-slate-800 border border-slate-700 rounded px-1 py-0.5 text-slate-200"
      />
    </div>
  );
}

const AIM_ROLES: { id: WeaponDamageRole; label: string }[] = [
  { id: "blade", label: "Blade (slash edge)" },
  { id: "pierce", label: "Pierce (thrust point)" },
  { id: "blunt", label: "Blunt (impact head)" },
  { id: "shield", label: "Shield (block face)" },
  { id: "none", label: "None (no aim)" },
];

/**
 * Combat-aim tuner. The aim TARGET (forward/height/side), blend weight, and
 * toggles are GLOBAL (one invisible point every weapon/projectile aims at). The
 * damage ROLE + tip/edge markers are PER-WEAPON overrides (fall back to the
 * weapons.ts `combat` block / geometry auto-detection). WebGL is unverifiable by
 * the agent, so everything is live + persisted and the debug gizmos visualise it.
 */
function AimTuner({ def }: { def: WeaponDef }) {
  const weaponAim = useCharacterStore((s) => s.weaponAim);
  const setWeaponAim = useCharacterStore((s) => s.setWeaponAim);
  const resetWeaponAim = useCharacterStore((s) => s.resetWeaponAim);
  const weaponOffsets = useCharacterStore((s) => s.weaponOffsets);
  const setWeaponOffset = useCharacterStore((s) => s.setWeaponOffset);
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const ov = weaponOffsets[def.id] ?? {};
  const spec = combatForWeapon(def);
  const role = ov.role ?? spec.role;

  const copySnippet = () => {
    const fmt = (v?: [number, number, number]) =>
      v ? `[${v.map((n) => Number(n.toFixed(3))).join(", ")}]` : undefined;
    const lines = [
      `// ${def.label} — paste into its WEAPON_REGISTRY entry in weapons.ts`,
      `combat: {`,
      `  role: "${role}",`,
    ];
    const tip = fmt(ov.tip ?? spec.tipLocal);
    const edge = fmt(ov.edge ?? spec.edgeAxis);
    if (tip) lines.push(`  tipLocal: ${tip},`);
    if (edge) lines.push(`  edgeAxis: ${edge},`);
    lines.push(`},`);
    void navigator.clipboard?.writeText(lines.join("\n"));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="flex-shrink-0 rounded bg-slate-800/40 border border-slate-700/50">
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between px-2 py-1.5 text-left"
      >
        <span className="text-[10px] font-semibold uppercase tracking-wider text-cyan-300/80">
          Combat Aim {ov.role && <span className="text-amber-400">•</span>}
        </span>
        <span className="text-[10px] text-slate-500">{open ? "▾" : "▸"}</span>
      </button>
      {open && (
        <div className="px-2 pb-2 flex flex-col gap-2.5">
          <p className="text-[9px] text-slate-500 leading-snug">
            During attacks this weapon rotates so its damage part aims at an
            invisible target. Toggle debug to see the target / tip / edge gizmos.
          </p>

          {/* Per-weapon damage role */}
          <div className="flex items-center gap-1.5">
            <span className="text-[9px] w-20 text-slate-400">Damage role</span>
            <select
              value={role}
              onChange={(e) =>
                setWeaponOffset(def.id, {
                  role: e.target.value as WeaponDamageRole,
                })
              }
              className="flex-1 text-[10px] bg-slate-800 border border-slate-700 rounded px-1 py-0.5 text-slate-200"
            >
              {AIM_ROLES.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>

          {/* Global aim target + blend */}
          <div className="border-t border-slate-700/50 pt-2 flex flex-col gap-1.5">
            <div className="text-[9px] font-semibold uppercase tracking-wider text-slate-400">
              Aim target <span className="text-slate-600 normal-case font-normal">(shared, model-local)</span>
            </div>
            <AimSlider
              label="Forward (+Z)"
              value={weaponAim.forward}
              min={-1}
              max={3}
              step={0.01}
              onChange={(v) => setWeaponAim({ forward: v })}
            />
            <AimSlider
              label="Height (Y)"
              value={weaponAim.height}
              min={0}
              max={2.5}
              step={0.01}
              onChange={(v) => setWeaponAim({ height: v })}
            />
            <AimSlider
              label="Side (X)"
              value={weaponAim.side}
              min={-1.5}
              max={1.5}
              step={0.01}
              onChange={(v) => setWeaponAim({ side: v })}
            />
            <AimSlider
              label="Aim weight"
              value={weaponAim.weight}
              min={0}
              max={1}
              step={0.01}
              onChange={(v) => setWeaponAim({ weight: v })}
            />
          </div>

          {/* Toggles */}
          <div className="flex flex-col gap-1.5">
            <label className="flex items-center gap-2 text-[10px] text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={weaponAim.attackOnly}
                onChange={(e) => setWeaponAim({ attackOnly: e.target.checked })}
                className="accent-cyan-500"
              />
              Aim only during attacks (shields always block)
            </label>
            <label className="flex items-center gap-2 text-[10px] text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={weaponAim.showDebug}
                onChange={(e) => setWeaponAim({ showDebug: e.target.checked })}
                className="accent-cyan-500"
              />
              Show debug gizmos (target / tip / edge)
            </label>
          </div>

          <div className="flex gap-1.5">
            <button
              onClick={copySnippet}
              className="flex-1 px-2 py-1 rounded text-[10px] font-semibold bg-cyan-700/70 text-cyan-100 hover:bg-cyan-600 transition-colors"
            >
              {copied ? "Copied!" : "Copy weapons.ts"}
            </button>
            <button
              onClick={() => {
                resetWeaponAim();
                setWeaponOffset(def.id, { role: undefined, tip: undefined, edge: undefined });
              }}
              className="px-2 py-1 rounded text-[10px] font-semibold bg-slate-700 text-slate-300 hover:bg-red-900 hover:text-red-200 transition-colors"
            >
              Reset
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Bow draw-hand IK tuner (bows only). Drives the draw hand onto the middle of the
 * bowstring (the nock) during a bow draw/attack with two-bone arm IK instead of
 * letting the string stretch to wherever the baked clip leaves the hand. The
 * elbow bend is auto-derived from the live arm bone lengths (never hardcoded);
 * since WebGL is unverifiable by the agent, every dial is live + persisted and a
 * debug marker shows the nock target.
 */
function BowIkTuner() {
  const bowIk = useCharacterStore((s) => s.bowIk);
  const setBowIk = useCharacterStore((s) => s.setBowIk);
  const resetBowIk = useCharacterStore((s) => s.resetBowIk);
  const [open, setOpen] = useState(false);

  return (
    <div className="flex-shrink-0 rounded bg-slate-800/40 border border-slate-700/50">
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between px-2 py-1.5 text-left"
      >
        <span className="text-[10px] font-semibold uppercase tracking-wider text-cyan-300/80">
          Draw-Hand IK {!bowIk.enabled && <span className="text-slate-500">(off)</span>}
        </span>
        <span className="text-[10px] text-slate-500">{open ? "▾" : "▸"}</span>
      </button>
      {open && (
        <div className="px-2 pb-2 flex flex-col gap-2.5">
          <p className="text-[9px] text-slate-500 leading-snug">
            During a bow draw/attack the draw hand is pulled onto the middle of the
            string (the nock) with two-bone arm IK. The nock pulls back toward the
            draw shoulder as the bow is drawn; the elbow bend is derived from the
            live arm length.
          </p>

          <label className="flex items-center gap-2 text-[10px] text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={bowIk.enabled}
              onChange={(e) => setBowIk({ enabled: e.target.checked })}
              className="accent-cyan-500"
            />
            Enable draw-hand IK
          </label>

          <div className="border-t border-slate-700/50 pt-2 flex flex-col gap-1.5">
            <AimSlider
              label="Draw strength"
              value={bowIk.drawStrength}
              min={0}
              max={1.5}
              step={0.01}
              onChange={(v) => setBowIk({ drawStrength: v })}
            />
            <AimSlider
              label="Anchor raise"
              value={bowIk.anchorRaise}
              min={-0.3}
              max={0.5}
              step={0.01}
              onChange={(v) => setBowIk({ anchorRaise: v })}
            />
            <AimSlider
              label="IK weight"
              value={bowIk.ikWeight}
              min={0}
              max={1}
              step={0.01}
              onChange={(v) => setBowIk({ ikWeight: v })}
            />
          </div>

          <label className="flex items-center gap-2 text-[10px] text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={bowIk.showDebug}
              onChange={(e) => setBowIk({ showDebug: e.target.checked })}
              className="accent-cyan-500"
            />
            Show nock marker
          </label>

          <button
            onClick={resetBowIk}
            className="px-2 py-1 rounded text-[10px] font-semibold bg-slate-700 text-slate-300 hover:bg-red-900 hover:text-red-200 transition-colors"
          >
            Reset
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * Combat trainer panel. Turns the weapon-aim seam into real interaction: a
 * training dummy sits at the shared aim target, weapons land hits when their
 * auto-detected tip sweeps through it, and an equipped shield blocks the dummy's
 * counter-strikes. All dials are opt-in/neutral-by-default and persisted (WebGL
 * is unverifiable by the agent), with a live hit/block tally.
 */
function CombatPanel() {
  const combat = useCharacterStore((s) => s.combat);
  const setCombat = useCharacterStore((s) => s.setCombat);
  const resetCombat = useCharacterStore((s) => s.resetCombat);
  const stats = useCharacterStore((s) => s.combatStats);
  const resetStats = useCharacterStore((s) => s.resetCombatStats);
  const triggerStrike = useCharacterStore((s) => s.triggerIncomingStrike);
  const [open, setOpen] = useState(false);

  return (
    <div className="flex-shrink-0 rounded bg-slate-800/40 border border-slate-700/50">
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between px-2 py-1.5 text-left"
      >
        <span className="text-[10px] font-semibold uppercase tracking-wider text-rose-300/80">
          Combat Trainer {combat.enabled && <span className="text-emerald-400">•</span>}
        </span>
        <span className="text-[10px] text-slate-500">{open ? "▾" : "▸"}</span>
      </button>
      {open && (
        <div className="px-2 pb-2 flex flex-col gap-2.5">
          <p className="text-[9px] text-slate-500 leading-snug">
            A training dummy sits where weapons aim. During attacks the weapon's
            damage tip lands hits on it; an equipped shield blocks the dummy's
            counter-strikes. Tallies update live below.
          </p>

          {/* Enable */}
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={combat.enabled}
              onChange={(e) => setCombat({ enabled: e.target.checked })}
              className="accent-rose-500"
            />
            <span className="text-[10px] text-slate-300 font-medium">
              Enable combat (show dummy)
            </span>
          </label>

          {/* Live tally */}
          <div className="grid grid-cols-3 gap-1 text-center">
            <div className="rounded bg-slate-900/60 py-1">
              <div className="text-[13px] font-bold text-cyan-300">{stats.hits}</div>
              <div className="text-[8px] uppercase tracking-wider text-slate-500">Hits</div>
            </div>
            <div className="rounded bg-slate-900/60 py-1">
              <div className="text-[13px] font-bold text-sky-300">{stats.blocks}</div>
              <div className="text-[8px] uppercase tracking-wider text-slate-500">Blocks</div>
            </div>
            <div className="rounded bg-slate-900/60 py-1">
              <div className="text-[13px] font-bold text-rose-400">{stats.taken}</div>
              <div className="text-[8px] uppercase tracking-wider text-slate-500">Taken</div>
            </div>
          </div>

          {/* Dials */}
          <AimSlider
            label="Hit radius"
            value={combat.hitRadius}
            min={0.1}
            max={1}
            step={0.01}
            onChange={(v) => setCombat({ hitRadius: v })}
          />

          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={combat.autoStrike}
              onChange={(e) => setCombat({ autoStrike: e.target.checked })}
              className="accent-rose-500"
            />
            <span className="text-[10px] text-slate-300">Auto counter-strike</span>
          </label>

          {combat.autoStrike && (
            <AimSlider
              label="Strike every"
              value={combat.strikeInterval}
              min={0.5}
              max={6}
              step={0.1}
              onChange={(v) => setCombat({ strikeInterval: v })}
            />
          )}

          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={combat.showImpacts}
              onChange={(e) => setCombat({ showImpacts: e.target.checked })}
              className="accent-rose-500"
            />
            <span className="text-[10px] text-slate-300">Show impact sparks</span>
          </label>

          {/* Actions */}
          <div className="flex gap-1.5">
            <button
              onClick={triggerStrike}
              disabled={!combat.enabled}
              className="flex-1 px-2 py-1 rounded text-[10px] font-semibold bg-rose-700/70 text-rose-100 hover:bg-rose-600 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Strike now
            </button>
            <button
              onClick={resetStats}
              className="px-2 py-1 rounded text-[10px] font-semibold bg-slate-700 text-slate-300 hover:bg-slate-600 transition-colors"
            >
              Clear tally
            </button>
            <button
              onClick={resetCombat}
              className="px-2 py-1 rounded text-[10px] font-semibold bg-slate-700 text-slate-300 hover:bg-red-900 hover:text-red-200 transition-colors"
            >
              Reset
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

const SLOT_LABELS: Record<string, string> = {
  head: "Head",
  body: "Body",
  gloves: "Gloves",
  legs: "Legs",
  mainHand: "Main hand",
  offHand: "Off hand",
  relic: "Relic",
  item6: "Item 6",
  item7: "Item 7",
  portal: "Portal",
};

export function WeaponPanel() {
  const {
    selectedRace, activeStandaloneWeapon, setStandaloneWeapon,
    activeWeapon, setActiveWeapon, currentAnim, setCurrentAnim,
    meshNames, setVisibleMeshes,
  } = useCharacterStore();
  const { content } = useGameContent();
  const [arsenalMode, setArsenalMode] = useState<ArsenalMode>("internal");
  const [filter, setFilter] = useState<WeaponType | "all">("all");

  const loadout = content?.loadout ?? null;
  const loadoutRaceMatches = !loadout || loadout.race === selectedRace.id;
  const modelReady = meshNames.length > 0;

  const resolvedLoadout = useMemo(() => {
    if (!content || !loadout || !loadoutRaceMatches) return null;
    return resolveViewerLoadout(content, meshNames, selectedRace.id);
  }, [content, loadout, loadoutRaceMatches, meshNames, selectedRace.id]);

  const loadoutItemCount = loadout
    ? Object.values(loadout.slots).filter(Boolean).length
    : 0;

  const applyLoadout = () => {
    if (!content || !resolvedLoadout) return;
    if (resolvedLoadout.visibleMeshes.length > 0) {
      setVisibleMeshes(resolvedLoadout.visibleMeshes);
    }
    setStandaloneWeapon(resolvedLoadout.mainHandRegistryId);
    setActiveWeapon(resolvedLoadout.animPack);
    const pack = WEAPON_PACKS.find((p) => p.weapon === resolvedLoadout.animPack);
    const firstAnim = pack?.anims[0] ?? LOCOMOTION_ANIMS[0];
    if (firstAnim) setCurrentAnim(firstAnim);
  };

  // Authored content for the equipped weapon (matched via registryId).
  const contentWeapon: WeaponContentDef | null = content && activeStandaloneWeapon
    ? content.weapons.find((w: WeaponContentDef) => w.registryId === activeStandaloneWeapon) ?? null
    : null;
  const authoredSkills: SkillDef[] = contentWeapon && content
    ? content.skills.filter((s: SkillDef) => contentWeapon.skills.includes(s.id))
    : [];
  const effectById = new Map<string, EffectDef>(
    (content?.effects ?? []).map((e: EffectDef) => [e.id, e]),
  );

  const playSkill = (animClip: string | undefined, label: string, pack: string) => {
    if (!animClip) return;
    const clip: AnimationClip = {
      name: label,
      file: animClip,
      pack,
      category: "combat",
      loop: false,
    };
    setCurrentAnim(clip);
  };

  // Attached animations = the combat pack the equipped weapon's TYPE loads.
  const equippedDef = activeStandaloneWeapon
    ? WEAPON_REGISTRY.find((w) => w.id === activeStandaloneWeapon) ?? null
    : null;
  const attachedPack = WEAPON_PACKS.find((p) => p.weapon === activeWeapon) ?? null;

  const arsenal = useMemo(
    () => arsenalWeapons(selectedRace.id, arsenalMode),
    [selectedRace.id, arsenalMode],
  );

  const filterTypes = useMemo(() => typesPresent(arsenal), [arsenal]);

  const displayed = filter === "all"
    ? arsenal
    : arsenal.filter((w) => w.type === filter);

  const grouped: Partial<Record<WeaponType, WeaponDef[]>> = {};
  for (const t of filterTypes) {
    const list = displayed.filter((w) => w.type === t);
    if (list.length > 0) grouped[t] = list;
  }

  const attachmentLabel = getAttachmentLabel(activeStandaloneWeapon);

  return (
    <div className="flex flex-col gap-2 h-full overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between flex-shrink-0">
        <div className="text-xs text-slate-400 font-medium uppercase tracking-wide">
          Weapons
        </div>
        {activeStandaloneWeapon && (
          <button
            onClick={() => setStandaloneWeapon(null)}
            className="text-xs px-2 py-0.5 rounded bg-slate-700 text-slate-300 hover:bg-red-900 hover:text-red-200 transition-colors"
          >
            Clear
          </button>
        )}
      </div>

      {/* Authored loadout — equipment editor → viewer (canonical resolver) */}
      {loadout && loadoutItemCount > 0 && (
        <div className="flex-shrink-0 rounded bg-violet-950/30 border border-violet-800/40 p-2 flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-violet-300/80">
              Authored Loadout
            </span>
            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded text-white bg-violet-600 capitalize">
              {loadout.race}
            </span>
          </div>
          <div className="text-[9px] text-slate-400 leading-snug">
            {loadoutItemCount} items
            {resolvedLoadout && (
              <>
                {" · "}
                {resolvedLoadout.resolvedArmorMeshCount}/{resolvedLoadout.armorMeshCount} armor meshes
                {resolvedLoadout.weaponSlotCount > 0
                  ? ` · ${resolvedLoadout.weaponSlotCount} weapon slot${resolvedLoadout.weaponSlotCount > 1 ? "s" : ""}`
                  : ""}
                {resolvedLoadout.mainHandRegistryId ? " · main-hand armed" : ""}
              </>
            )}
            {!modelReady && " · waiting for model…"}
          </div>
          {resolvedLoadout && resolvedLoadout.slots.length > 0 && (
            <div className="max-h-24 overflow-y-auto flex flex-col gap-0.5 pr-0.5">
              {resolvedLoadout.slots.map((s) => (
                <div key={s.slotId} className="text-[9px] text-slate-500 flex justify-between gap-2">
                  <span className="text-slate-400 shrink-0">{SLOT_LABELS[s.slotId] ?? s.slotId}</span>
                  <span className="truncate text-right text-slate-300">{s.item.label}</span>
                  <span className={`shrink-0 ${s.resolvedMesh || s.registryId ? "text-emerald-400" : s.meshId ? "text-amber-400" : "text-slate-600"}`}>
                    {s.resolvedMesh ? "mesh" : s.registryId ? "wpn" : s.meshId ? "pending" : "—"}
                  </span>
                </div>
              ))}
            </div>
          )}
          <button
            onClick={applyLoadout}
            disabled={!loadoutRaceMatches || !modelReady}
            className={`px-2 py-1 rounded text-xs font-semibold transition-colors ${
              loadoutRaceMatches && modelReady
                ? "bg-violet-600 text-white hover:bg-violet-500"
                : "bg-slate-700 text-slate-500 cursor-not-allowed"
            }`}
          >
            Apply to character
          </button>
          {!loadoutRaceMatches && (
            <div className="text-[9px] text-amber-400/80 leading-snug">
              Loadout is authored for {loadout.race}; switch race to apply its gear meshes.
            </div>
          )}
        </div>
      )}

      {/* Arsenal mode: internal FBX meshes vs drop-in equipment files */}
      <div className="flex gap-1 flex-shrink-0">
        <button
          type="button"
          onClick={() => { setArsenalMode("internal"); setFilter("all"); }}
          className={`flex-1 px-2 py-1 rounded text-[10px] font-semibold transition-colors ${
            arsenalMode === "internal"
              ? "bg-amber-600/80 text-white"
              : "bg-slate-700 text-slate-400 hover:text-white"
          }`}
        >
          Race arsenal
        </button>
        <button
          type="button"
          onClick={() => { setArsenalMode("dropin"); setFilter("all"); }}
          className={`flex-1 px-2 py-1 rounded text-[10px] font-semibold transition-colors ${
            arsenalMode === "dropin"
              ? "bg-sky-600/80 text-white"
              : "bg-slate-700 text-slate-400 hover:text-white"
          }`}
        >
          Drop-in FBX/GLB
        </button>
      </div>
      <p className="text-[9px] text-slate-500 leading-snug flex-shrink-0">
        {arsenalMode === "internal"
          ? "Meshes embedded in the race FBX — gripped via meshId (canonical per race)."
          : "Standalone equipment files — socketed to hand bones from the registry."}
      </p>

      {/* Type filter bar */}
      <div className="flex flex-wrap gap-1 flex-shrink-0">
        <button
          type="button"
          onClick={() => setFilter("all")}
          className={`px-2 py-0.5 rounded text-[10px] font-semibold transition-colors ${
            filter === "all"
              ? "bg-slate-500 text-white"
              : "bg-slate-700 text-slate-400 hover:text-white"
          }`}
        >
          All ({arsenal.length})
        </button>
        {filterTypes.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setFilter(t)}
            className="px-2 py-0.5 rounded text-[10px] font-semibold transition-colors"
            style={
              filter === t
                ? { backgroundColor: WEAPON_TYPE_COLORS[t], color: "#fff" }
                : { backgroundColor: "#334155", color: "#94a3b8" }
            }
          >
            {labelForType(t)}
          </button>
        ))}
      </div>

      {/* Weapon list */}
      <div className="flex-1 overflow-y-auto min-h-0 flex flex-col gap-3 pr-1">
        {filterTypes.map((type) => {
          const weapons = grouped[type];
          if (!weapons || weapons.length === 0) return null;
          return (
            <div key={type}>
              <div
                className="text-[10px] font-semibold uppercase tracking-wider mb-1"
                style={{ color: WEAPON_TYPE_COLORS[type] }}
              >
                {labelForType(type)}
              </div>
              <div className="flex flex-col gap-1">
                {weapons.map((w) => {
                  const isActive = activeStandaloneWeapon === w.id;
                  const packInfo = packInfoFor(w);
                  return (
                    <button
                      key={w.id}
                      onClick={() => setStandaloneWeapon(isActive ? null : w.id)}
                      className={`flex items-center gap-2 px-2 py-1.5 rounded text-left transition-all ${
                        isActive
                          ? "bg-amber-500/20 border border-amber-500/60 shadow-inner"
                          : "bg-slate-700/60 hover:bg-slate-600/60 border border-transparent"
                      }`}
                    >
                      {/* Type dot */}
                      <div
                        className="w-2 h-2 rounded-full flex-shrink-0"
                        style={{ backgroundColor: WEAPON_TYPE_COLORS[w.type] }}
                      />
                      {/* Label + combat pack it loads */}
                      <div className="flex-1 min-w-0">
                        <span
                          className={`block text-xs font-medium truncate ${
                            isActive ? "text-amber-300" : "text-slate-300"
                          }`}
                        >
                          {w.label}
                        </span>
                        {packInfo && (
                          <span className="block text-[9px] text-emerald-400/70 truncate">
                            → {packInfo.label} · {packInfo.count} anims
                          </span>
                        )}
                      </div>
                      {/* Hands badge */}
                      <span
                        className={`text-[9px] font-bold px-1 py-0.5 rounded ${
                          HAND_BADGE_COLOR[w.hand] ?? "bg-slate-600"
                        } text-white flex-shrink-0`}
                      >
                        {HAND_BADGE[w.hand] ?? String(w.hands)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}

        {arsenal.length === 0 && (
          <div className="text-slate-500 text-xs italic text-center pt-4">
            No {arsenalMode === "internal" ? "internal" : "drop-in"} weapons for {selectedRace.name}.
            {arsenalMode === "dropin" && (
              <>
                <br />
                Drop FBX/GLB into equipment/ and register in weapons.ts.
              </>
            )}
          </div>
        )}
      </div>

      {/* Active weapon info */}
      {activeStandaloneWeapon && (() => {
        const w = WEAPON_REGISTRY.find((x) => x.id === activeStandaloneWeapon);
        if (!w) return null;
        return (
          <div className="flex-shrink-0 p-2 rounded bg-amber-900/20 border border-amber-700/30 text-[10px] text-amber-200">
            <div className="font-semibold">{w.label}</div>
            <div className="text-amber-400/70 mt-0.5">
              Socket: {w.hand} hand · {w.hands === "off" ? "Off-hand" : `${w.hands}-handed`}
            </div>
            {(() => {
              const pi = packInfoFor(w);
              return pi ? (
                <div className="text-emerald-300/80 mt-0.5 font-medium">
                  Combat pack ready: {pi.label} · {pi.count} anims (Combat tab)
                </div>
              ) : null;
            })()}
            {attachmentLabel && (
              <div className="text-amber-300/80 mt-1 font-medium">
                {attachmentLabel}
              </div>
            )}
            {w.file && (
              <div className="text-amber-400/50 truncate mt-0.5">{w.file.split("/").pop()}</div>
            )}
          </div>
        );
      })()}

      {/* Live grip / stow offset tuning for the equipped weapon */}
      {equippedDef && <GripTuner def={equippedDef} />}
      {equippedDef && <AimTuner def={equippedDef} />}
      {equippedDef?.type === "bow" && <BowIkTuner />}
      <CombatPanel />

      {/* Authored skills — granted by the equipped weapon (game content) */}
      {contentWeapon && authoredSkills.length > 0 && (
        <div className="flex-shrink-0 border-t border-slate-700/50 pt-2 flex flex-col gap-1 max-h-52 overflow-hidden">
          <div className="flex items-center justify-between px-0.5">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-violet-400/80">
              Authored Skills
            </span>
            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded text-white bg-violet-600">
              {contentWeapon.label}
            </span>
          </div>
          <div className="flex flex-col gap-1 overflow-y-auto min-h-0 pr-1">
            {authoredSkills.map((s) => {
              const isActive = currentAnim.file === s.animClip;
              return (
                <button
                  key={s.id}
                  onClick={() => playSkill(s.animClip, s.label, contentWeapon.animPack)}
                  disabled={!s.animClip}
                  className={`px-2 py-1.5 rounded text-left transition-all ${
                    isActive
                      ? "bg-violet-500 text-white shadow-lg shadow-violet-500/20"
                      : "bg-slate-700/60 text-slate-300 hover:bg-slate-600 hover:text-white"
                  } ${!s.animClip ? "opacity-50 cursor-not-allowed" : ""}`}
                >
                  <div className="flex items-center gap-1.5">
                    <span className="leading-none flex-shrink-0 text-amber-200"><Star size={12} /></span>
                    <span className="flex-1 truncate text-xs font-medium">{s.label}</span>
                    {typeof s.cooldown === "number" && (
                      <span className="text-[9px] text-slate-400 flex-shrink-0">{s.cooldown}s</span>
                    )}
                  </div>
                  {s.effects.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1 pl-4">
                      {s.effects.map((fxId) => {
                        const fx = effectById.get(fxId);
                        if (!fx) return null;
                        return (
                          <span
                            key={fxId}
                            className="inline-flex items-center gap-1 text-[9px] px-1 py-0.5 rounded bg-slate-800/80"
                          >
                            <span className="inline-block size-2 rounded-full" style={{ background: fx.color }} />
                            {fx.label}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
          <div className="text-[9px] text-slate-500 px-0.5">
            VFX are placeholder bindings — color chips preview the bound effect.
          </div>
        </div>
      )}

      {/* Attached animations — the combat pack the equipped weapon type loads */}
      {equippedDef && attachedPack && attachedPack.anims.length > 0 && (
        <div className="flex-shrink-0 border-t border-slate-700/50 pt-2 flex flex-col gap-1 max-h-44 overflow-hidden">
          <div className="flex items-center justify-between px-0.5">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400/80">
              Attached Animations
            </span>
            <span
              className="text-[9px] font-bold px-1.5 py-0.5 rounded text-white"
              style={{ backgroundColor: WEAPON_TYPE_COLORS[equippedDef.type] }}
            >
              {labelForType(equippedDef.type)}
            </span>
          </div>
          <div className="flex flex-col gap-1 overflow-y-auto min-h-0 pr-1">
            {attachedPack.anims.map((a) => {
              const isActive = currentAnim.file === a.file;
              const loops = a.loop !== false;
              return (
                <button
                  key={a.file}
                  onClick={() => setCurrentAnim(a)}
                  className={`px-2 py-1.5 rounded text-xs font-medium transition-all text-left flex items-center gap-1.5 ${
                    isActive
                      ? "bg-amber-500 text-black shadow-lg shadow-amber-500/20"
                      : "bg-slate-700/60 text-slate-300 hover:bg-slate-600 hover:text-white"
                  }`}
                >
                  <span className="leading-none flex-shrink-0">{loops ? <Repeat size={12} /> : <Play size={12} />}</span>
                  <span className="flex-1 truncate">{a.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Registry guide */}
      <div className="flex-shrink-0 border-t border-slate-700/50 pt-2 mt-1">
        <div className="text-[10px] text-slate-500 leading-relaxed">
          Canonical registry:{" "}
          <code className="text-slate-400 bg-slate-800 px-0.5 rounded">src/types/weapons.ts</code>
          {" "}(internal <code className="text-slate-400 bg-slate-800 px-0.5 rounded">meshId</code>
          {" "}from mesh-manifest, drop-in <code className="text-slate-400 bg-slate-800 px-0.5 rounded">file</code>
          ). Loadout binds via{" "}
          <code className="text-slate-400 bg-slate-800 px-0.5 rounded">gameContent.json</code>.
        </div>
      </div>
    </div>
  );
}
