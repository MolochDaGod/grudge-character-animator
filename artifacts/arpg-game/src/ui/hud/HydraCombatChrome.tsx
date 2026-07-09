/**
 * HYDRA Studio layout port — player frame, target frame, combat log, resource orbs.
 * Fantasy gold chrome (Untitled Layout 4). Vitals from live ammo/range stats.
 */
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { User, Skull } from "lucide-react";
import {
  getCharacterState,
  subscribeCharacterState,
} from "../../scene/characterState";
import {
  GAME_CHARACTERS,
  WEAPONS_BY_ID,
  isFirearmKind,
} from "@workspace/character-kit";
import {
  ammoFor,
  getRangeStats,
  isReloading,
  magSizeFor,
  subscribeRangeStats,
} from "../../scene/shooting";
import {
  getWeaponState,
  subscribeWeaponState,
} from "../../scene/weaponState";

const LOG_MAX = 14;

export type CombatLogLine = {
  id: number;
  kind: "dmg" | "heal" | "sys" | "hit";
  text: string;
};

let logSeq = 0;
let logVersion = 0;
const logLines: CombatLogLine[] = [];
const logListeners = new Set<() => void>();

export function pushCombatLog(kind: CombatLogLine["kind"], text: string): void {
  logLines.push({ id: ++logSeq, kind, text });
  while (logLines.length > LOG_MAX) logLines.shift();
  logVersion++;
  for (const l of logListeners) l();
}

function subscribeLog(fn: () => void): () => void {
  logListeners.add(fn);
  return () => logListeners.delete(fn);
}

function getLogVersion(): number {
  return logVersion;
}

function ResourceOrb({
  pct,
  color,
  label,
  value,
}: {
  pct: number;
  color: string;
  label: string;
  value?: string;
}) {
  const r = 34;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, pct));
  const dash = (clamped / 100) * c;
  return (
    <div className="hydra-orb" title={label}>
      <svg viewBox="0 0 80 80" width="100%" height="100%" aria-hidden>
        <circle cx="40" cy="40" r={r} fill="rgba(0,0,0,.55)" stroke={`${color}44`} strokeWidth="2" />
        <circle
          cx="40"
          cy="40"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="3"
          strokeDasharray={`${dash} 999`}
          strokeLinecap="round"
          transform="rotate(-90 40 40)"
        />
      </svg>
      <div className="hydra-orb-val" style={{ color }}>
        {value ?? `${Math.round(clamped)}%`}
      </div>
      <div className="hydra-orb-lbl">{label}</div>
    </div>
  );
}

export function HydraCombatChrome({ ready }: { ready: boolean }) {
  const { characterId } = useSyncExternalStore(
    subscribeCharacterState,
    getCharacterState,
    getCharacterState,
  );
  const rangeStats = useSyncExternalStore(
    subscribeRangeStats,
    getRangeStats,
    getRangeStats,
  );
  const weaponState = useSyncExternalStore(
    subscribeWeaponState,
    getWeaponState,
    getWeaponState,
  );
  const logVer = useSyncExternalStore(subscribeLog, getLogVersion, getLogVersion);
  void logVer;
  const log = logLines;

  const char = GAME_CHARACTERS.find((c) => c.id === characterId);
  const charLabel = char?.label ?? "Operative";
  const equipped =
    weaponState.enabled && weaponState.weaponId
      ? WEAPONS_BY_ID[weaponState.weaponId]
      : undefined;
  const isFirearm = !!equipped && isFirearmKind(equipped.kind);
  const mag = isFirearm && equipped ? ammoFor(equipped.id) : 0;
  const magSize = isFirearm && equipped ? magSizeFor(equipped.id) : 0;
  const reloading = isReloading();

  // Live vitals (range lab): magazine = stamina/mag orb; streak = AP; target from hits
  const magPct =
    isFirearm && magSize > 0 ? Math.round((mag / magSize) * 100) : reloading ? 15 : 100;
  const streakPct = Math.min(100, rangeStats.streak * 12 + (rangeStats.multiplier - 1) * 20);
  const targetHp = Math.max(0, 100 - rangeStats.hits * 5);

  const accuracy =
    rangeStats.shots > 0
      ? Math.round((rangeStats.hits / rangeStats.shots) * 100)
      : 100;

  const lastHit = useRef(0);
  useEffect(() => {
    if (rangeStats.hitTick !== lastHit.current) {
      lastHit.current = rangeStats.hitTick;
      const zone = rangeStats.lastZone ?? "body";
      const pts = rangeStats.lastGain > 0 ? ` +${rangeStats.lastGain}` : "";
      pushCombatLog("hit", `Hit ${zone}${pts}`);
    }
  }, [rangeStats.hitTick, rangeStats.lastZone, rangeStats.lastGain]);

  const [seeded, setSeeded] = useState(false);
  useEffect(() => {
    if (ready && !seeded) {
      pushCombatLog("sys", "Range hot — weapons free");
      setSeeded(true);
    }
  }, [ready, seeded]);

  if (!ready) return null;

  return (
    <>
      <div className="hydra-player-frame arpg-hud-interactive">
        <div className="hydra-face">
          <User size={18} />
        </div>
        <div className="hydra-info">
          <div className="hydra-name">
            {charLabel}
            {equipped ? (
              <span className="hydra-lvl"> · {equipped.label}</span>
            ) : (
              <span className="hydra-lvl"> · unarmed</span>
            )}
          </div>
          <div className="hydra-bar">
            <div
              className="hydra-bar-hp"
              style={{
                width: `${magPct}%`,
                background: reloading
                  ? "linear-gradient(90deg,#b45309,#f59e0b)"
                  : magPct < 25
                    ? "linear-gradient(90deg,#be123c,#f87171)"
                    : undefined,
              }}
            />
          </div>
          <div className="hydra-bar-lbl">
            {isFirearm
              ? reloading
                ? "RELOADING…"
                : `MAG ${mag}/${magSize} · ACC ${accuracy}%`
              : `ACC ${accuracy}% · ${rangeStats.score} pts`}
          </div>
          <div className="hydra-bar hydra-bar-mp">
            <div
              className="hydra-bar-mp-fill"
              style={{ width: `${Math.min(100, rangeStats.multiplier * 25)}%` }}
            />
          </div>
        </div>
      </div>

      <div className="hydra-target-frame arpg-hud-interactive">
        <div className="hydra-info hydra-info-target">
          <div className="hydra-bar">
            <div
              className="hydra-bar-hp hydra-bar-hostile"
              style={{ width: `${Math.max(4, targetHp)}%` }}
            />
          </div>
          <div className="hydra-bar-lbl">
            {targetHp}% · {rangeStats.hits} hits · streak {rangeStats.streak}
          </div>
          <div className="hydra-name hydra-name-hostile">
            Range Dummy <span className="hydra-lvl-hostile">HOSTILE</span>
          </div>
        </div>
        <div className="hydra-face hydra-face-hostile">
          <Skull size={18} />
        </div>
      </div>

      <div className="hydra-orbs-left arpg-hud-interactive">
        <ResourceOrb
          pct={magPct}
          color={reloading ? "#f59e0b" : "#e11d48"}
          label={isFirearm ? "MAG" : "RDY"}
          value={isFirearm ? `${mag}` : "—"}
        />
      </div>
      <div className="hydra-orbs-right arpg-hud-interactive">
        <ResourceOrb
          pct={streakPct}
          color="#f59e0b"
          label="STRK"
          value={`${rangeStats.streak}`}
        />
        <ResourceOrb
          pct={Math.min(100, rangeStats.multiplier * 25)}
          color="#3b82f6"
          label="MULT"
          value={`${rangeStats.multiplier}×`}
        />
      </div>

      <div className="hydra-combat-log arpg-hud-interactive">
        <div className="hydra-cl-title">Combat Log</div>
        <div className="hydra-cl-msgs">
          {log.length === 0 && (
            <div className="hydra-clm sys">Awaiting engagement…</div>
          )}
          {log.map((line) => (
            <div key={line.id} className={`hydra-clm ${line.kind}`}>
              {line.text}
            </div>
          ))}
        </div>
        <div className="hydra-cl-foot">
          {rangeStats.score} pts · {rangeStats.shots} shots · best streak {rangeStats.bestStreak}
        </div>
      </div>
    </>
  );
}
