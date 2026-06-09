import { Suspense, useEffect, useMemo, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { Link } from "wouter";
import {
  ArrowDownLeft,
  ArrowLeft,
  Backpack,
  Cpu,
  ChevronDown,
  ChevronUp,
  Film,
  HardHat,
  Keyboard,
  Minus,
  Play,
  Plus,
  Repeat,
  RotateCcw,
  RotateCw,
  Square,
  Swords,
  Wind,
  Zap,
} from "lucide-react";
import {
  asAnimPack,
  getAssetBase,
  getPreset,
  probeAssetHost,
  PRESET_IDS,
  RACE_ASSETS,
  RACE_IDS,
} from "@workspace/character-kit";
import { ANIM_LIBRARY_BAKED } from "@workspace/game-content";
import { usePanelStore } from "@/state/panelStore";
import { presetForLoadout, loadoutForPreset } from "@/lib/loadoutPreset";
import { frame, tex } from "@/components/kit";
import { CAMERA_MODE_LIST, CAM_MODES, type CameraMode } from "./worldStore.modes";
import {
  camHold,
  clearPreview,
  hat,
  moveInput,
  requestAttack,
  requestDodge,
  requestPreview,
  requestSkill,
  resetWorldInput,
  setHat,
  type DodgeDir,
} from "./worldStore";
import {
  DODGE_KEY_LABEL,
  SKILL_KEY_LABELS,
  STOP_KEY_LABEL,
  skillsForPack,
} from "./worldSkills";
import { useWorldInput } from "./useWorldInput";
import { WorldScene } from "./WorldScene";
import {
  createWorldRenderer,
  type RendererBackend,
  type RendererMode,
} from "./createWorldRenderer";

const RENDERER_MODE_KEY = "grudge:world:rendererMode";
const RENDERER_MODES: { id: RendererMode; label: string }[] = [
  { id: "auto", label: "Auto" },
  { id: "webgpu", label: "WebGPU" },
  { id: "webgl", label: "WebGL" },
];

function loadRendererMode(): RendererMode {
  if (typeof localStorage === "undefined") return "auto";
  const v = localStorage.getItem(RENDERER_MODE_KEY);
  return v === "webgpu" || v === "webgl" || v === "auto" ? v : "auto";
}

// Hat-trial tunables persist so a dialed-in placement survives reloads. Stored
// separately from the worldStore singleton (which GameCharacter reads each frame).
const HAT_KEY = "grudge:world:hat";
type HatConfig = { on: boolean; scale: number; height: number; forward: number; yaw: number };
const HAT_DEFAULTS: HatConfig = { on: false, scale: 1, height: 0, forward: 0, yaw: 0 };

function loadHatConfig(): HatConfig {
  if (typeof localStorage === "undefined") return { ...HAT_DEFAULTS };
  try {
    const raw = localStorage.getItem(HAT_KEY);
    if (!raw) return { ...HAT_DEFAULTS };
    const p = JSON.parse(raw) as Partial<HatConfig>;
    return {
      on: typeof p.on === "boolean" ? p.on : HAT_DEFAULTS.on,
      scale: Number.isFinite(p.scale) ? (p.scale as number) : HAT_DEFAULTS.scale,
      height: Number.isFinite(p.height) ? (p.height as number) : HAT_DEFAULTS.height,
      forward: Number.isFinite(p.forward) ? (p.forward as number) : HAT_DEFAULTS.forward,
      yaw: Number.isFinite(p.yaw) ? (p.yaw as number) : HAT_DEFAULTS.yaw,
    };
  } catch {
    return { ...HAT_DEFAULTS };
  }
}

const HAT_SLIDERS: { key: keyof Omit<HatConfig, "on">; label: string; min: number; max: number; step: number; fmt: (v: number) => string }[] = [
  { key: "scale", label: "Scale", min: 0.3, max: 2.5, step: 0.05, fmt: (v) => `${v.toFixed(2)}×` },
  { key: "height", label: "Height", min: -0.4, max: 0.4, step: 0.01, fmt: (v) => v.toFixed(2) },
  { key: "forward", label: "Forward", min: -0.4, max: 0.4, step: 0.01, fmt: (v) => v.toFixed(2) },
  { key: "yaw", label: "Yaw", min: -Math.PI, max: Math.PI, step: 0.05, fmt: (v) => `${Math.round((v * 180) / Math.PI)}°` },
];

type HoldKey = keyof typeof moveInput | keyof typeof camHold;
type HoldTarget = typeof moveInput | typeof camHold;

function HoldButton({
  target,
  field,
  label,
  className,
  children,
}: {
  target: HoldTarget;
  field: HoldKey;
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  const set = (v: boolean) => {
    (target as unknown as Record<string, boolean>)[field] = v;
  };
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onPointerDown={(e) => {
        e.preventDefault();
        set(true);
      }}
      onPointerUp={() => set(false)}
      onPointerLeave={() => set(false)}
      onPointerCancel={() => set(false)}
      style={{ touchAction: "none" }}
      className={
        "flex items-center justify-center rounded-md border border-white/15 bg-black/55 text-white/90 " +
        "backdrop-blur hover:bg-white/15 active:bg-primary/40 transition-colors select-none " +
        (className ?? "h-12 w-12")
      }
    >
      {children}
    </button>
  );
}

// One-shot dodge trigger button (4-way pad in the Animator panel).
function DodgeButton({
  dir,
  label,
  children,
}: {
  dir: DodgeDir;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={() => requestDodge(dir)}
      className="flex h-8 items-center justify-center rounded-md border border-white/15 bg-black/55 text-white/85 hover:bg-white/15 active:bg-primary/40 transition-colors"
    >
      {children}
    </button>
  );
}

// One row of the hotkey legend.
function LegendRow({ keys, desc }: { keys: string; desc: string }) {
  return (
    <div className="flex items-center justify-between gap-1.5">
      <kbd className="rounded border border-white/15 bg-black/50 px-1 text-[9px] font-bold text-white/65">
        {keys}
      </kbd>
      <span className="truncate text-white/50">{desc}</span>
    </div>
  );
}

export default function WorldPage() {
  // Race + loadout are the shared single source of truth (panelStore), so what
  // you build in the Main Panel loads onto the live character here — and edits
  // made here flow back to the panel. Persisted across reloads.
  const race = usePanelStore((s) => s.race);
  const setRace = usePanelStore((s) => s.setRace);
  const selectedLoadout = usePanelStore((s) => s.selectedLoadout);
  const setSelectedLoadout = usePanelStore((s) => s.setSelectedLoadout);
  const presetId = presetForLoadout(selectedLoadout);

  // Weapon skills bound to hotkeys + HUD buttons are derived from the equipped
  // loadout's animPack (keeps only skills with a real baked clip; capped at 6).
  const skills = useMemo(
    () => skillsForPack(asAnimPack(getPreset(race, presetId).animPack)),
    [race, presetId],
  );
  useWorldInput(skills);

  const [mode, setMode] = useState<CameraMode>("action");
  const [assetWarning, setAssetWarning] = useState<string | null>(null);
  const [animOpen, setAnimOpen] = useState(false);
  const [animatorOpen, setAnimatorOpen] = useState(true);
  const [hatOpen, setHatOpen] = useState(false);
  const [hatCfg, setHatCfg] = useState<HatConfig>(loadHatConfig);
  const [rendererBackend, setRendererBackend] = useState<RendererBackend | null>(null);
  const [rendererMode, setRendererMode] = useState<RendererMode>(loadRendererMode);

  // Mirror the hat config into the worldStore singleton (GameCharacter reads it in
  // its frame loop) and persist it. Runs on mount too, so a saved hat reappears.
  useEffect(() => {
    setHat(hatCfg);
    if (typeof localStorage !== "undefined") localStorage.setItem(HAT_KEY, JSON.stringify(hatCfg));
  }, [hatCfg]);

  // Changing the renderer rebuilds the Canvas (R3F only runs the `gl` factory on
  // mount), so reset the resolved-backend badge until the new renderer reports.
  const chooseRenderer = (m: RendererMode) => {
    if (m === rendererMode) return;
    setRendererBackend(null);
    setRendererMode(m);
    if (typeof localStorage !== "undefined") localStorage.setItem(RENDERER_MODE_KEY, m);
  };

  useEffect(() => resetWorldInput, []);

  // Loud-not-silent asset reachability check. The world's models/textures/clips
  // (/assets/*, /anims/*) load from the configured asset host — by default the
  // grudge-assets R2 bucket via assets.grudge-studio.com (see main.tsx). If they
  // can't be reached (CDN/bucket outage, or VITE_ASSET_BASE="" with no
  // character-viewer behind the same origin), the scene would otherwise just
  // render empty with no explanation.
  //
  // The host is unreachable in two very different situations: a genuine outage
  // (CDN down / wrong VITE_ASSET_BASE) and a transient blip (in "" proxy mode,
  // viewer mid-restart in dev). To avoid flashing the banner on every dev restart, we
  // retry a few times with backoff and only surface the warning once the host
  // is still down after all attempts. A success on any attempt clears it.
  useEffect(() => {
    const controller = new AbortController();
    const delay = (ms: number) =>
      new Promise<void>((resolve) => {
        const id = window.setTimeout(resolve, ms);
        controller.signal.addEventListener("abort", () => window.clearTimeout(id), { once: true });
      });

    void (async () => {
      const ATTEMPTS = 4;
      let last: Awaited<ReturnType<typeof probeAssetHost>> | null = null;
      for (let i = 0; i < ATTEMPTS; i++) {
        if (controller.signal.aborted) return;
        last = await probeAssetHost(controller.signal);
        if (controller.signal.aborted || last.ok) return;
        if (i < ATTEMPTS - 1) await delay(1200 * (i + 1));
      }
      if (controller.signal.aborted || !last || last.ok) return;
      const base = getAssetBase() || "(root-relative — same origin)";
      const msg =
        `Character assets are unreachable at ${last.url} ` +
        `(assetBase=${base}${last.status ? `, HTTP ${last.status}` : ""}). ` +
        `The 3D world loads models/textures/animations from the configured asset ` +
        `host (default: the grudge-assets R2 bucket via assets.grudge-studio.com). ` +
        `Check that host is reachable, or override with VITE_ASSET_BASE — use "" ` +
        `for root-relative assets served by character-viewer behind the same origin.`;
      console.error("[world]", msg, last.error ?? "");
      setAssetWarning(msg);
    })();

    return () => controller.abort();
  }, []);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-black text-white">
      <Canvas
        key={rendererMode}
        shadows
        dpr={[1, 2]}
        camera={{ position: [0, 4, 9], fov: 50 }}
        gl={(props) => createWorldRenderer(props, rendererMode, setRendererBackend)}
      >
        <Suspense fallback={null}>
          <WorldScene race={race} presetId={presetId} mode={mode} />
        </Suspense>
      </Canvas>

      {assetWarning && (
        <div className="pointer-events-none absolute left-1/2 top-4 z-50 w-[min(92vw,40rem)] -translate-x-1/2">
          <div className="pointer-events-auto rounded-lg border border-amber-400/40 bg-amber-950/85 px-4 py-3 text-sm text-amber-100 shadow-lg backdrop-blur">
            <div className="mb-0.5 font-semibold text-amber-200">Characters can't load</div>
            <p className="text-xs leading-relaxed text-amber-100/90">{assetWarning}</p>
          </div>
        </div>
      )}

      {/* Top-left: navigation + live loadout editor (shared with Main Panel) */}
      <div className="pointer-events-none absolute left-0 top-0 flex max-w-md flex-col gap-3 p-4">
        <div className="pointer-events-auto flex gap-2">
          <Link
            href="/"
            className="inline-flex w-fit items-center gap-2 rounded-md border border-white/15 bg-black/55 px-3 py-1.5 text-sm font-medium text-white/90 backdrop-blur hover:bg-white/15"
          >
            <ArrowLeft className="h-4 w-4" />
            Codex
          </Link>
          <Link
            href="/panel"
            className="inline-flex w-fit items-center gap-2 rounded-md border border-amber-400/30 bg-amber-950/50 px-3 py-1.5 text-sm font-medium text-amber-100 backdrop-blur hover:bg-amber-900/60"
          >
            <Backpack className="h-4 w-4" />
            Main Panel
          </Link>
        </div>

        <div
          className="pointer-events-auto w-[19.5rem] text-white"
          style={frame(tex("Window/Window_Background.png"), { slice: 26, width: 20 })}
        >
          <div className="-mt-1 mb-2 flex items-center justify-center">
            <div
              className="flex h-8 min-w-[70%] items-center justify-center px-6"
              style={{
                backgroundImage: `url("${tex("Window/Window_Header_Background.png")}")`,
                backgroundSize: "100% 100%",
                backgroundRepeat: "no-repeat",
              }}
            >
              <span className="font-serif text-xs font-bold uppercase tracking-[0.22em] text-amber-200/90 drop-shadow">
                Character Loadout
              </span>
            </div>
          </div>

          <div className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-amber-200/50">Race</div>
          <div className="mb-3 flex flex-wrap gap-1.5">
            {RACE_IDS.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => setRace(id)}
                className={
                  "rounded px-2.5 py-1 text-xs font-medium transition-colors " +
                  (race === id
                    ? "bg-amber-500 text-black"
                    : "bg-white/10 text-white/80 hover:bg-white/20")
                }
              >
                {RACE_ASSETS[id].name}
              </button>
            ))}
          </div>

          <div className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-amber-200/50">
            Class / Loadout
          </div>
          <div className="flex flex-wrap gap-1.5">
            {PRESET_IDS.map((id) => {
              const p = getPreset(race, id);
              const active = presetId === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSelectedLoadout(loadoutForPreset(id))}
                  title={p.description}
                  className="rounded px-2.5 py-1 text-xs font-semibold transition-colors"
                  style={
                    active
                      ? { background: p.color, color: "#fff", boxShadow: `0 0 10px ${p.color}88` }
                      : { background: "rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.78)" }
                  }
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          {(() => {
            const p = getPreset(race, presetId);
            return (
              <div
                className="mt-3 rounded-md border-l-2 px-2.5 py-2"
                style={{ borderColor: p.color, background: "rgba(0,0,0,0.35)" }}
              >
                <div className="text-xs font-bold" style={{ color: p.color }}>
                  {RACE_ASSETS[race].name} · {p.label}
                </div>
                <div className="text-[11px] leading-snug text-white/60">{p.description}</div>
              </div>
            );
          })()}
        </div>
      </div>

      {/* Top-right: camera mode toggle + anim test panel */}
      <div className="absolute right-0 top-0 flex w-64 flex-col gap-3 p-4">
        <div className="rounded-lg border border-white/10 bg-black/55 p-2 backdrop-blur">
          <div className="mb-1 px-1 text-xs font-semibold uppercase tracking-widest text-white/50">
            Camera
          </div>
          <div className="flex gap-1.5">
            {CAMERA_MODE_LIST.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={
                  "rounded px-3 py-1 text-xs font-semibold transition-colors " +
                  (mode === m
                    ? "bg-primary text-primary-foreground"
                    : "bg-white/10 text-white/80 hover:bg-white/20")
                }
              >
                {CAM_MODES[m].label}
              </button>
            ))}
          </div>
        </div>

        {/* Animator — the in-world tool: hotkey legend, the equipped loadout's
            weapon skills (play + assigned clip), and a 4-way dodge. lucide only. */}
        <div className="rounded-lg border border-white/10 bg-black/55 backdrop-blur">
          <button
            type="button"
            onClick={() => setAnimatorOpen((o) => !o)}
            className="flex w-full items-center justify-between gap-2 px-3 py-2 text-xs font-semibold uppercase tracking-widest text-white/60 hover:text-white/90"
          >
            <span className="flex items-center gap-1.5">
              <Zap className="h-3.5 w-3.5 text-amber-300" />
              Animator
            </span>
            {animatorOpen ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
          {animatorOpen && (
            <div className="space-y-2.5 px-3 pb-3">
              {/* Weapon skills (Q/E/R/F/G/T) */}
              <div>
                <div className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-amber-200/50">
                  Weapon Skills
                </div>
                {skills.length === 0 ? (
                  <p className="text-[11px] leading-snug text-white/40">
                    No baked skill clips for this loadout yet.
                  </p>
                ) : (
                  <div className="space-y-1">
                    {skills.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => requestSkill(s.baked)}
                        title={`${s.description} · ${s.animKey}`}
                        className="flex w-full items-center gap-2 rounded-md border border-white/10 bg-white/5 px-2 py-1.5 text-left hover:bg-white/15"
                      >
                        <kbd className="flex h-5 w-5 shrink-0 items-center justify-center rounded border border-amber-400/40 bg-amber-950/60 text-[10px] font-bold text-amber-200">
                          {s.hotkey}
                        </kbd>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-xs font-medium text-white/85">
                            {s.label}
                          </span>
                          <span className="block truncate text-[10px] text-white/40">
                            {s.animKey}
                          </span>
                        </span>
                        <Play className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Dodge (C, direction from movement) */}
              <div>
                <div className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-amber-200/50">
                  <Wind className="h-3 w-3" />
                  Dodge
                  <kbd className="ml-auto flex h-4 items-center rounded border border-white/15 bg-black/50 px-1 text-[9px] font-bold text-white/60">
                    {DODGE_KEY_LABEL}
                  </kbd>
                </div>
                <div className="grid grid-cols-3 grid-rows-2 gap-1">
                  <span />
                  <DodgeButton dir="f" label="Dodge forward">
                    <ChevronUp className="h-4 w-4" />
                  </DodgeButton>
                  <span />
                  <DodgeButton dir="l" label="Dodge left">
                    <ArrowLeft className="h-4 w-4" />
                  </DodgeButton>
                  <DodgeButton dir="b" label="Dodge back">
                    <ChevronDown className="h-4 w-4" />
                  </DodgeButton>
                  <DodgeButton dir="r" label="Dodge right">
                    <ArrowLeft className="h-4 w-4 rotate-180" />
                  </DodgeButton>
                </div>
              </div>

              {/* Hotkey legend */}
              <div className="border-t border-white/10 pt-2">
                <div className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-amber-200/50">
                  <Keyboard className="h-3 w-3" />
                  Hotkeys
                </div>
                <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-[10px] text-white/55">
                  <LegendRow keys="WASD" desc="Move" />
                  <LegendRow keys="Shift" desc="Sprint" />
                  <LegendRow keys="Space" desc="Attack" />
                  <LegendRow keys={DODGE_KEY_LABEL} desc="Dodge" />
                  <LegendRow keys={SKILL_KEY_LABELS.join("/")} desc="Skills" />
                  <LegendRow keys={STOP_KEY_LABEL} desc="Stop anim" />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Anim test panel — plays baked on-theme clips on the live character. */}
        <div className="rounded-lg border border-white/10 bg-black/55 backdrop-blur">
          <button
            type="button"
            onClick={() => setAnimOpen((o) => !o)}
            className="flex w-full items-center justify-between gap-2 px-3 py-2 text-xs font-semibold uppercase tracking-widest text-white/60 hover:text-white/90"
          >
            <span className="flex items-center gap-1.5">
              <Film className="h-3.5 w-3.5" />
              Anim Test
            </span>
            {animOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
          {animOpen && (
            <div className="max-h-[52vh] space-y-1 overflow-y-auto px-2 pb-2">
              <button
                type="button"
                onClick={() => clearPreview()}
                className="flex w-full items-center gap-2 rounded-md border border-white/10 bg-white/5 px-2 py-1.5 text-left text-xs font-medium text-white/80 hover:bg-white/15"
              >
                <Square className="h-3.5 w-3.5 shrink-0" />
                Stop · resume locomotion
              </button>
              {ANIM_LIBRARY_BAKED.map((a) => (
                <button
                  key={a.key}
                  type="button"
                  title={`${a.clip} · ${a.loop ? "loop" : "one-shot"}`}
                  onClick={() => requestPreview(a.baked as string, a.loop)}
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs text-white/80 hover:bg-white/15"
                >
                  {a.loop ? (
                    <Repeat className="h-3.5 w-3.5 shrink-0 text-sky-400" />
                  ) : (
                    <Play className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                  )}
                  <span className="truncate">{a.label ?? a.key}</span>
                </button>
              ))}
              <p className="px-1 pt-1 text-[10px] leading-relaxed text-white/40">
                Loops hold until you move; one-shots return to locomotion.
              </p>
            </div>
          )}
        </div>

        {/* Gear trial — attaches the modular hat GLB to the head bone (auto-fit),
            with live placement tunables (persisted). Proof-of-concept for modular
            equipment on the unified Bip001 skeleton. */}
        <div className="rounded-lg border border-white/10 bg-black/55 backdrop-blur">
          <button
            type="button"
            onClick={() => setHatOpen((o) => !o)}
            className="flex w-full items-center justify-between gap-2 px-3 py-2 text-xs font-semibold uppercase tracking-widest text-white/60 hover:text-white/90"
          >
            <span className="flex items-center gap-1.5">
              <HardHat className="h-3.5 w-3.5" />
              Gear Trial · Hat
            </span>
            {hatOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
          {hatOpen && (
            <div className="space-y-2.5 px-3 pb-3">
              <label className="flex cursor-pointer items-center justify-between gap-2 text-xs font-medium text-white/80">
                <span>Show hat on head</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={hatCfg.on}
                  onClick={() => setHatCfg((c) => ({ ...c, on: !c.on }))}
                  className={
                    "relative h-5 w-9 shrink-0 rounded-full transition-colors " +
                    (hatCfg.on ? "bg-amber-500" : "bg-white/20")
                  }
                >
                  <span
                    className={
                      "absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all " +
                      (hatCfg.on ? "left-[1.125rem]" : "left-0.5")
                    }
                  />
                </button>
              </label>

              {hatCfg.on && (
                <>
                  {HAT_SLIDERS.map((s) => (
                    <div key={s.key}>
                      <div className="mb-0.5 flex items-center justify-between text-[10px] font-semibold uppercase tracking-widest text-white/45">
                        <span>{s.label}</span>
                        <span className="tabular-nums text-amber-200/70">{s.fmt(hatCfg[s.key])}</span>
                      </div>
                      <input
                        type="range"
                        min={s.min}
                        max={s.max}
                        step={s.step}
                        value={hatCfg[s.key]}
                        onChange={(e) =>
                          setHatCfg((c) => ({ ...c, [s.key]: Number(e.target.value) }))
                        }
                        className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/15 accent-amber-500"
                      />
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      setHatCfg((c) => ({ ...HAT_DEFAULTS, on: c.on }))
                    }
                    className="flex w-full items-center justify-center gap-1.5 rounded-md border border-white/10 bg-white/5 px-2 py-1.5 text-xs font-medium text-white/75 hover:bg-white/15"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset placement
                  </button>
                  <p className="text-[10px] leading-relaxed text-white/40">
                    Hat auto-fits to the head, then rides head animation. Tune by eye.
                  </p>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Renderer picker — choose how the world renders so it runs on low-end
          hardware too. Auto prefers WebGPU and falls back to WebGL; WebGL forces
          the most-compatible path. Switching rebuilds the Canvas (key). The dot
          shows the backend actually resolved for the current choice. */}
      <div className="pointer-events-auto absolute bottom-12 left-1/2 z-40 flex -translate-x-1/2 items-center gap-1.5 rounded-md border border-white/10 bg-black/45 px-1.5 py-1 backdrop-blur">
        <Cpu className="ml-0.5 h-3.5 w-3.5 text-white/50" />
        {RENDERER_MODES.map((r) => (
          <button
            key={r.id}
            type="button"
            onClick={() => chooseRenderer(r.id)}
            title={
              r.id === "auto"
                ? "Auto — prefer WebGPU, fall back to WebGL"
                : r.id === "webgpu"
                  ? "Force WebGPU (falls back to WebGL if unsupported)"
                  : "Force WebGL — most compatible for low-end devices"
            }
            className={
              "rounded px-2 py-0.5 text-[11px] font-semibold uppercase tracking-widest transition-colors " +
              (rendererMode === r.id
                ? "bg-primary text-primary-foreground"
                : "text-white/60 hover:bg-white/15 hover:text-white/90")
            }
          >
            {r.label}
          </button>
        ))}
        <span
          className="mr-1 text-[10px] font-medium normal-case tracking-normal text-white/45"
          title={
            rendererBackend
              ? `Active backend: ${rendererBackend === "webgpu" ? "WebGPU" : "WebGL"}`
              : "Selecting renderer…"
          }
        >
          {rendererBackend ? (rendererBackend === "webgpu" ? "· WebGPU" : "· WebGL") : "· …"}
        </span>
      </div>

      {/* Bottom hint */}
      <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 rounded-md border border-white/10 bg-black/45 px-3 py-1 text-center text-xs text-white/55 backdrop-blur">
        WASD move · Shift sprint · drag look · scroll zoom · Space attack · C dodge · Q/E/R/F/G/T skills
      </div>

      {/* Bottom-left: movement D-pad */}
      <div className="absolute bottom-6 left-6">
        <div className="grid grid-cols-3 grid-rows-3 gap-1.5">
          <span />
          <HoldButton target={moveInput} field="fwd" label="Move forward">
            <ChevronUp className="h-6 w-6" />
          </HoldButton>
          <span />
          <HoldButton target={moveInput} field="left" label="Move left">
            <ArrowLeft className="h-6 w-6" />
          </HoldButton>
          <span />
          <HoldButton target={moveInput} field="right" label="Move right">
            <ArrowLeft className="h-6 w-6 rotate-180" />
          </HoldButton>
          <span />
          <HoldButton target={moveInput} field="back" label="Move back">
            <ChevronDown className="h-6 w-6" />
          </HoldButton>
          <span />
        </div>
      </div>

      {/* Bottom-right: camera pad + attack */}
      <div className="absolute bottom-6 right-6 flex items-end gap-4">
        <button
          type="button"
          onClick={() => requestAttack()}
          aria-label="Attack"
          title="Attack"
          className="flex h-16 w-16 items-center justify-center rounded-full border border-primary/40 bg-primary/30 text-white backdrop-blur transition-colors hover:bg-primary/50 active:bg-primary/70"
        >
          <Swords className="h-7 w-7" />
        </button>

        <div className="flex flex-col gap-1.5">
          <div className="flex justify-center gap-1.5">
            <HoldButton target={camHold} field="zin" label="Zoom in" className="h-9 w-9">
              <Plus className="h-4 w-4" />
            </HoldButton>
            <HoldButton target={camHold} field="zout" label="Zoom out" className="h-9 w-9">
              <Minus className="h-4 w-4" />
            </HoldButton>
          </div>
          <div className="flex justify-center gap-1.5">
            <HoldButton target={camHold} field="left" label="Rotate camera left" className="h-9 w-9">
              <RotateCcw className="h-4 w-4" />
            </HoldButton>
            <HoldButton target={camHold} field="up" label="Raise camera" className="h-9 w-9">
              <ChevronUp className="h-4 w-4" />
            </HoldButton>
            <HoldButton target={camHold} field="right" label="Rotate camera right" className="h-9 w-9">
              <RotateCw className="h-4 w-4" />
            </HoldButton>
          </div>
          <div className="flex justify-center gap-1.5">
            <HoldButton target={camHold} field="down" label="Lower camera" className="h-9 w-9">
              <ArrowDownLeft className="h-4 w-4 rotate-45" />
            </HoldButton>
          </div>
        </div>
      </div>
    </div>
  );
}
