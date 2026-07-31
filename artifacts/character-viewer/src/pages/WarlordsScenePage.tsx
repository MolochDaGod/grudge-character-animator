/**
 * Open Warlords airship as a standalone scene (embed / iframe / Forge preview).
 *
 * Routes:
 *   /scene/warlords
 *   /foundry?scene=1
 *   /?era=warlords&scene=1
 *
 * Keeps full cinema + pathfinding; strips product create chrome unless studio=1.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { WarlordsAirshipCinema } from "../components/airship/WarlordsAirshipCinema";
import type { FoundryCrewHero } from "../components/airship/foundryCrewLoader";
import {
  isAuthenticated,
  buildLoginUrl,
  getAuthToken,
  getGrudgeId,
} from "../lib/fleetAuth";
import {
  parseSceneOpenFlags,
  warlordsFoundryCreateUrl,
  warlordsSceneDescriptor,
  WARLORDS_SCENE,
} from "../lib/eraScenePattern";
import { warlordsPlayBase } from "../lib/studioLinks";

const API =
  typeof window !== "undefined"
    ? ""
    : "https://grudge-api-production-0d46.up.railway.app";

async function loadWarlordsRoster(): Promise<FoundryCrewHero[]> {
  const token = getAuthToken();
  if (!token) return [];
  try {
    const res = await fetch(`${API}/api/characters?era=warlords`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return [];
    const data = await res.json();
    const list = Array.isArray(data)
      ? data
      : Array.isArray(data?.characters)
        ? data.characters
        : [];
    return list.slice(0, WARLORDS_SCENE.maxSlots).map((c: any) => ({
      id: String(c.id || c.uuid || crypto.randomUUID()),
      name: c.name || "Hero",
      raceId: c.raceId || c.race || "human",
      classId: c.classId || c.class || "warrior",
      level: c.level ?? 20,
      avatarUrl: c.avatarUrl || null,
      modelPath: c.model3d?.url || c.modelPath || null,
    }));
  } catch {
    return [];
  }
}

export function WarlordsScenePage() {
  const flags = useMemo(() => parseSceneOpenFlags(), []);
  const [heroes, setHeroes] = useState<(FoundryCrewHero | null)[]>([
    null,
    null,
    null,
    null,
  ]);
  const [selected, setSelected] = useState<number | null>(null);
  const [status, setStatus] = useState("Loading roster…");

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setStatus("Loading Warlords crew…");
      const list = await loadWarlordsRoster();
      if (cancelled) return;
      const slots: (FoundryCrewHero | null)[] = [null, null, null, null];
      list.forEach((h, i) => {
        if (i < 4) slots[i] = h;
      });
      setHeroes(slots);
      setStatus("");
      // Expose descriptor for Forge / automation tools
      try {
        (window as any).__GRUDGE_ERA_SCENE__ = warlordsSceneDescriptor();
      } catch {
        /* */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  /** Captain quarters / empty circle → Foundry create grudge6 Warlords hero */
  const onCreateSlot = useCallback((index: number) => {
    // Prefer captain quarters (slot 3) copy in URL for product language
    const slot = index >= 0 && index < 4 ? index : 3;
    const url = warlordsFoundryCreateUrl(slot);
    const u = new URL(url, window.location.origin);
    u.searchParams.set("from", "captain_quarters");
    u.searchParams.set("scene", "warlords");
    window.location.assign(u.toString());
  }, []);

  const onSelectSlot = useCallback((index: number) => {
    setSelected(index);
  }, []);

  const enterPlay = useCallback(() => {
    const h = selected != null ? heroes[selected] : heroes.find(Boolean);
    if (!h) {
      // No roster hero — send player to captain quarters create
      onCreateSlot(3);
      return;
    }
    const base = warlordsPlayBase();
    const url = `${base}/tutorial?characterId=${encodeURIComponent(h.id)}&from=gcs&era=warlords`;
    window.location.assign(url);
  }, [heroes, selected, onCreateSlot]);

  const embed = flags.embed || flags.sceneMode;
  const showChrome = flags.studio || !embed;

  return (
    <div className="fixed inset-0 w-full h-full bg-[#060910] text-slate-100">
      <WarlordsAirshipCinema
        slots={heroes}
        selectedIndex={selected}
        onSelectSlot={onSelectSlot}
        onCreateSlot={onCreateSlot}
        onEnterPlay={enterPlay}
        /* Embed/pure scene: one cinema chrome layer. Studio shell: canvas + thin top bar only. */
        minimalChrome={showChrome}
        showSlotCircles={!showChrome}
        showEditButton={!showChrome}
        showCombatHud={false}
        showBottomActions={!showChrome}
        className="z-0"
      />

      {/* Scene chrome — thin, does not block cinema */}
      {showChrome && (
        <div className="absolute top-0 left-0 right-0 z-20 pointer-events-none">
          <div className="pointer-events-auto flex items-center justify-between gap-2 px-3 py-2 bg-gradient-to-b from-black/80 to-transparent">
            <div className="text-[10px] font-display uppercase tracking-[0.25em] text-amber-200/90">
              Scene · {WARLORDS_SCENE.title} · era={WARLORDS_SCENE.era}
            </div>
            <div className="flex gap-2">
              {!isAuthenticated() && (
                <a
                  href={buildLoginUrl(window.location.href)}
                  className="text-[10px] uppercase px-2 py-1 rounded border border-amber-600/40 bg-black/60"
                >
                  Sign in
                </a>
              )}
              <a
                href={WARLORDS_SCENE.foundryPath}
                className="text-[10px] uppercase px-2 py-1 rounded border border-sky-500/40 bg-black/60"
              >
                Create
              </a>
              <button
                type="button"
                onClick={enterPlay}
                className="text-[10px] uppercase px-2 py-1 rounded border border-emerald-500/40 bg-emerald-900/40"
              >
                Enter play
              </button>
              <a
                href="https://forge.grudge-studio.com"
                target="_blank"
                rel="noreferrer"
                className="text-[10px] uppercase px-2 py-1 rounded border border-violet-500/40 bg-black/60"
                title="Open Forge editor (asset convert + scene bake)"
              >
                Forge ↗
              </a>
            </div>
          </div>
          {status && (
            <div className="text-center text-[11px] text-amber-100/70 py-1">{status}</div>
          )}
          <div className="text-center text-[9px] text-slate-500 font-mono pb-1">
            account={getGrudgeId() || "guest"} · pattern=warlords_grudge_airship
          </div>
        </div>
      )}
    </div>
  );
}

export default WarlordsScenePage;
