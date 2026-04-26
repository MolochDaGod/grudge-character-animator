import { useCharacterStore } from "../../hooks/useCharacterStore";

export function StatusBar() {
  const { isLoading, loadError, currentAnim, activeWeapon, selectedRace } = useCharacterStore();

  const isCrossRace =
    currentAnim.raceSpecific === true &&
    currentAnim.sourceRace != null &&
    currentAnim.sourceRace !== selectedRace.abbr;

  return (
    <div className="flex items-center gap-3 px-3 py-1.5 bg-slate-900/90 border-t border-slate-700/50 text-xs flex-wrap">
      {isLoading && (
        <span className="flex items-center gap-1.5 text-amber-400">
          <span className="inline-block w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
          Loading...
        </span>
      )}
      {!isLoading && !loadError && (
        <span className="flex items-center gap-1.5 text-emerald-400">
          <span className="inline-block w-2 h-2 rounded-full bg-emerald-400" />
          Ready
        </span>
      )}
      {loadError && (
        <span className="flex items-center gap-1.5 text-red-400">
          <span className="inline-block w-2 h-2 rounded-full bg-red-400" />
          {loadError}
        </span>
      )}
      <span className="text-slate-600">|</span>
      <span className="text-slate-400">
        Anim: <span className="text-slate-200">{currentAnim.name}</span>
      </span>
      {isCrossRace && (
        <>
          <span className="text-slate-600">|</span>
          <span className="flex items-center gap-1 text-violet-400">
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-violet-400" />
            retargeted from {currentAnim.sourceRace}
          </span>
        </>
      )}
      {currentAnim.raceSpecific && currentAnim.sourceRace && !isCrossRace && (
        <>
          <span className="text-slate-600">|</span>
          <span className="text-slate-400">
            Source: <span className="text-slate-200">{currentAnim.sourceRace}</span>
          </span>
        </>
      )}
      {!currentAnim.raceSpecific && (
        <>
          <span className="text-slate-600">|</span>
          <span className="text-slate-400">
            Pack: <span className="text-slate-200">{currentAnim.pack}</span>
          </span>
          <span className="text-slate-600">|</span>
          <span className="text-slate-400">
            Weapon: <span className="text-slate-200 capitalize">{activeWeapon.replace("_", " ")}</span>
          </span>
        </>
      )}
      {currentAnim.raceSpecific && currentAnim.file && (
        <>
          <span className="text-slate-600">|</span>
          <span className="text-slate-500 truncate max-w-[200px]" title={currentAnim.file}>
            {currentAnim.file}
          </span>
        </>
      )}
    </div>
  );
}
