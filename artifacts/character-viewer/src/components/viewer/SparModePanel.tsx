import {
  ERA_CHARACTER_ROSTER,
  SPAR_AI_PROFILES,
  type SharedGameEra,
  type SparAiProfileId,
} from "@workspace/game-content";
import { useMemo } from "react";
import { useCharacterStore } from "../../hooks/useCharacterStore";
import { ERA_META, GAME_ERAS, type GameEra } from "../../lib/gameEras";

const ERAS = GAME_ERAS as SharedGameEra[];

/**
 * Studio Spar mode — pick any-era opponent + AI profile. Drives SparOpponentRig
 * through the shared blend/state bank (no per-era AI forks).
 */
export function SparModePanel() {
  const spar = useCharacterStore((s) => s.spar);
  const setSpar = useCharacterStore((s) => s.setSpar);
  const setCombat = useCharacterStore((s) => s.setCombat);
  const resetSpar = useCharacterStore((s) => s.resetSpar);

  const opponent = useMemo(
    () => ERA_CHARACTER_ROSTER.find((e) => e.id === spar.opponentId),
    [spar.opponentId],
  );

  const eraOfOpponent = (opponent?.era ?? "nexus") as GameEra;
  const byEra = useMemo(() => {
    const map = new Map<SharedGameEra, typeof ERA_CHARACTER_ROSTER>();
    for (const era of ERAS) {
      map.set(
        era,
        ERA_CHARACTER_ROSTER.filter((e) => e.era === era),
      );
    }
    return map;
  }, []);

  return (
    <div className="flex flex-col gap-2">
      <p className="text-[10px] text-slate-500 leading-relaxed">
        Spar any Warlords / Nexus / Toon / Voxel / Armada character against your studio
        hero. AI profiles drive the shared blend graph — same bank for every era.
      </p>

      <label className="flex items-center gap-2 cursor-pointer">
        <input
          type="checkbox"
          checked={spar.enabled}
          onChange={(e) => {
            const on = e.target.checked;
            setSpar({ enabled: on });
            if (on) setCombat({ enabled: true });
          }}
          className="accent-rose-500"
        />
        <span className="text-[10px] text-slate-300">Enable Spar mode</span>
      </label>

      <label className="text-[9px] uppercase tracking-wider text-slate-500">Mode</label>
      <div className="flex gap-1">
        {(["watch", "fight"] as const).map((m) => (
          <button
            key={m}
            type="button"
            disabled={!spar.enabled}
            onClick={() => setSpar({ mode: m })}
            className={`flex-1 py-1 rounded text-[10px] font-semibold disabled:opacity-40 ${
              spar.mode === m
                ? "bg-rose-700/80 text-rose-50"
                : "bg-slate-800 text-slate-400"
            }`}
          >
            {m === "watch" ? "Watch" : "Fight"}
          </button>
        ))}
      </div>

      <label className="text-[9px] uppercase tracking-wider text-slate-500">
        Opponent era
      </label>
      <select
        disabled={!spar.enabled}
        className="bg-slate-900 border border-slate-700 rounded text-[10px] text-slate-200 px-2 py-1 disabled:opacity-40"
        value={eraOfOpponent}
        onChange={(e) => {
          const era = e.target.value as SharedGameEra;
          const first = byEra.get(era)?.[0];
          if (first) setSpar({ opponentId: first.id });
        }}
      >
        {ERAS.map((era) => (
          <option key={era} value={era}>
            {ERA_META[era as GameEra]?.shortLabel ?? era}
          </option>
        ))}
      </select>

      <label className="text-[9px] uppercase tracking-wider text-slate-500">
        Opponent
      </label>
      <select
        disabled={!spar.enabled}
        className="bg-slate-900 border border-slate-700 rounded text-[10px] text-slate-200 px-2 py-1 disabled:opacity-40"
        value={spar.opponentId}
        onChange={(e) => setSpar({ opponentId: e.target.value })}
      >
        {ERA_CHARACTER_ROSTER.map((e) => (
          <option key={e.id} value={e.id}>
            {e.label}
          </option>
        ))}
      </select>

      {opponent && (
        <div
          className="rounded border px-2 py-1.5 text-[9px] text-slate-400"
          style={{ borderColor: `${opponent.color}55` }}
        >
          pipeline <span className="text-slate-200">{opponent.pipeline}</span>
          {" · "}
          pack <span className="text-slate-200">{opponent.defaultAnimPack}</span>
          {" · "}
          profile <span className="text-slate-200">{opponent.animProfile}</span>
        </div>
      )}

      <label className="text-[9px] uppercase tracking-wider text-slate-500">
        AI profile
      </label>
      <select
        disabled={!spar.enabled}
        className="bg-slate-900 border border-slate-700 rounded text-[10px] text-slate-200 px-2 py-1 disabled:opacity-40"
        value={spar.profileId}
        onChange={(e) => setSpar({ profileId: e.target.value as SparAiProfileId })}
      >
        {SPAR_AI_PROFILES.map((p) => (
          <option key={p.id} value={p.id}>
            {p.label}
          </option>
        ))}
      </select>
      <p className="text-[9px] text-slate-600 leading-snug">
        {SPAR_AI_PROFILES.find((p) => p.id === spar.profileId)?.description}
      </p>

      <label className="text-[9px] uppercase tracking-wider text-slate-500">
        Difficulty
      </label>
      <div className="grid grid-cols-4 gap-1">
        {(["easy", "medium", "hard", "elite"] as const).map((d) => (
          <button
            key={d}
            type="button"
            disabled={!spar.enabled}
            onClick={() => setSpar({ difficulty: d })}
            className={`py-1 rounded text-[9px] font-semibold disabled:opacity-40 ${
              spar.difficulty === d
                ? "bg-amber-600/80 text-amber-50"
                : "bg-slate-800 text-slate-400"
            }`}
          >
            {d}
          </button>
        ))}
      </div>

      <div className="rounded bg-slate-900/60 py-1.5 text-center">
        <div className="text-sm font-bold text-rose-300">
          {Math.round(spar.opponentHp * 100)}%
        </div>
        <div className="text-[8px] uppercase tracking-wider text-slate-500">Opponent HP</div>
      </div>

      <button
        type="button"
        onClick={() => {
          resetSpar();
        }}
        className="py-1 rounded text-[10px] bg-slate-700 text-slate-300"
      >
        Reset Spar
      </button>
    </div>
  );
}
