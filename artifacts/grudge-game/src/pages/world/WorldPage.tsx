import { Suspense, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Canvas } from "@react-three/fiber";
import { Link, useLocation } from "wouter";
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowUp,
  Backpack,
  Cpu,
  ChevronDown,
  ChevronUp,
  Film,
  Flame,
  Hand,
  BookOpen,
  HardHat,
  Keyboard,
  Link2,
  Magnet,
  Minus,
  Play,
  Plus,
  Repeat,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  Sparkles,
  Square,
  Swords,
  Wind,
  X,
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
import {
  ANIM_LIBRARY_BAKED,
  API_WEAPON_IDS,
  PREFAB_BY_ID,
  prefabIdForGrudgeId,
  prefabLoadout,
  statusesFromSkillHint,
  type ApiWeaponId,
  type ClassId,
} from "@workspace/game-content";
import { usePanelStore } from "@/state/panelStore";
import { MainPanelOverlay } from "@/components/panel/MainPanelOverlay";
import { useHudStore } from "@/state/hudStore";
import { presetForLoadout, loadoutForPreset, classLabelForPreset } from "@/lib/loadoutPreset";
import { frame, tex, ResourceBar } from "@/components/kit";
import { worldSkillIcon } from "@/lib/itemIcons";
import { PlayHudCluster } from "@/components/play/PlayHudCluster";
import { WEAPON_SLOT_COUNT } from "@/components/actionbar/combatHotbarLayout";
import { PLAY_HUD_MODE_LABELS } from "@/lib/playHudMode";
import { usePlayModeCycle } from "@/hooks/usePlayModeCycle";
import { useSkillHotkeyLabels } from "@/lib/actionBar";
import { effectiveKey, keyLabel } from "@/lib/hotkeys";
import { useBindingsStore } from "@/state/bindingsStore";
import { CAMERA_MODE_LIST, CAM_MODES, type CameraMode } from "./worldStore.modes";
import {
  SKY_PRESETS,
  SKY_PRESET_LIST,
  loadSkyPreset,
  saveSkyPreset,
  type SkyPresetId,
} from "./skybox";
import {
  camHold,
  clearPreview,
  hat,
  moveInput,
  requestAttack,
  requestDodge,
  requestForceBlast,
  requestJump,
  requestPreview,
  requestSkill,
  resetWorldInput,
  setHat,
  setTomeProp,
  setFantasyPersistent,
  setVfxAura,
  getBlockHold,
  setBlockHold,
  subscribeBlockHold,
  type DodgeDir,
} from "./worldStore";
import { inferWeaponTypeId } from "@/lib/equipmentSlots";
import { useGrudgeMasterWeapons, useGrudgeWeaponSkills, grudgeAssetUrl } from "@/lib/grudge-api";
import {
  DODGE_KEY_LABEL,
  STOP_KEY_LABEL,
  skillsForEquipped,
  type WorldSkill,
} from "./worldSkills";
import {
  animBindings,
  loadAnimBindings,
  resetAnimBindings,
  resolveSkillClip,
  resolveSkillBlend,
  setBinding,
  type BindTarget,
  type LocoState,
  type RollDir,
} from "./animBindings";
import { useWorldInput, type CombatHotbarHandlers, type WorldCapture } from "./useWorldInput";
import { AiAssistantPanel } from "./AiAssistantPanel";
import { MasteryHud } from "./MasteryHud";
import { FormHud } from "./FormHud";
import { CompanionHud } from "./CompanionHud";
import { AppearancePanel } from "./AppearancePanel";
import { FootIkPanel, ParkourPanel, PhysicsPanel, SkillVfxEditor } from "./SkillVfxEditor";
import { EffectLibraryPanel } from "./EffectLibraryPanel";
import { fireDragonSummon, fireGetsugaSlash, fireWispVolley } from "./fantasyVfx";
import { deployCatalogEffect, fireGetsugaSlash } from "./fantasyVfx";
import { WorldScene } from "./WorldScene";
import {
  createWorldRenderer,
  type RendererBackend,
  type RendererMode,
} from "./createWorldRenderer";
import { EditWindow } from "./EditWindow";
import { HudSettingsPanel } from "./HudSettingsPanel";
import { WorldSkillsHud } from "./WorldSkillsHud";
import {
  defaultClassBar,
  resolveClassBarSkills,
  type ClassBarSlots,
} from "./worldClassSkills";
import {
  defaultWeaponBar,
  equippedWeaponTier,
  type WeaponBarSlots,
} from "./worldWeaponSkills";
import { useWorldDevVitals } from "./worldDevVitals";
import {
  codexEditorLaunchHudConfig,
  defaultHudConfig,
  loadHudConfig,
  saveHudConfig,
  urlWantsEditorLaunch,
  type HudConfig,
} from "./hudConfig";
import { applyWorldLaunchParams } from "./applyWorldLaunchParams";
import { TutorialProductionBar } from "./TutorialProductionBar";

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

const TOME_KEY = "grudge:world:tomeColors";
const TOME_COLOR_DEFAULTS = [
  "#7c3aed",
  "#6d28d9",
  "#5b21b6",
  "#a78bfa",
  "#8b5cf6",
  "#4c1d95",
] as const;

function loadTomeColors(): string[] {
  if (typeof localStorage === "undefined") return [...TOME_COLOR_DEFAULTS];
  try {
    const raw = localStorage.getItem(TOME_KEY);
    if (!raw) return [...TOME_COLOR_DEFAULTS];
    const p = JSON.parse(raw) as unknown;
    if (!Array.isArray(p) || p.length < 1) return [...TOME_COLOR_DEFAULTS];
    const mapped = TOME_COLOR_DEFAULTS.map((d, i) => {
      const c = p[i];
      return typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c) ? c : d;
    });
    return [...mapped];
  } catch {
    return [...TOME_COLOR_DEFAULTS];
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

// Static labels for the bindable loco bands + roll directions (display order).
const LOCO_LABELS: { state: LocoState; label: string }[] = [
  { state: "idle", label: "Idle" },
  { state: "walk", label: "Walk" },
  { state: "run", label: "Run" },
  { state: "sprint", label: "Sprint" },
];
const ROLL_LABELS: { dir: RollDir; label: string }[] = [
  { dir: "f", label: "Roll Forward" },
  { dir: "b", label: "Roll Back" },
  { dir: "l", label: "Roll Left" },
  { dir: "r", label: "Roll Right" },
];

// Current binding overrides (reads the mutable singleton; the parent re-renders
// it on every change via bindRev) with a per-row clear and a reset-all.
function BindingSummary({
  clipLabel,
  onClear,
  onReset,
}: {
  clipLabel: (rel: string | null | undefined) => string | null;
  onClear: (target: BindTarget) => void;
  onReset: () => void;
}) {
  const rows: { target: BindTarget; clip: string }[] = [];
  animBindings.skill.forEach((rel, i) => {
    if (rel) rows.push({ target: { cat: "skill", slot: i, label: `Weapon Skill ${i + 1}` }, clip: rel });
  });
  for (const { state, label } of LOCO_LABELS) {
    const rel = animBindings.loco[state];
    if (rel) rows.push({ target: { cat: "loco", state, label }, clip: rel });
  }
  for (const { dir, label } of ROLL_LABELS) {
    const rel = animBindings.roll[dir];
    if (rel) rows.push({ target: { cat: "roll", dir, label }, clip: rel });
  }

  return (
    <div className="mb-1 rounded-md border border-white/10 bg-black/30 p-2">
      <div className="mb-1 flex items-center justify-between">
        <span className="text-[10px] font-semibold uppercase tracking-widest text-amber-200/55">
          Bindings
        </span>
        {rows.length > 0 && (
          <button
            type="button"
            onClick={onReset}
            title="Clear all bindings"
            className="flex items-center gap-1 rounded border border-white/15 bg-black/40 px-1.5 py-0.5 text-[9px] font-semibold text-white/60 hover:bg-white/15 hover:text-white/90"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
        )}
      </div>
      {rows.length === 0 ? (
        <p className="text-[10px] leading-snug text-white/40">
          No overrides — using loadout defaults.
        </p>
      ) : (
        <div className="space-y-0.5">
          {rows.map((r, i) => (
            <div key={i} className="flex items-center gap-1.5 text-[10px]">
              <span className="w-[5.5rem] shrink-0 truncate font-medium text-amber-100/80">
                {r.target.label}
              </span>
              <span className="min-w-0 flex-1 truncate text-white/55">{clipLabel(r.clip)}</span>
              <button
                type="button"
                onClick={() => onClear(r.target)}
                title="Clear this binding"
                className="flex h-4 w-4 shrink-0 items-center justify-center rounded text-white/45 hover:bg-white/15 hover:text-white/90"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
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
  const [pathname] = useLocation();
  const isTutorial = pathname.includes("/tutorial") || pathname.includes("/warlords");

  // Race + loadout are the shared single source of truth (panelStore), so what
  // you build in the Main Panel loads onto the live character here — and edits
  // made here flow back to the panel. Persisted across reloads.
  const race = usePanelStore((s) => s.race);
  const setRace = usePanelStore((s) => s.setRace);
  const activePrefabId = usePanelStore((s) => s.activePrefabId);
  const activeEntityId = usePanelStore((s) => s.activeEntityId);
  const resolvedPrefabId = activePrefabId ?? prefabIdForGrudgeId(activeEntityId);
  const selectedLoadout = usePanelStore((s) => s.selectedLoadout);
  const setSelectedLoadout = usePanelStore((s) => s.setSelectedLoadout);
  const presetId = presetForLoadout(selectedLoadout);
  const gear = usePanelStore((s) => s.gear);
  const level = usePanelStore((s) => s.level);
  const skillStore = usePanelStore((s) => s.skillStore);
  const worldClassBar = usePanelStore((s) => s.worldClassBar);
  const setWorldClassBar = usePanelStore((s) => s.setWorldClassBar);
  const worldWeaponBar = usePanelStore((s) => s.worldWeaponBar);
  const setWorldWeaponBar = usePanelStore((s) => s.setWorldWeaponBar);
  const setMainPanelOpen = usePanelStore((s) => s.setMainPanelOpen);
  const ownedToolIds = usePanelStore((s) => s.ownedToolIds);
  const activeHarvestToolId = usePanelStore((s) => s.activeHarvestToolId);
  const setActiveHarvestToolId = usePanelStore((s) => s.setActiveHarvestToolId);
  const loadoutPack = asAnimPack(getPreset(race, presetId).animPack);

  const classId: ClassId =
    selectedLoadout.kind === "class" ? (selectedLoadout.classId as ClassId) : "warrior";

  // Weapon skills = 16×6 API matrix for the equipped main-hand weapon; fallback
  // to the loadout animPack legacy trees when type can't be inferred.
  const equippedWeaponId = useMemo(
    () => inferWeaponTypeId(gear.equipped.mainhand),
    [gear.equipped.mainhand],
  );
  // Lab override: cycle any of the 16 API weapon types without swapping gear.
  const [weaponLab, setWeaponLab] = useState<ApiWeaponId | "">("");
  const prefabWeaponId =
    resolvedPrefabId && PREFAB_BY_ID[resolvedPrefabId]
      ? prefabLoadout(PREFAB_BY_ID[resolvedPrefabId]).apiWeapon
      : null;
  const activeWeaponId = weaponLab || prefabWeaponId || equippedWeaponId;
  const { data: weaponSkillsDoc } = useGrudgeWeaponSkills();
  const { data: masterWeaponsDoc } = useGrudgeMasterWeapons();
  const blocking = useSyncExternalStore(subscribeBlockHold, getBlockHold, () => false);

  // Editable HUD config (read early — class/weapon bar defaults depend on devUnlockAll).
  const [hud, setHud] = useState<HudConfig>(loadHudConfig);
  useEffect(() => {
    saveHudConfig(hud);
  }, [hud]);
  const patchHud = (patch: Partial<HudConfig>) => setHud((h) => ({ ...h, ...patch }));
  const resetHud = () => setHud(defaultHudConfig());

  const weaponTier = useMemo(
    () => equippedWeaponTier(masterWeaponsDoc, gear.equipped.mainhand, hud.devUnlockAll),
    [masterWeaponsDoc, gear.equipped.mainhand, hud.devUnlockAll],
  );

  const weaponBarKey = (activeWeaponId ?? "UNARMED").toUpperCase();
  const weaponBar: WeaponBarSlots = useMemo(() => {
    const saved = worldWeaponBar[weaponBarKey];
    if (saved?.some((id) => id)) return saved;
    return defaultWeaponBar(weaponSkillsDoc, activeWeaponId, weaponTier);
  }, [worldWeaponBar, weaponBarKey, weaponSkillsDoc, activeWeaponId, weaponTier]);

  useEffect(() => {
    if (!worldWeaponBar[weaponBarKey]?.some((id) => id)) {
      const bar = defaultWeaponBar(weaponSkillsDoc, activeWeaponId, weaponTier);
      if (bar.some((id) => id)) setWorldWeaponBar(weaponBarKey, bar);
    }
  }, [
    weaponBarKey,
    weaponSkillsDoc,
    activeWeaponId,
    weaponTier,
    worldWeaponBar,
    setWorldWeaponBar,
  ]);

  const skills = useMemo(
    () =>
      skillsForEquipped(activeWeaponId, loadoutPack, {
        offhand: gear.equipped.offhand,
        weaponSkillsDoc,
        blocking,
        weaponBar,
        weaponTier,
      }),
    [
      activeWeaponId,
      loadoutPack,
      gear.equipped.offhand,
      weaponSkillsDoc,
      blocking,
      weaponBar,
      weaponTier,
    ],
  );

  const classBar: ClassBarSlots = useMemo(() => {
    const saved = worldClassBar[classId];
    if (saved?.some((id) => id)) return saved;
    return defaultClassBar(classId, level, skillStore, hud.devUnlockAll);
  }, [worldClassBar, classId, level, skillStore, hud.devUnlockAll]);

  useEffect(() => {
    if (!worldClassBar[classId]?.some((id) => id)) {
      const bar = defaultClassBar(classId, level, skillStore, hud.devUnlockAll);
      if (bar.some((id) => id)) setWorldClassBar(classId, bar);
    }
  }, [classId, level, skillStore, hud.devUnlockAll, worldClassBar, setWorldClassBar]);

  const classSkills = useMemo(
    () => resolveClassBarSkills(classId, classBar),
    [classId, classBar],
  );

  const devHp = useWorldDevVitals((s) => s.hp);
  const devMana = useWorldDevVitals((s) => s.mana);
  const devStamina = useWorldDevVitals((s) => s.stamina);
  const spendMana = useWorldDevVitals((s) => s.spendMana);
  const spendStamina = useWorldDevVitals((s) => s.spendStamina);

  // Regen + status durations + DoT (resourceVitals / statusEffects SSOT).
  useEffect(() => {
    let last = performance.now();
    let raf = 0;
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      useWorldDevVitals.getState().tick(dt);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  // Active camera mode — shared with Main Panel / Game HUD via hudStore.
  const hudCameraMode = useHudStore((s) => s.cameraMode);
  const setHudCameraMode = useHudStore((s) => s.setCameraMode);
  const [mode, setMode] = useState<CameraMode>(hudCameraMode);
  useEffect(() => {
    setMode(hudCameraMode);
  }, [hudCameraMode]);
  const chooseCameraMode = (m: CameraMode) => {
    setMode(m);
    setHudCameraMode(m);
  };
  const skillHotkeys = useSkillHotkeyLabels(mode);
  const playHudMode = useHudStore((s) => s.playHudMode);
  const setPlayHudMode = useHudStore((s) => s.setPlayHudMode);
  const mainPanelOpen = usePanelStore((s) => s.mainPanelOpen);
  usePlayModeCycle(!mainPanelOpen, mode);

  useEffect(() => {
    if (selectedLoadout.kind === "harvest") setPlayHudMode("harvest");
  }, [selectedLoadout.kind, setPlayHudMode]);
  const modeOverrides = useBindingsStore((s) => s.overrides[mode]);
  const blockHotkey = keyLabel(effectiveKey(modeOverrides, mode, "block"));

  // ── Anim-Test binding tool ──────────────────────────────────────────────────
  // `armed` holds the clip waiting to be bound to the next captured input. The
  // input hook reads it through a capture object (refs under the hood) and, on a
  // recognised gesture, writes the binding; `bindRev` forces this panel to
  // re-render the (mutable-singleton) binding labels after any change.
  const [armed, setArmed] = useState<{ clip: string; label: string } | null>(null);
  const [bindRev, setBindRev] = useState(0);

  const capture = useMemo<WorldCapture>(
    () => ({
      isArmed: () => armed !== null,
      clip: () => armed?.clip ?? null,
      onResult: (target) => {
        setArmed(null);
        if (target) setBindRev((n) => n + 1);
      },
    }),
    [armed],
  );

  // External launchers (metaverse lobby, deep links) pass ?race=&class=&char=.
  // Apply before bindings/world scene so GameCharacter loads the right kit model.
  useEffect(() => {
    applyWorldLaunchParams(
      window.location.search,
      window.location.pathname,
    );
    if (urlWantsEditorLaunch()) {
      setHud(codexEditorLaunchHudConfig());
    }
  }, []);

  // Load persisted bindings once on mount and reflect them in the UI.
  useEffect(() => {
    loadAnimBindings();
    setBindRev((n) => n + 1);
  }, []);

  // baked-clip path → human label, for showing what a slot is bound to.
  const bakedLabel = useMemo(() => {
    const m = new Map<string, string>();
    for (const a of ANIM_LIBRARY_BAKED) if (a.baked) m.set(a.baked as string, a.label ?? a.key);
    return m;
  }, []);
  const clipLabel = (rel: string | null | undefined): string | null =>
    rel ? (bakedLabel.get(rel) ?? rel.split("/").pop() ?? rel) : null;

  // Action-bar slots 1-5: a binding override wins, else the derived skill. Cast
  // plays the resolved clip; an empty slot is inert. Recomputed on bind changes.
  const actionSlots = useMemo(() => {
    void bindRev; // re-run when a binding changes
    return Array.from({ length: hud.slotCount }, (_, i) => {
      const skill = skills[i] ?? null;
      const override = animBindings.skill[i];
      const rel = override ?? skill?.baked ?? null;
      const label = override ? clipLabel(override) : (skill?.label ?? null);
      return { idx: i, rel, label, fromBinding: !!override, skill };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [skills, bindRev, hud.slotCount]);

  // Live cooldown gate: slot index → epoch-ms when the skill is castable again.
  // A 100ms ticker re-renders the sweep while any slot is cooling down and prunes
  // expired entries so the interval stops once everything is ready.
  const [cooldowns, setCooldowns] = useState<Record<number, number>>({});
  const [classCooldowns, setClassCooldowns] = useState<Record<number, number>>({});
  useEffect(() => {
    if (!Object.values(cooldowns).some((end) => end > Date.now())) return;
    const id = window.setInterval(() => {
      setCooldowns((cd) => {
        const now = Date.now();
        const next: Record<number, number> = {};
        let changed = false;
        for (const [k, v] of Object.entries(cd)) {
          if (v > now) next[+k] = v;
          else changed = true;
        }
        return changed ? next : { ...cd };
      });
    }, 100);
    return () => window.clearInterval(id);
  }, [cooldowns]);

  /** Fraction (0..1) of a slot's cooldown still remaining (drives the sweep). */
  const cooldownFrac = (i: number) => {
    const cd = skills[i]?.cooldown ?? 0;
    const end = cooldowns[i];
    if (!cd || !end) return 0;
    return Math.max(0, Math.min(1, (end - Date.now()) / (cd * 1000)));
  };

  const classCooldownFrac = (i: number) => {
    const cd = classSkills[i]?.cooldown ?? 0;
    const end = classCooldowns[i];
    if (!cd || !end) return 0;
    return Math.max(0, Math.min(1, (end - Date.now()) / (cd * 1000)));
  };

  useEffect(() => {
    if (!Object.values(classCooldowns).some((end) => end > Date.now())) return;
    const id = window.setInterval(() => {
      setClassCooldowns((cd) => {
        const now = Date.now();
        const next: Record<number, number> = {};
        let changed = false;
        for (const [k, v] of Object.entries(cd)) {
          if (v > now) next[+k] = v;
          else changed = true;
        }
        return changed ? next : { ...cd };
      });
    }, 100);
    return () => window.clearInterval(id);
  }, [classCooldowns]);

  const castSlot = (i: number) => {
    const now = Date.now();
    if ((cooldowns[i] ?? 0) > now) return; // still on cooldown — block the recast
    const sk = skills[i];
    if (sk?.cost?.mana && !spendMana(sk.cost.mana)) return;
    if (sk?.cost?.stamina && !spendStamina(sk.cost.stamina)) return;
    const strike = resolveSkillClip(i, sk?.baked);
    const rel = sk?.cast?.windup ?? strike;
    if (!rel) return;
    requestSkill(
      rel,
      true,
      skills[i]?.id ?? null,
      resolveSkillBlend(i, skills[i]?.id, skills[i]?.animKey),
      skills[i]?.cast?.extend ?? 1,
      skills[i]?.cast?.follow ?? null,
    );
    // Self-buffs / DoT hints from skill id + description (statusEffects SSOT).
    if (sk) {
      const hints = statusesFromSkillHint(sk.id, sk.description ?? "");
      const api = useWorldDevVitals.getState();
      for (const h of hints) {
        // Player-cast self effects only (haste, regen, iron skin, adrenaline).
        if (
          h.id === "haste" ||
          h.id === "adrenaline" ||
          h.id === "regen_boost" ||
          h.id === "iron_skin" ||
          h.id === "shield"
        ) {
          api.applyStatusId(h.id, { duration: h.duration, stacks: h.stacks });
        }
      }
    }
    const cd = skills[i]?.cooldown ?? 0;
    if (cd > 0) setCooldowns((c) => ({ ...c, [i]: now + cd * 1000 }));
  };

  const castClassSlot = (i: number) => {
    const sk = classSkills[i];
    if (!sk?.baked) return;
    const now = Date.now();
    if ((classCooldowns[i] ?? 0) > now) return;
    if (sk.cost?.mana && !spendMana(sk.cost.mana)) return;
    if (sk.cost?.stamina && !spendStamina(sk.cost.stamina)) return;
    requestSkill(
      sk.cast?.windup ?? sk.baked,
      true,
      sk.id,
      sk.blend,
      sk.cast?.extend ?? 1,
      sk.cast?.follow ?? null,
    );
    if (sk) {
      const hints = statusesFromSkillHint(sk.id, sk.description ?? "");
      const api = useWorldDevVitals.getState();
      for (const h of hints) {
        if (
          h.id === "haste" ||
          h.id === "adrenaline" ||
          h.id === "regen_boost" ||
          h.id === "iron_skin" ||
          h.id === "shield"
        ) {
          api.applyStatusId(h.id, { duration: h.duration, stacks: h.stacks });
        }
      }
    }
    const cd = sk.cooldown ?? 0;
    if (cd > 0) setClassCooldowns((c) => ({ ...c, [i]: now + cd * 1000 }));
  };

  const combatHandlers = useMemo<CombatHotbarHandlers>(
    () => ({
      onConsumable: () => setMainPanelOpen(true),
      onShiftClass: (i) => castClassSlot(i),
      onShiftUtility: (i) => {
        if (i === 0) requestDodge("b");
        else if (i === 1) setBlockHold(true);
        else setMainPanelOpen(true);
      },
    }),
    [setMainPanelOpen],
  );

  useWorldInput(
    skills,
    mode,
    capture,
    classSkills,
    hud.showClassBar,
    castClassSlot,
    combatHandlers,
  );

  /** Multi-line action-bar tooltip: label, damage/type, cost, cooldown, effect. */
  const skillTooltip = (s: { idx: number; label: string | null; fromBinding: boolean; skill: WorldSkill | null }) => {
    if (!s.label) return `Skill ${s.idx + 1} — unbound`;
    const sk = s.skill;
    const lines = [`${s.label}${s.fromBinding ? " (bound clip)" : ""}`];
    if (sk) {
      lines.push(`Damage: ${sk.damage} (${sk.damageType})`);
      const cost = sk.cost?.mana
        ? `${sk.cost.mana} mana`
        : sk.cost?.stamina
          ? `${sk.cost.stamina} stamina`
          : "free";
      lines.push(`Cost: ${cost}`);
      lines.push(`Cooldown: ${sk.cooldown ? `${sk.cooldown}s` : "none"}`);
      if (sk.effects.length) lines.push(`Effect: ${sk.effects.join(", ")}`);
      if (sk.description) lines.push(sk.description);
    }
    return lines.join("\n");
  };

  const clearBinding = (target: BindTarget) => {
    setBinding(target, null);
    setBindRev((n) => n + 1);
  };
  const clearAllBindings = () => {
    resetAnimBindings();
    setBindRev((n) => n + 1);
  };

  const [skyId, setSkyId] = useState<SkyPresetId>(loadSkyPreset);
  const [assetWarning, setAssetWarning] = useState<string | null>(null);
  const [animOpen, setAnimOpen] = useState(false);
  const [animatorOpen, setAnimatorOpen] = useState(true);
  const [hatOpen, setHatOpen] = useState(false);
  const [hatCfg, setHatCfg] = useState<HatConfig>(loadHatConfig);
  const [tomeOpen, setTomeOpen] = useState(false);
  const [tomeColors, setTomeColors] = useState<string[]>(loadTomeColors);
  const [rendererBackend, setRendererBackend] = useState<RendererBackend | null>(null);
  const [rendererMode, setRendererMode] = useState<RendererMode>(loadRendererMode);

  // Mirror the hat config into the worldStore singleton (GameCharacter reads it in
  // its frame loop) and persist it. Runs on mount too, so a saved hat reappears.
  useEffect(() => {
    setHat(hatCfg);
    if (typeof localStorage !== "undefined") localStorage.setItem(HAT_KEY, JSON.stringify(hatCfg));
  }, [hatCfg]);

  useEffect(() => {
    setTomeProp({ colors: tomeColors });
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(TOME_KEY, JSON.stringify(tomeColors));
    }
  }, [tomeColors]);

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
      {isTutorial && <TutorialProductionBar />}
      <Canvas
        key={rendererMode}
        shadows
        dpr={[1, 2]}
        camera={{ position: [0, 4, 9], fov: 50 }}
        gl={(props) => createWorldRenderer(props, rendererMode, setRendererBackend)}
      >
        <Suspense fallback={null}>
          <WorldScene
            race={race}
            presetId={presetId}
            prefabId={resolvedPrefabId}
            mode={mode}
            sky={SKY_PRESETS[skyId]}
            apiWeaponId={activeWeaponId}
          />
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

      {/* Capture banner — shown while a clip is armed for binding. The next
          recognised input (handled inside useWorldInput) binds it; Esc cancels. */}
      {armed && (
        <div className="pointer-events-none absolute left-1/2 top-4 z-50 -translate-x-1/2">
          <div className="flex items-center gap-2 rounded-lg border border-amber-400/50 bg-amber-950/90 px-4 py-2 text-sm text-amber-100 shadow-lg backdrop-blur">
            <Link2 className="h-4 w-4 shrink-0 text-amber-300" />
            <span>
              Press a key to bind{" "}
              <span className="font-semibold text-amber-200">{armed.label}</span>
              {" "}— <span className="text-amber-100/70">Esc to cancel</span>
            </span>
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
          <button
            type="button"
            onClick={() => usePanelStore.getState().setMainPanelOpen(true)}
            className="inline-flex w-fit items-center gap-2 rounded-md border border-amber-400/30 bg-amber-950/50 px-3 py-1.5 text-sm font-medium text-amber-100 backdrop-blur hover:bg-amber-900/60"
          >
            <Backpack className="h-4 w-4" />
            Main Panel
          </button>
        </div>

        {hud.showLoadout && (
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
                  {classLabelForPreset(id)}
                </button>
              );
            })}
          </div>

          <div className="mb-1 mt-3 text-[10px] font-semibold uppercase tracking-widest text-amber-200/50">
            Sky / Weather
          </div>
          <div className="flex flex-wrap gap-1.5">
            {SKY_PRESET_LIST.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setSkyId(s.id);
                  saveSkyPreset(s.id);
                }}
                title={s.label}
                className={
                  "rounded px-2.5 py-1 text-xs font-medium transition-colors " +
                  (skyId === s.id
                    ? "bg-amber-500 text-black"
                    : "bg-white/10 text-white/80 hover:bg-white/20")
                }
              >
                {s.label}
              </button>
            ))}
          </div>

          {(() => {
            const p = getPreset(race, presetId);
            return (
              <div
                className="mt-3 rounded-md border-l-2 px-2.5 py-2"
                style={{ borderColor: p.color, background: "rgba(0,0,0,0.35)" }}
              >
                <div className="text-xs font-bold" style={{ color: p.color }}>
                  {RACE_ASSETS[race].name} · {classLabelForPreset(presetId)}
                </div>
                <div className="text-[11px] leading-snug text-white/60">{p.description}</div>
              </div>
            );
          })()}
        </div>
        )}
      </div>

      {/* EDIT toggle — reopens the editor dock when it's been closed. */}
      {!hud.editorOpen && (
        <button
          type="button"
          onClick={() => patchHud({ editorOpen: true })}
          className="pointer-events-auto absolute right-4 top-14 z-40 inline-flex items-center gap-1.5 rounded-md border border-amber-400/40 bg-amber-950/60 px-3 py-1.5 text-xs font-semibold uppercase tracking-widest text-amber-100 backdrop-blur hover:bg-amber-900/70"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Edit
        </button>
      )}

      {/* Editor dock — one draggable / resizable / scalable window hosting every
          tool panel. The panel bodies below are reused unchanged (no duplicated
          logic); the dock just gives them a movable, settings-driven shell. */}
      {hud.editorOpen && (
        <EditWindow
          title="Editor"
          icon={<SlidersHorizontal className="h-3.5 w-3.5 shrink-0 text-amber-300" />}
          pos={hud.pos}
          size={hud.size}
          scale={hud.scale}
          onMove={(pos) => patchHud({ pos })}
          onResize={(size) => patchHud({ size })}
          onClose={() => patchHud({ editorOpen: false })}
        >
          <div className="flex flex-col gap-3">
            <HudSettingsPanel hud={hud} onChange={patchHud} onReset={resetHud} />

            {hud.panels.camera && (
        <div className="rounded-lg border border-white/10 bg-black/55 p-2 backdrop-blur">
          <div className="mb-1 px-1 text-xs font-semibold uppercase tracking-widest text-white/50">
            Camera
          </div>
          <div className="flex gap-1.5">
            {CAMERA_MODE_LIST.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => chooseCameraMode(m)}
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
            )}

        {/* Animator — the in-world tool: hotkey legend, the equipped loadout's
            weapon skills (play + assigned clip), and a 4-way dodge. lucide only. */}
        {hud.panels.animator && (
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
              {/* Weapon skills (Q/E/R/F/G/T) — 16 types × 6 slots */}
              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className="text-[10px] font-semibold uppercase tracking-widest text-amber-200/50">
                    Weapon Skills
                    {activeWeaponId ? (
                      <span className="ml-1 normal-case text-white/45">({activeWeaponId})</span>
                    ) : null}
                  </span>
                  <select
                    value={weaponLab}
                    onChange={(e) => setWeaponLab(e.target.value as ApiWeaponId | "")}
                    title="Override equipped weapon for skill/anim testing"
                    className="max-w-[7.5rem] truncate rounded border border-white/15 bg-black/60 px-1 py-0.5 text-[9px] text-white/70"
                  >
                    <option value="">Equipped</option>
                    {API_WEAPON_IDS.map((id) => (
                      <option key={id} value={id}>
                        {id}
                      </option>
                    ))}
                  </select>
                </div>
                {!skills.some((s) => s) ? (
                  <p className="text-[11px] leading-snug text-white/40">
                    No baked skill clips for this loadout yet.
                  </p>
                ) : (
                  <div className="space-y-1">
                    {skills.map((s, i) =>
                      s ? (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() =>
                          requestSkill(
                            s.cast?.windup ?? s.baked,
                            true,
                            s.id,
                            resolveSkillBlend(i, s.id, s.animKey),
                            s.cast?.extend ?? 1,
                            s.cast?.follow ?? null,
                          )
                        }
                        title={`${s.slotKind ? `${s.slotKind} · ` : ""}${s.description} · ${s.animKey}`}
                        className="flex w-full items-center gap-2 rounded-md border border-white/10 bg-white/5 px-2 py-1.5 text-left hover:bg-white/15"
                      >
                        <kbd className="flex h-5 w-5 shrink-0 items-center justify-center rounded border border-amber-400/40 bg-amber-950/60 text-[10px] font-bold text-amber-200">
                          {skillHotkeys[i] ?? ""}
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
                    ) : null,
                    )}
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
                  <LegendRow keys="Sprint+Alt" desc="Slide (hold pose @1s)" />
                  <LegendRow keys="Climb+Alt" desc="Wall jump off climb" />
                  <LegendRow keys="Space" desc="Jump" />
                  <LegendRow keys="V" desc="Attack" />
                  <LegendRow keys="Focus+LMB" desc="1H slash (simple)" />
                  <LegendRow keys="MMB" desc="Uppercut (knock-up)" />
                  <LegendRow keys={blockHotkey} desc="Shield block" />
                  <LegendRow keys="2× WASD" desc="Directional dodge (fwd/back/L/R)" />
                  <LegendRow keys={DODGE_KEY_LABEL} desc="Dodge (uses move direction)" />
                  <LegendRow keys="G" desc="Aerial evade — 1.5s invuln (air dodge)" />
                  <LegendRow keys="Ctrl" desc="Cover/sneak near wall (toggle; RMB peeks OK)" />
                  <LegendRow keys={skillHotkeys.join("/") || "—"} desc="Skills" />
                  <LegendRow keys="B / N" desc="Push / Pull" />
                  <LegendRow keys={STOP_KEY_LABEL} desc="Stop anim" />
                </div>
              </div>
            </div>
          )}
        </div>
        )}

        {/* AI Assistant — chat-driven skill/VFX/catalog edits; proposes, the
            player previews + confirms; durable per GRUDGE ID (Task #12). */}
        <AiAssistantPanel onBindingsChanged={() => setBindRev((n) => n + 1)} />

        {/* Appearance — live-character mesh visibility / variant swap (ported
            from the lab MeshPanel; applies on top of the equipped gear preset). */}
        <AppearancePanel />

        {/* Skill VFX Lab — author per-skill VFX + impact physics, fire on the
            live character; knocks back the NPC dummies (Task #66). */}
        {hud.panels.skillVfx && <SkillVfxEditor />}

        {/* Effect Library — deploy all 14 catalogued .3dfx effects (vfxgrudge sandbox). */}
        {hud.panels.effectLibrary && <EffectLibraryPanel />}

        {/* Parkour training — wall run / wall jump / climb against the course. */}
        {hud.panels.parkour && <ParkourPanel />}

        {/* Physics tuning — gravity + agility burst force (jump/dash/roll/dodge). */}
        {hud.panels.physics && <PhysicsPanel />}

        {/* Foot planting — plant feet on the ground + kit stairs (cosmetic IK). */}
        {hud.panels.footIk && <FootIkPanel />}

        {/* Anim test panel — plays baked on-theme clips on the live character. */}
        {hud.panels.animTest && (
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
            <div className="max-h-[56vh] space-y-1 overflow-y-auto px-2 pb-2">
              {/* Current bindings (overrides) + clear / reset */}
              <BindingSummary
                clipLabel={clipLabel}
                onClear={clearBinding}
                onReset={clearAllBindings}
              />

              <button
                type="button"
                onClick={() => clearPreview()}
                className="flex w-full items-center gap-2 rounded-md border border-white/10 bg-white/5 px-2 py-1.5 text-left text-xs font-medium text-white/80 hover:bg-white/15"
              >
                <Square className="h-3.5 w-3.5 shrink-0" />
                Stop · resume locomotion
              </button>
              <p className="px-1 text-[10px] leading-relaxed text-white/40">
                Click a clip to preview. <Link2 className="inline h-3 w-3 -mt-0.5" /> arms “Set”:
                then press 1-5 (skill), W / Shift+W / Alt+W (run/sprint/walk), X (idle), or
                Ctrl+WASD (roll) to bind it. Esc cancels.
              </p>
              {ANIM_LIBRARY_BAKED.map((a) => (
                <div
                  key={a.key}
                  className="group flex items-center gap-1 rounded-md pr-1 hover:bg-white/10"
                >
                  <button
                    type="button"
                    title={`${a.clip} · ${a.loop ? "loop" : "one-shot"}`}
                    onClick={() => requestPreview(a.baked as string, a.loop)}
                    className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs text-white/80"
                  >
                    {a.loop ? (
                      <Repeat className="h-3.5 w-3.5 shrink-0 text-sky-400" />
                    ) : (
                      <Play className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                    )}
                    <span className="truncate">{a.label ?? a.key}</span>
                  </button>
                  <button
                    type="button"
                    title={`Set “${a.label ?? a.key}” — then press the target input`}
                    onClick={() => setArmed({ clip: a.baked as string, label: a.label ?? a.key })}
                    className={
                      "flex h-6 w-6 shrink-0 items-center justify-center rounded border transition-colors " +
                      (armed?.clip === a.baked
                        ? "border-amber-400 bg-amber-500/30 text-amber-200"
                        : "border-white/15 bg-black/40 text-white/55 hover:bg-white/15 hover:text-white/90")
                    }
                  >
                    <Link2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              <p className="px-1 pt-1 text-[10px] leading-relaxed text-white/40">
                Loops hold until you move; one-shots return to locomotion.
              </p>
            </div>
          )}
        </div>
        )}

        {/* Gear trial — attaches the modular hat GLB to the head bone (auto-fit),
            with live placement tunables (persisted). Proof-of-concept for modular
            equipment on the unified Bip001 skeleton. */}
        {hud.panels.hat && (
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
        )}

        {hud.panels.tome && (
        <div className="rounded-lg border border-white/10 bg-black/55 backdrop-blur">
          <button
            type="button"
            onClick={() => setTomeOpen((o) => !o)}
            className="flex w-full items-center justify-between gap-2 px-3 py-2 text-xs font-semibold uppercase tracking-widest text-white/60 hover:text-white/90"
          >
            <span className="flex items-center gap-1.5">
              <BookOpen className="h-3.5 w-3.5" />
              Tome · Grimoire
            </span>
            {tomeOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
          {tomeOpen && (
            <div className="space-y-2 px-3 pb-3">
              <p className="text-[10px] leading-relaxed text-white/45">
                Equip a tome in the off-hand to show the grimoire GLB. Tints multiply the
                authored baseColor maps; cast skills play grimoire open / channel / finish
                clips alongside character magic anims.
              </p>
              <div className="grid grid-cols-3 gap-2">
                {tomeColors.map((hex, i) => (
                  <label key={i} className="flex flex-col gap-0.5 text-[9px] font-semibold uppercase tracking-widest text-white/40">
                    <span>Mat {i + 1}</span>
                    <input
                      type="color"
                      value={hex}
                      onChange={(e) =>
                        setTomeColors((prev) => {
                          const next = [...prev];
                          next[i] = e.target.value;
                          return next;
                        })
                      }
                      className="h-8 w-full cursor-pointer rounded border border-white/15 bg-transparent"
                    />
                  </label>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setTomeColors([...TOME_COLOR_DEFAULTS])}
                className="flex w-full items-center justify-center gap-1.5 rounded-md border border-white/10 bg-white/5 px-2 py-1.5 text-xs font-medium text-white/75 hover:bg-white/15"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset tints
              </button>
            </div>
          )}
        </div>
        )}
          </div>
        </EditWindow>
      )}

      {/* VFX trial — one-shot sandbox effects (start → finish, then cleared). */}
      <div className="pointer-events-auto absolute right-3 top-1/2 z-40 w-44 -translate-y-1/2 rounded-lg border border-white/10 bg-black/55 p-2.5 backdrop-blur">
        <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-white/60">
          <Flame className="h-3.5 w-3.5" />
          VFX Trial
        </div>
        <label className="mb-2 flex cursor-pointer items-center justify-between gap-2 text-xs font-medium text-white/80">
          <span>Hot Hands</span>
          <button
            type="button"
            role="switch"
            aria-checked={vfxAuraOn}
            onClick={() => {
              const next = !vfxAuraOn;
              setVfxAuraOn(next);
              setVfxAura(next);
              setFantasyPersistent(next ? "fire_hand" : null);
            }}
            className={
              "relative h-5 w-9 shrink-0 rounded-full transition-colors " +
              (vfxAuraOn ? "bg-orange-500" : "bg-white/20")
            }
          >
            <span
              className={
                "absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all " +
                (vfxAuraOn ? "left-[1.125rem]" : "left-0.5")
              }
            />
          </button>
        </label>
        <button
          type="button"
          onClick={() => deployCatalogEffect("fire_hand", "caster")}
          className="mb-2 flex w-full items-center justify-center gap-1.5 rounded-md border border-white/10 bg-white/5 px-2 py-1.5 text-xs font-medium text-white/75 hover:bg-white/15"
        >
          <Flame className="h-3.5 w-3.5" />
          Hot Hands
        </button>
        <button
          type="button"
          onClick={() => fireWispVolley()}
          className="mb-1.5 flex w-full items-center justify-center gap-1.5 rounded-md border border-white/10 bg-white/5 px-2 py-1.5 text-xs font-medium text-white/75 hover:bg-white/15"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Fire Wisp
        </button>
        <button
          type="button"
          onClick={() => fireDragonSummon()}
          className="mb-1.5 flex w-full items-center justify-center gap-1.5 rounded-md border border-orange-500/30 bg-orange-500/10 px-2 py-1.5 text-xs font-medium text-orange-200 hover:bg-orange-500/20"
        >
          <Flame className="h-3.5 w-3.5" />
          Fire Dragon
        </button>
        <button
          type="button"
          onClick={() => fireGetsugaSlash()}
          className="flex w-full items-center justify-center gap-1.5 rounded-md border border-white/10 bg-white/5 px-2 py-1.5 text-xs font-medium text-white/75 hover:bg-white/15"
        >
          <Swords className="h-3.5 w-3.5" />
          Slash
        </button>
      </div>

      {/* Renderer picker — choose how the world renders so it runs on low-end
          hardware too. Auto prefers WebGPU and falls back to WebGL; WebGL forces
          the most-compatible path. Switching rebuilds the Canvas (key). The dot
          shows the backend actually resolved for the current choice. */}
      <div className="pointer-events-auto absolute bottom-28 left-1/2 z-40 flex -translate-x-1/2 items-center gap-1.5 rounded-md border border-white/10 bg-black/45 px-1.5 py-1 backdrop-blur">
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

      {/* Top-centre: Weapons-Mastery readout + quick-allocate popover. Reads/
          writes the shared panelStore mastery state (same as the Main Panel). */}
      {hud.showMastery && <MasteryHud />}

      <WorldSkillsHud
        hud={hud}
        weaponSkills={skills}
        weaponBar={weaponBar}
        onWeaponBarChange={(next) => setWorldWeaponBar(weaponBarKey, next)}
        classId={classId}
        classBar={classBar}
        onClassBarChange={(next) => setWorldClassBar(classId, next)}
        onCastWeapon={castSlot}
        onCastClass={castClassSlot}
        blocking={blocking}
      />

      {/* Worge shapeshifting grimoire (click-driven; respects reserved hotkeys). */}
      <FormHud />
      <CompanionHud />

      {/* HUD — Q cycles combat · harvest (Layout 4) · RTS/build command */}
      <div className="pointer-events-none absolute bottom-4 left-1/2 z-30 flex -translate-x-1/2 flex-col items-center gap-2">
        <div className="pointer-events-none rounded border border-amber-500/25 bg-black/50 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.2em] text-amber-200/80">
          {PLAY_HUD_MODE_LABELS[playHudMode]} · <span className="text-amber-100/50">Q</span> cycle
        </div>
        <div className="flex items-end gap-3">
          {playHudMode !== "rts" && (
            <div
              className="pointer-events-auto flex items-center gap-2.5 px-3 py-2"
              style={{ ...frame(tex("Window/Window_Background.png"), { slice: 26, width: 14 }) }}
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-amber-500/60 bg-black/50 text-[11px] font-bold uppercase text-amber-200">
                {race.slice(0, 2)}
              </div>
              <div className="w-40">
                <div className="mb-0.5 truncate text-[11px] font-bold capitalize tracking-wide text-amber-100">
                  {race.replace(/-/g, " ")} · {presetId}
                </div>
                <ResourceBar value={devHp} height={11} color="linear-gradient(180deg,#ef5350,#a31515)" label="HP" />
                <div className="mt-0.5">
                  <ResourceBar value={devStamina} height={7} color="linear-gradient(180deg,#fbbf24,#b45309)" label="Stamina" />
                </div>
                <div className="mt-0.5">
                  <ResourceBar value={devMana} height={7} color="linear-gradient(180deg,#42a5f5,#1454a3)" label="Mana" />
                </div>
              </div>
            </div>
          )}

          <PlayHudCluster
            mode={playHudMode}
            combatMode={hud.combatMode}
            showClassBar={hud.showClassBar}
            devUnlockAllTools={hud.devUnlockAllTools}
            ownedToolIds={ownedToolIds}
            activeHarvestToolId={activeHarvestToolId}
            onActiveHarvestTool={setActiveHarvestToolId}
            weaponSlots={actionSlots.slice(0, WEAPON_SLOT_COUNT).map((s) => {
              const sk = s.skill;
              const cost = sk?.cost;
              const costN = cost?.mana ?? cost?.stamina ?? 0;
              return {
                id: String(s.idx),
                iconUrl: sk?.iconPath ? grudgeAssetUrl(sk.iconPath) : undefined,
                Icon: sk
                  ? worldSkillIcon(sk.id, sk.label, sk.icon, sk.iconPath, sk.animKey)
                  : Zap,
                hotkey: skillHotkeys[s.idx] ?? String(s.idx + 1),
                selected: s.fromBinding,
                cooldown: cooldownFrac(s.idx),
                cost: costN > 0 ? { value: costN, kind: cost?.mana ? "mana" : "stamina" } : null,
                empty: !s.rel,
                tooltip: skillTooltip(s),
                onActivate: () => castSlot(s.idx),
              };
            })}
            classSkills={classSkills}
            classCooldownFrac={classCooldownFrac}
            castClassSlot={castClassSlot}
            consumableBag={gear.bag}
            onConsumablePanel={() => setMainPanelOpen(true)}
            onDodge={() => requestDodge("b")}
            onBlock={() => setBlockHold(true)}
            onPanel={() => setMainPanelOpen(true)}
          />
        </div>
      </div>

      {/* Bottom-left: movement D-pad */}
      {hud.showMovePad && (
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
      )}

      {/* Bottom-right: combat actions + camera pad */}
      <div className="absolute bottom-6 right-6 flex items-end gap-4">
        {hud.showCombatPad && (
        <div className="flex flex-col items-center gap-1.5">
          <button
            type="button"
            onClick={() => requestJump()}
            aria-label="Jump"
            title="Jump (Space)"
            className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-black/40 text-white backdrop-blur transition-colors hover:bg-white/15 active:bg-white/25"
          >
            <ArrowUp className="h-5 w-5" />
          </button>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => requestForceBlast("push")}
              aria-label="Force push"
              title="Force push (B)"
              className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-black/40 text-white backdrop-blur transition-colors hover:bg-white/15 active:bg-white/25"
            >
              <Hand className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => requestForceBlast("pull")}
              aria-label="Force pull"
              title="Force pull (N)"
              className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-black/40 text-white backdrop-blur transition-colors hover:bg-white/15 active:bg-white/25"
            >
              <Magnet className="h-5 w-5" />
            </button>
          </div>
        </div>
        )}

        {hud.showCombatPad && (
        <button
          type="button"
          onClick={() => requestAttack()}
          aria-label="Attack"
          title="Attack (V)"
          className="flex h-16 w-16 items-center justify-center rounded-full border border-primary/40 bg-primary/30 text-white backdrop-blur transition-colors hover:bg-primary/50 active:bg-primary/70"
        >
          <Swords className="h-7 w-7" />
        </button>
        )}

        {hud.showCamPad && (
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
        )}
      </div>

      <MainPanelOverlay />
    </div>
  );
}
