import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  Activity,
  AlertTriangle,
  Crosshair,
  Gamepad2,
  Keyboard,
  Loader2,
  Play,
  RotateCcw,
  Skull,
  Swords,
  Target,
  User,
  X,
} from "lucide-react";
import { LabScene } from "../scene/LabScene";
import { WeaponTuner } from "./WeaponTuner";
import { CourseTuner } from "./CourseTuner";
import {
  getCharacterState,
  setCharacterId,
  subscribeCharacterState,
} from "../scene/characterState";
import {
  GAME_CHARACTERS,
  HEAVY_CLIPS,
  HEAVY_PACK_LABELS,
  WEAPONS_BY_ID,
  type HeavyPack,
} from "@workspace/character-kit";
import {
  getWeaponState,
  subscribeWeaponState,
} from "../scene/weaponState";
import {
  ammoFor,
  getAmmoState,
  getRangeStats,
  isReloading,
  magSizeFor,
  resetRange,
  subscribeAmmo,
  subscribeRangeStats,
} from "../scene/shooting";

const PACK_ORDER: HeavyPack[] = [
  "rifle",
  "shooter",
  "pistol",
  "action",
  "extra",
  "parkour",
];

export function LabPage() {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewKey, setPreviewKey] = useState<string | null>(null);
  const [activePack, setActivePack] = useState<HeavyPack>("shooter");
  const { characterId } = useSyncExternalStore(
    subscribeCharacterState,
    getCharacterState,
    getCharacterState,
  );

  // Equipped weapon + live ammo, for the reticle + ammo readout.
  const weaponState = useSyncExternalStore(
    subscribeWeaponState,
    getWeaponState,
    getWeaponState,
  );
  useSyncExternalStore(subscribeAmmo, getAmmoState, getAmmoState);

  // Range scoreboard (shots / hits) + a reticle hit marker that replays each
  // time a target is struck (driven by the monotonic hitTick).
  const rangeStats = useSyncExternalStore(
    subscribeRangeStats,
    getRangeStats,
    getRangeStats,
  );
  const accuracy =
    rangeStats.shots > 0
      ? Math.round((rangeStats.hits / rangeStats.shots) * 100)
      : 0;
  const [hitMarker, setHitMarker] = useState(0);
  const lastTick = useRef(0);
  useEffect(() => {
    if (rangeStats.hitTick !== lastTick.current) {
      lastTick.current = rangeStats.hitTick;
      setHitMarker((n) => n + 1);
    }
  }, [rangeStats.hitTick]);

  const equipped =
    weaponState.enabled && weaponState.weaponId
      ? WEAPONS_BY_ID[weaponState.weaponId]
      : undefined;
  const isFirearm = equipped?.kind === "rifle" || equipped?.kind === "pistol";
  const reloading = isReloading();
  const mag = isFirearm && equipped ? ammoFor(equipped.id) : 0;
  const magSize = isFirearm && equipped ? magSizeFor(equipped.id) : 0;

  const clipsForPack = useMemo(
    () => HEAVY_CLIPS.filter((c) => c.pack === activePack),
    [activePack],
  );

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "#0c0f14",
        color: "#e6e9ef",
        fontFamily:
          "'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif",
        overflow: "hidden",
      }}
    >
      <LabScene
        previewKey={previewKey}
        onPreviewDone={() => setPreviewKey(null)}
        onReady={() => setReady(true)}
        onError={(m) => setError(m)}
      />

      {/* Title */}
      <div
        style={{
          position: "absolute",
          top: 16,
          left: 18,
          display: "flex",
          alignItems: "center",
          gap: 10,
          pointerEvents: "none",
        }}
      >
        <Swords size={22} color="#f97316" />
        <div>
          <div style={{ fontWeight: 700, letterSpacing: 1.5, fontSize: 16 }}>
            GRUDGE · ARPG
          </div>
          <div style={{ fontSize: 11, color: "#7d8694", letterSpacing: 0.5 }}>
            Heavy — third-person action lab
          </div>
        </div>
      </div>

      {/* Range scoreboard — top-center: shots / hits / accuracy + reset */}
      {ready && (
        <div
          style={{
            position: "absolute",
            top: 14,
            left: "50%",
            transform: "translateX(-50%)",
            display: "flex",
            alignItems: "center",
            gap: 14,
            background: "rgba(12,15,20,0.72)",
            padding: "8px 14px",
            borderRadius: 10,
            border: "1px solid #1e242c",
            backdropFilter: "blur(6px)",
          }}
        >
          <Target size={16} color="#f97316" />
          <Stat label="Shots" value={rangeStats.shots} color="#e6e9ef" />
          <Stat label="Hits" value={rangeStats.hits} color="#5ee08a" />
          <Stat label="Acc" value={`${accuracy}%`} color="#ffd066" />
          <button
            onClick={resetRange}
            title="Reset range"
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              background: "#1a2029",
              color: "#9aa4b2",
              border: "1px solid #2a313c",
              borderRadius: 8,
              padding: "5px 10px",
              fontSize: 11,
              cursor: "pointer",
              letterSpacing: 0.5,
            }}
          >
            <RotateCcw size={13} />
            Reset
          </button>
        </div>
      )}

      {/* Loading / error */}
      {!ready && !error && (
        <div style={overlayCenter}>
          <Loader2 size={18} className="spin" color="#f97316" />
          <span style={{ marginLeft: 8 }}>Loading Heavy…</span>
        </div>
      )}
      {error && (
        <div style={{ ...overlayCenter, color: "#fca5a5" }}>
          <AlertTriangle size={18} />
          <span style={{ marginLeft: 8, maxWidth: 460 }}>{error}</span>
        </div>
      )}

      {/* Center reticle — shown only with a firearm equipped */}
      {ready && isFirearm && (
        <div
          style={{
            position: "absolute",
            top: "50%",
            left: "50%",
            width: 22,
            height: 22,
            transform: "translate(-50%,-50%)",
            pointerEvents: "none",
          }}
        >
          <Crosshair
            size={22}
            color={reloading ? "#fca5a5" : "#ffd066"}
            strokeWidth={1.75}
            style={{ filter: "drop-shadow(0 0 2px rgba(0,0,0,0.8))" }}
          />
          {/* Hit marker: an X that pops + fades on each confirmed target hit. */}
          {hitMarker > 0 && (
            <div
              key={hitMarker}
              style={{
                position: "absolute",
                top: "50%",
                left: "50%",
                transform: "translate(-50%,-50%)",
                animation: "arpgHitMark 0.4s ease-out forwards",
              }}
            >
              <X
                size={30}
                color="#ff5a4d"
                strokeWidth={3}
                style={{ filter: "drop-shadow(0 0 3px rgba(0,0,0,0.9))" }}
              />
            </div>
          )}
        </div>
      )}

      {/* Ammo readout — bottom-center while a firearm is equipped */}
      {ready && isFirearm && equipped && (
        <div
          style={{
            position: "absolute",
            bottom: 22,
            left: "50%",
            transform: "translateX(-50%)",
            display: "flex",
            alignItems: "center",
            gap: 10,
            background: "rgba(12,15,20,0.72)",
            padding: "8px 16px",
            borderRadius: 10,
            border: "1px solid #1e242c",
            backdropFilter: "blur(6px)",
            pointerEvents: "none",
          }}
        >
          <span style={{ fontSize: 12, color: "#9aa4b2", letterSpacing: 0.5 }}>
            {equipped.label}
          </span>
          {reloading ? (
            <span style={{ fontSize: 16, fontWeight: 700, color: "#fca5a5", letterSpacing: 1 }}>
              RELOADING…
            </span>
          ) : (
            <span
              style={{
                fontSize: 18,
                fontWeight: 700,
                letterSpacing: 1,
                color: mag === 0 ? "#fca5a5" : "#ffd066",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {mag}
              <span style={{ fontSize: 12, color: "#5a6472" }}> / {magSize}</span>
            </span>
          )}
        </div>
      )}

      {/* Character picker — Heavy + WW2 soldier colour skins */}
      <div style={pickerBox}>
        <div style={pickerHeader}>
          <User size={13} color="#f97316" />
          <span>Model</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          {GAME_CHARACTERS.map((c) => (
            <button
              key={c.id}
              onClick={() => setCharacterId(c.id)}
              style={clipBtn(c.id === characterId)}
            >
              <span style={{ flex: 1, textAlign: "left" }}>{c.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Weapon attach + grip-IK tuner */}
      {ready && <WeaponTuner />}

      {/* Obstacle-course transform + volume placement + debug tuner */}
      {ready && <CourseTuner />}

      {/* Controls hint */}
      <div style={controlsBox}>
        <Row icon={<Keyboard size={14} />} label="WASD move · Shift sprint · C crouch · Space jump" />
        <Row icon={<Crosshair size={14} />} label="Hold RMB aim down sights (zoom + 8-dir strafe) · drag look · wheel zoom" />
        <Row icon={<Swords size={14} />} label="LMB fire gun (slash when unarmed) · R reload · G throw grenade · A/D aiming = roll" />
        <Row icon={<Gamepad2 size={14} />} label="Gamepad: sticks move/look · A jump · LT aim · RT fire · X reload" />
        <Row icon={<Activity size={14} />} label="Equip a rifle / pistol in the weapon tuner to shoot · P toggles pistol stance" />
      </div>

      {/* Clip browser */}
      <div style={browserBox}>
        <div style={{ display: "flex", gap: 6, marginBottom: 10 }}>
          {PACK_ORDER.map((p) => (
            <button
              key={p}
              onClick={() => setActivePack(p)}
              style={tabBtn(p === activePack)}
            >
              {HEAVY_PACK_LABELS[p]}
            </button>
          ))}
        </div>
        <div style={{ overflowY: "auto", flex: 1, paddingRight: 4 }}>
          {clipsForPack.map((c) => {
            const isDeath = c.file.startsWith("death");
            const active = previewKey === c.key;
            return (
              <button
                key={c.key}
                onClick={() => setPreviewKey(c.key)}
                style={clipBtn(active)}
              >
                {isDeath ? <Skull size={13} color="#fca5a5" /> : <Play size={13} color="#94a3b8" />}
                <span style={{ flex: 1, textAlign: "left" }}>{c.label}</span>
                {!c.loop && (
                  <span style={{ fontSize: 9, color: "#64748b", letterSpacing: 0.5 }}>1×</span>
                )}
              </button>
            );
          })}
        </div>
        <div style={{ fontSize: 10, color: "#5a6472", marginTop: 8 }}>
          {HEAVY_CLIPS.length} clips · click to preview over live locomotion
        </div>
      </div>

      <style>{`.spin{animation:spin 1s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}@keyframes arpgHitMark{0%{opacity:0;transform:translate(-50%,-50%) scale(1.8)}25%{opacity:1}100%{opacity:0;transform:translate(-50%,-50%) scale(0.9)}}`}</style>
    </div>
  );
}

function Row({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, color: "#9aa4b2", fontSize: 12 }}>
      <span style={{ color: "#f97316", display: "flex" }}>{icon}</span>
      {label}
    </div>
  );
}

function Stat({
  label,
  value,
  color,
}: {
  label: string;
  value: number | string;
  color: string;
}) {
  return (
    <div style={{ display: "flex", alignItems: "baseline", gap: 5 }}>
      <span style={{ fontSize: 10, color: "#7d8694", letterSpacing: 0.5, textTransform: "uppercase" }}>
        {label}
      </span>
      <span
        style={{
          fontSize: 16,
          fontWeight: 700,
          color,
          fontVariantNumeric: "tabular-nums",
        }}
      >
        {value}
      </span>
    </div>
  );
}

const overlayCenter: React.CSSProperties = {
  position: "absolute",
  top: "50%",
  left: "50%",
  transform: "translate(-50%,-50%)",
  display: "flex",
  alignItems: "center",
  background: "rgba(12,15,20,0.85)",
  padding: "12px 18px",
  borderRadius: 10,
  border: "1px solid #232a33",
  fontSize: 14,
};

const controlsBox: React.CSSProperties = {
  position: "absolute",
  bottom: 16,
  left: 18,
  display: "flex",
  flexDirection: "column",
  gap: 6,
  background: "rgba(12,15,20,0.7)",
  padding: "12px 14px",
  borderRadius: 10,
  border: "1px solid #1e242c",
  backdropFilter: "blur(6px)",
};

const pickerBox: React.CSSProperties = {
  position: "absolute",
  top: 84,
  left: 18,
  width: 168,
  display: "flex",
  flexDirection: "column",
  gap: 8,
  background: "rgba(12,15,20,0.8)",
  padding: 12,
  borderRadius: 12,
  border: "1px solid #1e242c",
  backdropFilter: "blur(8px)",
};

const pickerHeader: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 6,
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: 0.6,
  color: "#9aa4b2",
  textTransform: "uppercase",
};

const browserBox: React.CSSProperties = {
  position: "absolute",
  top: 16,
  right: 16,
  bottom: 16,
  width: 250,
  display: "flex",
  flexDirection: "column",
  background: "rgba(12,15,20,0.8)",
  padding: 12,
  borderRadius: 12,
  border: "1px solid #1e242c",
  backdropFilter: "blur(8px)",
};

function tabBtn(active: boolean): React.CSSProperties {
  return {
    flex: 1,
    padding: "6px 4px",
    fontSize: 11,
    fontWeight: 600,
    letterSpacing: 0.4,
    color: active ? "#0c0f14" : "#9aa4b2",
    background: active ? "#f97316" : "transparent",
    border: "1px solid " + (active ? "#f97316" : "#2a323c"),
    borderRadius: 6,
    cursor: "pointer",
  };
}

function clipBtn(active: boolean): React.CSSProperties {
  return {
    display: "flex",
    alignItems: "center",
    gap: 8,
    width: "100%",
    padding: "7px 9px",
    marginBottom: 4,
    fontSize: 12,
    color: active ? "#fff" : "#c2c9d4",
    background: active ? "rgba(249,115,22,0.18)" : "rgba(255,255,255,0.02)",
    border: "1px solid " + (active ? "#f97316" : "#1c222a"),
    borderRadius: 7,
    cursor: "pointer",
  };
}
