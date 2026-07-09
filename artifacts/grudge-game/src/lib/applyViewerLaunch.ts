import {
  VIEWER_LAUNCH_KEY,
  VIEWER_LAUNCH_HASH_PREFIX,
  TUTORIAL_MODE_KEY,
  decodeLaunchHandoff,
  type ViewerLaunchBuild,
} from "@workspace/game-content";
import type { RaceId } from "@workspace/character-kit";
import { usePanelStore } from "@/state/panelStore";
import { BARE_HAND_TOOL } from "@workspace/game-content";
import { STARTER_GEAR, equipFromBag, type GearState } from "@/lib/inventory";

function equipBagIds(gear: GearState, ids: string[]): GearState {
  let g = { ...gear, equipped: { ...gear.equipped }, bag: [...gear.bag] };
  for (const id of ids) {
    if (g.bag.some((i) => i.id === id)) {
      g = equipFromBag(g, id);
    }
  }
  return g;
}

function readLaunchBuildFromHash(): ViewerLaunchBuild | null {
  if (typeof window === "undefined") return null;
  const hash = window.location.hash.startsWith("#")
    ? window.location.hash.slice(1)
    : window.location.hash;
  if (!hash.startsWith(VIEWER_LAUNCH_HASH_PREFIX)) return null;
  const encoded = hash.slice(VIEWER_LAUNCH_HASH_PREFIX.length);
  const build = decodeLaunchHandoff(encoded);
  if (!build) return null;
  // Strip the one-shot payload so refreshes don't re-apply.
  const clean = `${window.location.pathname}${window.location.search}`;
  window.history.replaceState(null, "", clean);
  return build;
}

function readLaunchBuildFromSession(): ViewerLaunchBuild | null {
  if (typeof sessionStorage === "undefined") return null;
  const raw = sessionStorage.getItem(VIEWER_LAUNCH_KEY);
  if (!raw) return null;
  sessionStorage.removeItem(VIEWER_LAUNCH_KEY);
  try {
    const build = JSON.parse(raw) as ViewerLaunchBuild;
    return build?.v === 1 ? build : null;
  } catch {
    return null;
  }
}

/**
 * One-shot hydration from the character-viewer launch payload.
 * Hash wins (cross-subdomain); sessionStorage is the same-origin fallback.
 * Returns true when a build was applied.
 */
export function applyViewerLaunchBuild(): boolean {
  const build = readLaunchBuildFromHash() ?? readLaunchBuildFromSession();
  if (!build) return false;

  const store = usePanelStore.getState();

  store.setRace(build.kitRace as RaceId);

  if (build.harvestMode) {
    store.setSelectedLoadout({ kind: "harvest", toolId: BARE_HAND_TOOL.id });
  } else if (build.classId) {
    store.setSelectedLoadout({ kind: "class", classId: build.classId });
  }

  if (build.grudgeId) {
    store.setActiveEntityId(build.grudgeId);
  }

  if (build.activePrefabId) {
    store.setActivePrefabId(build.activePrefabId);
  }

  if (Object.keys(build.skillStore).length > 0) {
    store.setSkillStore((prev) => ({ ...prev, ...build.skillStore }));
  }

  if (build.worldClassBar && build.classId) {
    store.setWorldClassBar(build.classId, build.worldClassBar);
  }

  if (build.activeMasteryTree && build.grudgeId) {
    store.setActiveMasteryTree(build.grudgeId, build.activeMasteryTree);
  }

  if (build.attributePoints && build.classId) {
    store.setAttrStore((prev) => ({
      ...prev,
      [build.classId!]: build.attributePoints!,
    }));
  }

  store.setLevel(build.level ?? 20);

  const gearIds =
    build.gearBagIds?.length
      ? build.gearBagIds
      : [build.weaponBagId, build.offhandBagId].filter(
          (id): id is string => Boolean(id),
        );
  if (gearIds.length > 0) {
    store.setGear(equipBagIds(STARTER_GEAR, gearIds));
  }

  if (build.mode === "tutorial") {
    sessionStorage.setItem(TUTORIAL_MODE_KEY, "1");
  }

  return true;
}

export function isTutorialModePending(): boolean {
  if (typeof sessionStorage === "undefined") return false;
  return sessionStorage.getItem(TUTORIAL_MODE_KEY) === "1";
}

export function clearTutorialModeFlag(): void {
  sessionStorage?.removeItem(TUTORIAL_MODE_KEY);
}