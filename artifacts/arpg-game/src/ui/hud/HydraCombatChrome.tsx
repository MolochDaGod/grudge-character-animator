/**
 * HYDRA Studio layout port — player frame, target frame, combat log, resource orbs.
 * Fantasy gold chrome matching Untitled Layout (4).html; data wired to live ARPG state.
 */
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { User, Skull } from "lucide-react";
import {
  getCharacterState,
  subscribeCharacterState,
} from "../../scene/characterState";
import { GAME_CHARACTERS } from "@workspace/character-kit";
import {
  getRangeStats,
  subscribeRangeStats,
} from "../../scene/shooting";
import {
  getWeaponState,
  subscribeWeaponState,
} from "../../scene/weaponState";
import { WEAPONS_BY_ID } from "@workspace/character-kit";

const LOG_MAX = 12;

export type CombatLogLine = {
  id: number;
  kind: "dmg" | "heal" | "sys" | "hit";
  text: string;
};

let logSeq = 0;
let logVersion = 0;
const logLines: CombatLogLine[] = [];
const logListeners = new Set<() => void>();

function pushLog(kind: CombatLogLine["kind"], text: string): void {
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

/** Orb SVG with percent fill (HYDRA-style). */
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
  const log = logVer >= 0 ? logLines : logLines;

  const char = GAME_CHARACTERS.find((c) => c.id === characterId);
  const charLabel = char?.label ?? "Operative";
  const equipped =
    weaponState.enabled && weaponState.weaponId
      ? WEAPONS_BY_ID[weaponState.weaponId]
      : undefined;

  // Synthetic vitals for range lab (no full RPG sheet yet)
  const hpPct = 100;
  const mpPct = Math.max(20, 100 - rangeStats.shots * 2);
  const apPct = Math.min(100, 40 + rangeStats.streak * 8);

  // Feed combat log from range hits
  const lastHit = useRef(0);
  const lastGain = useRef(0);
  useEffect(() => {
    if (rangeStats.hitTick !== lastHit.current) {
      lastHit.current = rangeStats.hitTick;
      const zone = rangeStats.lastZone ?? "body";
      pushLog("hit", `You hit target (${zone})`);
    }
  }, [rangeStats.hitTick, rangeStats.lastZone]);
  useEffect(() => {
    if (rangeStats.gainTick !== lastGain.current && rangeStats.lastGain > 0) {
      lastGain.current = rangeStats.gainTick;
      pushLog("dmg", `You scored +${rangeStats.lastGain}`);
    }
  }, [rangeStats.gainTick, rangeStats.lastGain]);

  // Seed sys line once
  const [seeded, setSeeded] = useState(false);
  useEffect(() => {
    if (ready && !seeded) {
      pushLog("sys", "Entered combat zone");
      setSeeded(true);
    }
  }, [ready, seeded]);

  if (!ready) return null;

  const accuracy =
    rangeStats.shots > 0
      ? Math.round((rangeStats.hits / rangeStats.shots) * 100)
      : 100;

  return (
    <>
      {/* Player frame — top-left (HYDRA player-frame) */}
      <div className="hydra-player-frame arpg-hud-interactive">
        <div className="hydra-face">
          <User size={18} />
        </div>
        <div className="hydra-info">
          <div className="hydra-name">
            {charLabel} <span className="hydra-lvl">Lv{Math.max(1, Math.floor(rangeStats.score / 50) || 1)}</span>
          </div>
          <div className="hydra-bar">
            <div className="hydra-bar-hp" style={{ width: `${hpPct}%` }} />
          </div>
          <div className="hydra-bar-lbl">
            HP {Math.round(hpPct)}% · ACC {accuracy}%
          </div>
          <div className="hydra-bar hydra-bar-mp">
            <div className="hydra-bar-mp-fill" style={{ width: `${mpPct}%` }} />
          </div>
        </div>
      </div>

      {/* Target frame — top-right hostile (HYDRA target-frame) */}
      <div className="hydra-target-frame arpg-hud-interactive">
        <div className="hydra-info hydra-info-target">
          <div className="hydra-bar">
            <div
              className="hydra-bar-hp hydra-bar-hostile"
              style={{
                width: `${Math.max(8, 100 - rangeStats.hits * 4)}%`,
              }}
            />
          </div>
          <div className="hydra-bar-lbl">
            {Math.max(0, 100 - rangeStats.hits * 4)}% · {rangeStats.hits} hits
          </div>
          <div className="hydra-name hydra-name-hostile">
            Practice Target <span className="hydra-lvl-hostile">HOSTILE</span>
          </div>
        </div>
        <div className="hydra-face hydra-face-hostile">
          <Skull size={18} />
        </div>
      </div>

      {/* Resource orbs — bottom left / right of hotbar (HYDRA orbs) */}
      <div className="hydra-orbs-left arpg-hud-interactive">
        <ResourceOrb pct={hpPct} color="#e11d48" label="HP" />
      </div>
      <div className="hydra-orbs-right arpg-hud-interactive">
        <ResourceOrb pct={apPct} color="#f59e0b" label="AP" value={`${rangeStats.streak}`} />
        <ResourceOrb pct={mpPct} color="#3b82f6" label="MP" />
      </div>

      {/* Combat log — bottom-right (HYDRA combat-log) */}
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
        {equipped && (
          <div className="hydra-cl-foot">
            {equipped.label} · {rangeStats.score} pts
          </div>
        )}
      </div>
    </>
  );
}
