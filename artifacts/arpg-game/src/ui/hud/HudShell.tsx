import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  AlertTriangle,
  Coins,
  Film,
  Gamepad2,
  Keyboard,
  LayoutGrid,
  Loader2,
  Menu,
  Package,
  Pause,
  Play,
  RotateCcw,
  Settings,
  ShoppingBag,
  Skull,
  SlidersHorizontal,
  Swords,
  Target,
  Timer,
  Trophy,
  User,
  X,
  Zap,
  Sparkles,
  Axe,
  Hammer,
  TreePine,
} from "lucide-react";
import {
  GAMEPLAY_MODES,
  type GameplayMode,
} from "@workspace/game-content";

const MODE_META = GAMEPLAY_MODES;
import { WeaponTuner } from "../../pages/WeaponTuner";
import { CourseTuner } from "../../pages/CourseTuner";
import {
  getCharacterState,
  setCharacterId,
  setPresetId,
  subscribeCharacterState,
} from "../../scene/characterState";
import { setAbilityProfile } from "../abilityStore";
import {
  GAME_CHARACTERS,
  isRaceCharacterId,
  HEAVY_CLIPS,
  HEAVY_PACK_LABELS,
  RACALVIN_CLIPS,
  type RacalvinPack,
  WEAPONS,
  WEAPONS_BY_ID,
  isFirearmKind,
  type GameCharacter,
  type HeavyPack,
} from "@workspace/character-kit";
import {
  getWeaponState,
  setEnabled,
  subscribeWeaponState,
  toggleEditMode,
} from "../../scene/weaponState";
import {
  ammoFor,
  getRangeStats,
  isReloading,
  magSizeFor,
  resetRange,
  startTimedChallenge,
  subscribeRangeStats,
  TIMED_DURATIONS,
} from "../../scene/shooting";
import {
  closeOverlay,
  getActivePanel,
  getOverlay,
  getUiSettings,
  isDockOpen,
  openOverlay,
  patchUiSettings,
  setActivePanel,
  setDockOpen,
  subscribeUi,
  toggleDock,
  toggleOverlay,
  type HudPanel,
} from "../uiStore";
import { equipWeapon, getInventoryState, subscribeInventory } from "../inventoryStore";
import { weaponIconUrl } from "../itemIcons";
import { InventoryWindow } from "../kasaya/InventoryWindow";
import { ShopWindow } from "../kasaya/ShopWindow";
import {
  isCrosshairActive,
  setCombatHudActive,
  subscribeCombatCursor,
} from "../../controller/combatCursor";
import { onWeaponWheelSelect } from "../../controller/inputState";
import {
  getCombatCamView,
  subscribeCombatCam,
} from "../../scene/combatCamera";
import { AbilityBar, bindAbilityKeys } from "./AbilityBar";
import { GunWheel } from "./GunWheel";
import { WeaponBar } from "./WeaponBar";
import { HydraCombatChrome } from "./HydraCombatChrome";
import { RadialMenu } from "../radial";
import { CrosshairOverlay } from "./CrosshairOverlay";
import { DangerRoomPanel } from "../danger/DangerRoomPanel";
import {
  getDangerRoomState,
  subscribeDangerRoom,
  toggleLabMode,
} from "../../scene/danger/dangerRoomStore";
import {
  cycleGameplayModeLocal,
  getGameplayMode,
  setGameplayMode,
  subscribeGameplayMode,
} from "../gameplayModeStore";
import "../hud.css";

const MODE_ICONS: Record<GameplayMode, React.ReactNode> = {
  combat: <Swords size={14} />,
  harvest: <TreePine size={14} />,
  build: <Hammer size={14} />,
};

const PACK_ORDER: HeavyPack[] = [
  "rifle",
  "shooter",
  "pistol",
  "shotgun",
  "bow",
  "action",
  "knockout",
  "magic",
  "extra",
  "parkour",
];

const CHARACTER_GROUPS: { title: string; kind: GameCharacter["kind"] }[] = [
  { title: "Legends", kind: "legend" },
  { title: "Grudges", kind: "heavy" },
  { title: "Soldiers", kind: "soldier" },
  { title: "Toon RTS", kind: "race" },
];

const DOCK_TABS: { id: HudPanel; label: string; icon: React.ReactNode }[] = [
  { id: "loadout", label: "Loadout", icon: <User size={12} /> },
  { id: "danger", label: "Danger Room", icon: <Sparkles size={12} /> },
  { id: "range", label: "Range", icon: <Target size={12} /> },
  { id: "anim", label: "Anim", icon: <Film size={12} /> },
  { id: "tune", label: "Tune", icon: <SlidersHorizontal size={12} /> },
  { id: "settings", label: "Settings", icon: <Settings size={12} /> },
];

export interface HudShellProps {
  ready: boolean;
  error: string | null;
  assetWarn: string | null;
  previewKey: string | null;
  onPreviewKey: (key: string | null) => void;
}

export function HudShell({
  ready,
  error,
  assetWarn,
  previewKey,
  onPreviewKey,
}: HudShellProps) {
  const ui = useSyncExternalStore(subscribeUi, getUiSettings, getUiSettings);
  const dockOpen = useSyncExternalStore(subscribeUi, isDockOpen, isDockOpen);
  const panel = useSyncExternalStore(subscribeUi, getActivePanel, getActivePanel);
  const overlay = useSyncExternalStore(subscribeUi, getOverlay, getOverlay);
  const inventory = useSyncExternalStore(
    subscribeInventory,
    getInventoryState,
    getInventoryState,
  );

  const { characterId, presetId } = useSyncExternalStore(
    subscribeCharacterState,
    getCharacterState,
    getCharacterState,
  );

  useEffect(() => {
    setAbilityProfile(isRaceCharacterId(characterId) ? "toon" : "shooter");
  }, [characterId]);
  const weaponState = useSyncExternalStore(
    subscribeWeaponState,
    getWeaponState,
    getWeaponState,
  );
  const rangeStats = useSyncExternalStore(
    subscribeRangeStats,
    getRangeStats,
    getRangeStats,
  );
  const dangerRoom = useSyncExternalStore(
    subscribeDangerRoom,
    getDangerRoomState,
    getDangerRoomState,
  );
  const combatCam = useSyncExternalStore(
    subscribeCombatCam,
    getCombatCamView,
    getCombatCamView,
  );
  const gameplayMode = useSyncExternalStore(
    subscribeGameplayMode,
    getGameplayMode,
    getGameplayMode,
  );

  const [activePack, setActivePack] = useState<HeavyPack>("shooter");
  const [activeRacPack, setActiveRacPack] = useState<RacalvinPack>("loco");
  const [hitMarker, setHitMarker] = useState(0);
  const [gainPop, setGainPop] = useState(0);
  const lastTick = useRef(0);
  const lastGainTick = useRef(0);

  useEffect(() => {
    if (rangeStats.hitTick !== lastTick.current) {
      lastTick.current = rangeStats.hitTick;
      setHitMarker((n) => n + 1);
    }
  }, [rangeStats.hitTick]);

  useEffect(() => {
    if (rangeStats.gainTick !== lastGainTick.current) {
      lastGainTick.current = rangeStats.gainTick;
      setGainPop((n) => n + 1);
    }
  }, [rangeStats.gainTick]);

  // I/B — inventory & shop · M/Esc — menu · 1–5 — abilities · hold F — gun wheel.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (document.activeElement?.tagName === "INPUT") return;

      if (e.code === "KeyI" && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        toggleOverlay("inventory");
        return;
      }
      if (e.code === "KeyB" && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        toggleOverlay("shop");
        return;
      }
      if (e.code === "Escape") {
        if (overlay) {
          e.preventDefault();
          closeOverlay();
          return;
        }
        e.preventDefault();
        toggleDock();
        return;
      }
      if (e.code === "KeyM" && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        toggleDock();
        return;
      }
      if (e.code === "KeyV" && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        toggleLabMode();
        setActivePanel("danger");
        setDockOpen(true);
      }
      // Gameplay mode: C combat · H harvest · B already shop — use Tab cycle for modes
      if (e.code === "KeyC" && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
        e.preventDefault();
        setGameplayMode("combat");
        return;
      }
      if (e.code === "KeyH" && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        setGameplayMode("harvest");
        return;
      }
      if (e.code === "KeyN" && !e.ctrlKey && !e.metaKey) {
        // N = build mode (B is shop in ARPG)
        e.preventDefault();
        setGameplayMode("build");
        return;
      }
      if (e.code === "Tab" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        cycleGameplayModeLocal();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [overlay]);

  useEffect(() => {
    return bindAbilityKeys(ready && !dockOpen && !overlay, () => {});
  }, [ready, dockOpen, overlay]);

  useEffect(() => {
    return onWeaponWheelSelect((weaponId) => {
      equipWeapon(weaponId);
    });
  }, []);

  useEffect(() => {
    if (ready && ui.showCombatHud) {
      setCombatHudActive(true);
      return () => setCombatHudActive(false);
    }
    setCombatHudActive(false);
    return undefined;
  }, [ready, ui.showCombatHud]);

  const crosshairActive = useSyncExternalStore(
    subscribeCombatCursor,
    isCrosshairActive,
    isCrosshairActive,
  );

  const equipped =
    weaponState.enabled && weaponState.weaponId
      ? WEAPONS_BY_ID[weaponState.weaponId]
      : undefined;
  const isFirearm = !!equipped && isFirearmKind(equipped.kind);
  const reloading = isReloading();
  const mag = isFirearm && equipped ? ammoFor(equipped.id) : 0;
  const magSize = isFirearm && equipped ? magSizeFor(equipped.id) : 0;
  const accuracy =
    rangeStats.shots > 0
      ? Math.round((rangeStats.hits / rangeStats.shots) * 100)
      : 0;
  const isTimed = rangeStats.mode === "timed";
  const bestForDuration = rangeStats.bestScores[rangeStats.duration] ?? 0;
  const charLabel =
    GAME_CHARACTERS.find((c) => c.id === characterId)?.label ?? "Heavy";

  const isRacalvinChar = characterId === "racalvin";
  const clipsForPack = useMemo(
    () =>
      isRacalvinChar
        ? RACALVIN_CLIPS.filter((c) => c.pack === activeRacPack)
        : HEAVY_CLIPS.filter((c) => c.pack === activePack),
    [activePack, activeRacPack, isRacalvinChar],
  );

  return (
    <div className="arpg-hud-root">
      {ui.showViewportFrame && (
        <div className="arpg-viewport-frame">
          <span className="arpg-frame-corners" aria-hidden />
        </div>
      )}

      {/* Top bar */}
      <header className="arpg-topbar arpg-hud-interactive">
        <div className="arpg-brand">
          <div className="arpg-brand-mark">
            <Swords size={18} />
          </div>
          <div>
            <div className="arpg-brand-title">GRUDGE · ARPG</div>
            <div className="arpg-brand-sub">
              {MODE_META.find((m: (typeof MODE_META)[number]) => m.id === gameplayMode)?.label ??
                "Combat"}{" "}
              mode
            </div>
          </div>
        </div>
        <div className="arpg-topbar-actions">
          <div
            className="arpg-btn arpg-btn-sm"
            style={{ pointerEvents: "none", color: "var(--hud-gold)", fontFamily: "var(--hud-font-mono)" }}
            title="Gold"
          >
            <Coins size={12} /> {inventory.gold} G
          </div>
          <button
            type="button"
            className={`arpg-btn arpg-btn-sm ${overlay === "inventory" ? "arpg-btn-active" : ""}`}
            onClick={() => toggleOverlay("inventory")}
            title="Inventory (I)"
          >
            <Package size={12} />
          </button>
          <button
            type="button"
            className={`arpg-btn arpg-btn-sm ${overlay === "shop" ? "arpg-btn-active" : ""}`}
            onClick={() => toggleOverlay("shop")}
            title="Shop (B)"
          >
            <ShoppingBag size={12} />
          </button>
          <button
            type="button"
            className={`arpg-btn arpg-btn-icon ${dockOpen ? "arpg-btn-active" : ""}`}
            onClick={toggleDock}
            title="Menu (M)"
          >
            <Menu size={16} />
          </button>
          <button
            type="button"
            className="arpg-btn arpg-btn-sm"
            onClick={() => {
              setActivePanel("loadout");
            }}
          >
            <User size={12} /> {charLabel}
          </button>
          <button
            type="button"
            className="arpg-btn arpg-btn-sm"
            onClick={() => setActivePanel("settings")}
          >
            <Settings size={12} />
          </button>
        </div>
      </header>

      {/* Combat / Harvest / Build — HYDRA layout mode strip */}
      <div className="arpg-mode-strip arpg-hud-interactive" role="tablist" aria-label="Gameplay mode">
        {MODE_META.map((m: (typeof MODE_META)[number]) => (
          <button
            key={m.id}
            type="button"
            role="tab"
            aria-selected={gameplayMode === m.id}
            className={`arpg-mode-btn ${gameplayMode === m.id ? "on" : ""}`}
            style={{ ["--mode-accent" as string]: m.accent }}
            title={`${m.label} (${m.id === "build" ? "N" : m.keyHint}) — ${m.description}`}
            onClick={() => setGameplayMode(m.id)}
          >
            {MODE_ICONS[m.id as GameplayMode]}
            <span>{m.short}</span>
            <kbd>{m.id === "build" ? "N" : m.keyHint}</kbd>
          </button>
        ))}
      </div>
      {ready && (
        <div className="arpg-mode-hint">
          {MODE_META.find((m: (typeof MODE_META)[number]) => m.id === gameplayMode)?.description}
          {" · "}Tab cycle
        </div>
      )}

      {ready && dangerRoom.mode === "danger" && (
        <div className="arpg-banner arpg-hud-interactive" style={{ borderColor: "rgba(255,43,214,0.45)" }}>
          <Sparkles size={12} color="#ff2bd6" />
          Danger Room · {dangerRoom.presetId} · Racalvin on the decks
        </div>
      )}

      {ready && weaponState.editMode && (
        <div className="arpg-banner arpg-banner-edit">
          <Pause size={12} />
          Edit mode · Shift+Tab to resume
        </div>
      )}

      {assetWarn && (
        <div className="arpg-banner arpg-banner-warn arpg-hud-interactive">
          <AlertTriangle size={14} />
          {assetWarn}
        </div>
      )}

      {!ready && !error && (
        <div
          className="arpg-panel arpg-hud-interactive"
          style={{
            position: "absolute",
            top: "50%",
            left: "50%",
            transform: "translate(-50%,-50%)",
            padding: "14px 20px",
            display: "flex",
            alignItems: "center",
            gap: 10,
          }}
        >
          <Loader2 size={18} className="arpg-spin" color="#f97316" />
          <span>Loading character…</span>
        </div>
      )}

      {error && (
        <div
          className="arpg-panel arpg-panel-accent arpg-hud-interactive"
          style={{
            position: "absolute",
            top: "50%",
            left: "50%",
            transform: "translate(-50%,-50%)",
            padding: "14px 20px",
            maxWidth: 480,
            color: "var(--hud-danger)",
            display: "flex",
            gap: 10,
          }}
        >
          <AlertTriangle size={18} />
          {error}
        </div>
      )}

      {/* Range HUD */}
      {ready && ui.showRangeHud && (
        <div className="arpg-range-strip">
          <div className={`arpg-panel arpg-hud-interactive ${isTimed && rangeStats.running ? "arpg-panel-accent" : ""}`}>
            <div className="arpg-stat-row">
              <Target size={16} color="#f97316" />
              <div className="arpg-stat">
                <span className="arpg-stat-label">Score</span>
                <span className="arpg-stat-value arpg-stat-value-lg" style={{ color: "var(--hud-gold)" }}>
                  {rangeStats.score}
                </span>
              </div>
              <div className="arpg-stat">
                <span className="arpg-stat-label">Streak</span>
                <span className="arpg-stat-value" style={{ color: rangeStats.streak > 0 ? "#ff9a6a" : "var(--hud-dim)" }}>
                  {rangeStats.streak}
                </span>
              </div>
              {rangeStats.multiplier > 1 && (
                <span className="arpg-mult-badge">
                  <Zap size={10} strokeWidth={3} />
                  {rangeStats.multiplier}×
                </span>
              )}
              <span className="arpg-stat-divider" />
              <div className="arpg-stat">
                <span className="arpg-stat-label">Shots</span>
                <span className="arpg-stat-value">{rangeStats.shots}</span>
              </div>
              <div className="arpg-stat">
                <span className="arpg-stat-label">Hits</span>
                <span className="arpg-stat-value" style={{ color: "var(--hud-success)" }}>
                  {rangeStats.hits}
                </span>
              </div>
              <div className="arpg-stat">
                <span className="arpg-stat-label">Acc</span>
                <span className="arpg-stat-value">{accuracy}%</span>
              </div>
              <button type="button" className="arpg-btn arpg-btn-sm" onClick={resetRange}>
                <RotateCcw size={11} /> Reset
              </button>
            </div>
          </div>

          <div className="arpg-panel arpg-hud-interactive">
            <div className="arpg-stat-row" style={{ gap: 10, padding: "6px 14px" }}>
              {isTimed && rangeStats.running ? (
                <>
                  <Timer size={14} color="#f97316" />
                  <span className="arpg-stat-value" style={{ color: rangeStats.timeLeft <= 5 ? "var(--hud-danger)" : "var(--hud-gold)" }}>
                    {Math.ceil(rangeStats.timeLeft)}s
                  </span>
                  <span style={{ fontSize: 11, color: "var(--hud-dim)" }}>
                    {rangeStats.duration}s · best {bestForDuration}
                  </span>
                </>
              ) : (
                <>
                  <Timer size={13} color="var(--hud-muted)" />
                  <span style={{ fontSize: 10, color: "var(--hud-muted)", letterSpacing: "0.06em" }}>CHALLENGE</span>
                  {TIMED_DURATIONS.map((d) => (
                    <button key={d} type="button" className="arpg-btn arpg-btn-sm arpg-btn-accent" onClick={() => startTimedChallenge(d)}>
                      {d}s
                    </button>
                  ))}
                  <Trophy size={12} color="var(--hud-gold)" />
                  <span style={{ fontSize: 11, color: "var(--hud-dim)" }}>best {bestForDuration}</span>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {ready && isTimed && rangeStats.finished && (
        <div
          className="arpg-panel arpg-panel-accent arpg-hud-interactive"
          style={{
            position: "absolute",
            top: "34%",
            left: "50%",
            transform: "translateX(-50%)",
            textAlign: "center",
            padding: "22px 30px",
            zIndex: 50,
          }}
        >
          <div style={{ fontSize: 10, letterSpacing: "0.14em", color: "var(--hud-muted)" }}>
            {rangeStats.duration}S CHALLENGE COMPLETE
          </div>
          <div style={{ fontSize: 48, fontWeight: 800, color: "var(--hud-gold)", fontFamily: "var(--hud-font-mono)" }}>
            {rangeStats.finalScore}
          </div>
          {rangeStats.newBest ? (
            <div className="arpg-mult-badge" style={{ margin: "8px auto" }}>
              <Trophy size={12} /> NEW BEST
            </div>
          ) : (
            <div style={{ fontSize: 12, color: "var(--hud-dim)" }}>best {bestForDuration}</div>
          )}
          <div style={{ display: "flex", gap: 8, justifyContent: "center", marginTop: 12 }}>
            {TIMED_DURATIONS.map((d) => (
              <button key={d} type="button" className="arpg-btn arpg-btn-sm arpg-btn-accent" onClick={() => startTimedChallenge(d)}>
                {d}s again
              </button>
            ))}
            <button type="button" className="arpg-btn arpg-btn-sm" onClick={resetRange}>
              Free practice
            </button>
          </div>
        </div>
      )}

      {/* Combat overlay */}
      {ready && ui.showCombatHud && (
        <>
          {combatCam.scoped && (
            <div
              className="arpg-scope-overlay"
              style={{ opacity: Math.min(1, combatCam.scopeBlend * 1.4) }}
            >
              <div className="arpg-scope-ring" />
              <div className="arpg-scope-vignette" />
            </div>
          )}
          {combatCam.aiming && (
            <div
              className={`arpg-reticle-wrap${combatCam.scoped ? " arpg-reticle-scope" : ""}`}
              style={{ opacity: 0.35 + combatCam.adsBlend * 0.65 }}
            >
              <Crosshair
                size={combatCam.scoped ? 18 : 26}
                color={reloading ? "var(--hud-danger)" : combatCam.scoped ? "#e8f4ff" : "var(--hud-gold)"}
                strokeWidth={combatCam.scoped ? 1.25 : 2}
                style={{ filter: "drop-shadow(0 0 3px rgba(0,0,0,0.95))" }}
              />
              {hitMarker > 0 && (
                <div key={hitMarker} className="arpg-hit-marker">
                  <X size={combatCam.scoped ? 28 : 34} color="#ff5a4d" strokeWidth={3} />
                </div>
              )}
              {gainPop > 0 && rangeStats.lastGain > 0 && (
                <div
                  key={`gain-${gainPop}`}
                  className="arpg-gain-pop"
                  style={{
                    color:
                      rangeStats.lastZone === "head" || rangeStats.lastZone === "bull"
                        ? "var(--hud-gold)"
                        : "var(--hud-success)",
                  }}
                >
                  +{rangeStats.lastGain}
                </div>
              )}
            </div>
          )}
          <CrosshairOverlay active={crosshairActive} reloading={reloading} />
          <div className="arpg-reticle-wrap">
            {hitMarker > 0 && (
              <div key={hitMarker} style={{ position: "absolute", top: "50%", left: "50%", animation: "arpgHitMark 0.4s ease-out forwards" }}>
                <X size={32} color="#ff5a4d" strokeWidth={3} />
              </div>
            )}
            {gainPop > 0 && rangeStats.lastGain > 0 && (
              <div
                key={`gain-${gainPop}`}
                style={{
                  position: "absolute",
                  top: -8,
                  left: "50%",
                  whiteSpace: "nowrap",
                  fontWeight: 800,
                  color: rangeStats.lastZone === "head" || rangeStats.lastZone === "bull" ? "var(--hud-gold)" : "var(--hud-success)",
                  animation: "arpgGain 0.7s ease-out forwards",
                }}
              >
                +{rangeStats.lastGain}
              </div>
            )}
          </div>
          <div className={`arpg-panel arpg-ammo-block ${ui.showWeaponBar ? "" : ""}`}>
            {equipped && (
              <img
                className="arpg-ammo-icon"
                src={weaponIconUrl(equipped.id)}
                alt=""
                draggable={false}
              />
            )}
            <span className="arpg-ammo-name">{equipped?.label}</span>
            {reloading ? (
              <span className="arpg-ammo-count-reload">RELOADING</span>
            ) : (
              <>
                <span className="arpg-ammo-count" style={{ color: mag === 0 ? "var(--hud-danger)" : undefined }}>
                  {mag}
                </span>
                <span className="arpg-ammo-mag">/ {magSize}</span>
              </>
            )}
          </div>
        </>
      )}

      {/* Quick weapon bar + ability bar (1–5) */}
      {/* HYDRA: player/target frames, orbs, combat log */}
      {ready && ui.showCombatHud && <HydraCombatChrome ready={ready} />}

      {/* Mode-gated bars: combat = weapons/abilities; harvest/build = tools rail */}
      {ready && ui.showCombatHud && gameplayMode === "combat" && <WeaponBar ready={ready} />}
      {ready && ui.showWeaponBar && gameplayMode === "combat" && <AbilityBar ready={ready} />}
      {ready && gameplayMode === "harvest" && (
        <div className="arpg-action-rail arpg-hud-interactive">
          <button type="button" className="arpg-action-rail-btn on" title="Use tool (LMB)">
            <Axe size={16} />
            Harvest
          </button>
          <button type="button" className="arpg-action-rail-btn" title="Cycle tool (T)">
            <TreePine size={16} />
            Cycle
          </button>
          <button
            type="button"
            className="arpg-action-rail-btn"
            onClick={() => setGameplayMode("combat")}
          >
            <Swords size={16} />
            Combat
          </button>
        </div>
      )}
      {ready && gameplayMode === "build" && (
        <div className="arpg-action-rail arpg-hud-interactive">
          <button type="button" className="arpg-action-rail-btn on" title="Place (LMB)">
            <Hammer size={16} />
            Place
          </button>
          <button type="button" className="arpg-action-rail-btn" title="Rotate">
            <RotateCcw size={16} />
            Rotate
          </button>
          <button
            type="button"
            className="arpg-action-rail-btn"
            onClick={() => setGameplayMode("combat")}
          >
            <Swords size={16} />
            Combat
          </button>
        </div>
      )}

      <RadialMenu />

      {/* Status strip */}
      {ready && ui.showStatusStrip && !dockOpen && (
        <div className="arpg-panel arpg-status-strip arpg-hud-interactive">
          <div className="arpg-status-line">
            <LayoutGrid size={12} />
            {equipped && (
              <img
                className="arpg-status-weapon-icon"
                src={weaponIconUrl(equipped.id)}
                alt=""
                draggable={false}
              />
            )}
            <span>
              <strong style={{ color: "var(--hud-text)" }}>{charLabel}</strong>
              {equipped ? ` · ${equipped.label}` : " · unarmed"}
            </span>
          </div>
          <div className="arpg-status-line">
            <Keyboard size={12} />
            <span>
              <span className="arpg-control-kbd">V</span> danger room · <span className="arpg-control-kbd">1–5</span> skills · hold <span className="arpg-control-kbd">F</span> weapon radial · <span className="arpg-control-kbd">M</span> menu
            </span>
          </div>
        </div>
      )}

      {/* Side dock */}
      {dockOpen && (
        <aside className="arpg-dock arpg-hud-interactive">
          <div className="arpg-dock-tabs">
            {DOCK_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`arpg-btn arpg-btn-sm ${panel === t.id ? "arpg-btn-active" : ""}`}
                onClick={() => setActivePanel(t.id)}
              >
                {t.icon} {t.label}
              </button>
            ))}
            <button type="button" className="arpg-btn arpg-btn-icon" onClick={() => setDockOpen(false)} title="Close">
              <X size={14} />
            </button>
          </div>

          <div className="arpg-panel arpg-dock-content">
            <div className="arpg-panel-header">
              <strong>{DOCK_TABS.find((t) => t.id === panel)?.label}</strong>
              <span style={{ marginLeft: "auto", fontSize: 9, color: "var(--hud-dim)" }}>ESC close</span>
            </div>
            <div className="arpg-panel-body arpg-dock-scroll">
              {panel === "loadout" && (
                <LoadoutPanel
                  characterId={characterId}
                  presetId={presetId}
                  weaponState={weaponState}
                />
              )}
              {panel === "danger" && <DangerRoomPanel />}
              {panel === "range" && <RangePanel />}
              {panel === "anim" && (
                <AnimPanel
                  activePack={activePack}
                  onPack={setActivePack}
                  activeRacPack={activeRacPack}
                  onRacPack={setActiveRacPack}
                  isRacalvin={isRacalvinChar}
                  previewKey={previewKey}
                  onPreview={onPreviewKey}
                  clips={clipsForPack}
                />
              )}
              {panel === "tune" && ready && (
                <div className="arpg-embedded-tuner">
                  <WeaponTuner />
                  <div style={{ height: 16 }} />
                  <CourseTuner />
                </div>
              )}
              {panel === "settings" && <SettingsPanel ui={ui} />}
            </div>
          </div>
        </aside>
      )}

      {overlay === "inventory" && <InventoryWindow />}
      {overlay === "shop" && <ShopWindow />}
    </div>
  );
}

function LoadoutPanel({
  characterId,
  presetId,
  weaponState,
}: {
  characterId: string;
  presetId: import("@workspace/character-kit").PresetId;
  weaponState: ReturnType<typeof getWeaponState>;
}) {
  return (
    <>
      <p style={{ margin: "0 0 10px", fontSize: 11, color: "var(--hud-dim)", lineHeight: 1.5 }}>
        Pick a body model and primary weapon. Open <span className="arpg-control-kbd">I</span> inventory or{" "}
        <span className="arpg-control-kbd">B</span> shop for Kasaya-framed loadout.
      </p>
      <div style={{ display: "flex", gap: 6, marginBottom: 12 }}>
        <button type="button" className="arpg-btn arpg-btn-sm arpg-btn-accent" onClick={() => openOverlay("inventory")}>
          <Package size={12} /> Inventory
        </button>
        <button type="button" className="arpg-btn arpg-btn-sm" onClick={() => openOverlay("shop")}>
          <ShoppingBag size={12} /> Shop
        </button>
      </div>
      {CHARACTER_GROUPS.map((group) => {
        const chars = GAME_CHARACTERS.filter((c) => c.kind === group.kind);
        if (chars.length === 0) return null;
        return (
          <div key={group.kind}>
            <div className="arpg-char-group-title">{group.title}</div>
            {chars.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`arpg-char-btn arpg-hud-interactive ${c.id === characterId ? "arpg-char-btn-active" : ""}`}
                onClick={() => setCharacterId(c.id)}
              >
                {c.color && <span className="arpg-char-dot" style={{ background: c.color }} />}
                {c.label}
              </button>
            ))}
          </div>
        );
      })}
      {isRaceCharacterId(characterId) && (
        <>
          <div className="arpg-char-group-title" style={{ marginTop: 16 }}>
            Class (kit weapons)
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, marginBottom: 12 }}>
            {(["mage", "warrior", "ranger", "worge", "unarmed"] as const).map((id) => (
              <button
                key={id}
                type="button"
                className={`arpg-btn arpg-btn-sm ${presetId === id ? "arpg-btn-active" : ""}`}
                onClick={() => setPresetId(id)}
              >
                {id}
              </button>
            ))}
          </div>
        </>
      )}
      <div className="arpg-char-group-title" style={{ marginTop: 16 }}>
        Primary weapon
      </div>
      <label className="arpg-setting-row arpg-hud-interactive" style={{ cursor: "pointer" }}>
        <span>Attach weapon to hand</span>
        <input
          type="checkbox"
          checked={weaponState.enabled}
          onChange={(e) => setEnabled(e.target.checked)}
        />
      </label>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, marginTop: 8 }}>
        {WEAPONS.map((w) => (
          <button
            key={w.id}
            type="button"
            className={`arpg-btn arpg-btn-sm arpg-loadout-weapon-btn ${weaponState.weaponId === w.id && weaponState.enabled ? "arpg-btn-active" : ""}`}
            disabled={!weaponState.enabled}
            onClick={() => equipWeapon(w.id)}
          >
            <img className="arpg-loadout-weapon-icon" src={weaponIconUrl(w.id)} alt="" draggable={false} />
            {w.label}
          </button>
        ))}
      </div>
      <button type="button" className="arpg-btn" style={{ width: "100%", marginTop: 12 }} onClick={toggleEditMode}>
        <Pause size={12} /> Pause &amp; edit pose (Shift+Tab)
      </button>
    </>
  );
}

function RangePanel() {
  const rangeStats = useSyncExternalStore(subscribeRangeStats, getRangeStats, getRangeStats);
  const accuracy =
    rangeStats.shots > 0 ? Math.round((rangeStats.hits / rangeStats.shots) * 100) : 0;

  return (
    <>
      <p style={{ margin: "0 0 12px", fontSize: 11, color: "var(--hud-dim)", lineHeight: 1.5 }}>
        Twelve targets down-range: static plates, pop-ups, and movers. Score zones on head and bull.
      </p>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        {[
          ["Score", rangeStats.score],
          ["Best streak", rangeStats.bestStreak],
          ["Shots", rangeStats.shots],
          ["Hits", rangeStats.hits],
          ["Accuracy", `${accuracy}%`],
          ["Multiplier", `${rangeStats.multiplier}×`],
        ].map(([label, val]) => (
          <div key={String(label)} className="arpg-control-card">
            <div className="arpg-control-card-title">{label}</div>
            <div style={{ fontFamily: "var(--hud-font-mono)", fontSize: 20, fontWeight: 700, color: "var(--hud-gold)" }}>
              {val}
            </div>
          </div>
        ))}
      </div>
      <div style={{ display: "flex", gap: 8, marginTop: 14, flexWrap: "wrap" }}>
        {TIMED_DURATIONS.map((d) => (
          <button key={d} type="button" className="arpg-btn arpg-btn-accent" onClick={() => startTimedChallenge(d)}>
            <Timer size={12} /> {d}s challenge
          </button>
        ))}
        <button type="button" className="arpg-btn" onClick={resetRange}>
          <RotateCcw size={12} /> Reset range
        </button>
      </div>
    </>
  );
}

const RACALVIN_PACK_ORDER: RacalvinPack[] = ["loco", "shooter", "pistol", "special"];
const RACALVIN_PACK_LABELS: Record<RacalvinPack, string> = {
  loco: "Loco",
  shooter: "Shooter",
  pistol: "Pistol",
  special: "Special",
};

function AnimPanel({
  activePack,
  onPack,
  activeRacPack,
  onRacPack,
  isRacalvin,
  previewKey,
  onPreview,
  clips,
}: {
  activePack: HeavyPack;
  onPack: (p: HeavyPack) => void;
  activeRacPack: RacalvinPack;
  onRacPack: (p: RacalvinPack) => void;
  isRacalvin: boolean;
  previewKey: string | null;
  onPreview: (key: string | null) => void;
  clips: typeof HEAVY_CLIPS | typeof RACALVIN_CLIPS;
}) {
  const [query, setQuery] = useState("");
  const filtered = clips.filter((c) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      c.label.toLowerCase().includes(q) ||
      c.key.toLowerCase().includes(q) ||
      c.file.toLowerCase().includes(q)
    );
  });

  return (
    <>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginBottom: 10 }}>
        {isRacalvin
          ? RACALVIN_PACK_ORDER.map((p) => (
              <button
                key={p}
                type="button"
                className={`arpg-btn arpg-btn-sm ${activeRacPack === p ? "arpg-btn-active" : ""}`}
                onClick={() => onRacPack(p)}
              >
                {RACALVIN_PACK_LABELS[p]}
              </button>
            ))
          : PACK_ORDER.map((p) => (
              <button
                key={p}
                type="button"
                className={`arpg-btn arpg-btn-sm ${activePack === p ? "arpg-btn-active" : ""}`}
                onClick={() => onPack(p)}
              >
                {HEAVY_PACK_LABELS[p]}
              </button>
            ))}
      </div>
      <input
        type="search"
        className="arpg-input"
        placeholder="Search clips…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        style={{ width: "100%", marginBottom: 8, fontSize: 11 }}
      />
      {filtered.map((c) => {
        const isDeath = c.file.startsWith("death") || c.pack === "knockout";
        const active = previewKey === c.key;
        return (
          <button
            key={c.key}
            type="button"
            className={`arpg-char-btn ${active ? "arpg-char-btn-active" : ""}`}
            onClick={() => onPreview(active ? null : c.key)}
          >
            {isDeath ? <Skull size={13} color="#fca5a5" /> : <Play size={13} />}
            <span style={{ flex: 1 }}>{c.label}</span>
            {"format" in c && c.format === "json" && (
              <span style={{ fontSize: 9, color: "var(--hud-gold)" }}>JSON</span>
            )}
            {!c.loop && <span style={{ fontSize: 9, color: "var(--hud-dim)" }}>1×</span>}
          </button>
        );
      })}
      <p style={{ marginTop: 10, fontSize: 10, color: "var(--hud-dim)" }}>
        {filtered.length}/{clips.length} in pack · {isRacalvin ? RACALVIN_CLIPS.length : HEAVY_CLIPS.length} total · click again to stop · locomotion pauses during preview
      </p>
    </>
  );
}

function SettingsPanel({ ui }: { ui: ReturnType<typeof getUiSettings> }) {
  return (
    <>
      <div className="arpg-char-group-title">HUD display</div>
      {(
        [
          ["showViewportFrame", "Viewport frame"],
          ["showRangeHud", "Range scoreboard"],
          ["showCombatHud", "Reticle & ammo"],
          ["showWeaponBar", "Ability bar (1–5)"],
          ["showStatusStrip", "Status strip"],
        ] as const
      ).map(([key, label]) => (
        <label key={key} className="arpg-setting-row arpg-hud-interactive" style={{ cursor: "pointer" }}>
          <span>{label}</span>
          <input
            type="checkbox"
            checked={ui[key]}
            onChange={(e) => patchUiSettings({ [key]: e.target.checked })}
          />
        </label>
      ))}

      <div className="arpg-char-group-title" style={{ marginTop: 16 }}>
        Controls reference
      </div>
      <div className="arpg-controls-grid">
        <div className="arpg-control-card">
          <div className="arpg-control-card-title">
            <Keyboard size={11} /> Movement
          </div>
          <p>
            <span className="arpg-control-kbd">W/S</span> forward/back · <span className="arpg-control-kbd">Q/E</span> strafe ·{" "}
            <span className="arpg-control-kbd">Shift</span> sprint · <span className="arpg-control-kbd">C</span> crouch ·{" "}
            <span className="arpg-control-kbd">Space</span> jump
          </p>
        </div>
        <div className="arpg-control-card">
          <div className="arpg-control-card-title">
            <Target size={11} /> Aim &amp; look
          </div>
          <p>
            Hold <span className="arpg-control-kbd">RMB</span> over-shoulder aim · release snap to third person · wheel zoom · scoped sniper tightens on hold
            <span className="arpg-control-kbd">Tab</span> target · <span className="arpg-control-kbd">RMB</span> ADS · <span className="arpg-control-kbd">Esc</span> clear · click game to aim · wheel zoom
          </p>
        </div>
        <div className="arpg-control-card">
          <div className="arpg-control-card-title">
            <Swords size={11} /> Combat
          </div>
          <p>
            <span className="arpg-control-kbd">LMB</span> fire · <span className="arpg-control-kbd">R</span> reload ·{" "}
            <span className="arpg-control-kbd">`</span> mouse / crosshair · hold <span className="arpg-control-kbd">F</span> weapons ·{" "}
            double-tap <span className="arpg-control-kbd">Q/E</span> dodge
          </p>
        </div>
        <div className="arpg-control-card">
          <div className="arpg-control-card-title">
            <Gamepad2 size={11} /> Gamepad
          </div>
          <p>Sticks move/look · A jump · LT aim · RT fire · X reload</p>
        </div>
        <div className="arpg-control-card">
          <div className="arpg-control-card-title">
            <SlidersHorizontal size={11} /> UI &amp; tune
          </div>
          <p>
            <span className="arpg-control-kbd">I</span> inventory · <span className="arpg-control-kbd">B</span> shop ·{" "}
            <span className="arpg-control-kbd">M</span> menu · hold <span className="arpg-control-kbd">F</span> weapons ·{" "}
            <span className="arpg-control-kbd">Tab</span> pause &amp; edit
          </p>
        </div>
      </div>
    </>
  );
}