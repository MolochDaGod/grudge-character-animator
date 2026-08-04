import {
  buildLaunchPayload,
  VIEWER_LAUNCH_KEY,
  withLaunchHandoffHash,
  type ViewerLaunchMode,
} from "@workspace/game-content";
import {
  setActiveCharacterLocal,
  warlordsPlayBase,
  warlordsPlayUrl,
  type WarlordsPlayDest,
} from "./studioLinks";
import { useGrudgeStore } from "../hooks/useGrudgeStore";
import type { ClassId } from "../types/grudgeClasses";
import { playUrlForReturn, ensureTutorialReturnTo, setStoredReturnTo } from "./returnTo";

/**
 * Serialize the active build and leave Character Studio for Warlords live play.
 * Foundry only creates heroes — destinations are tutorial / home / lobby / zone / world.
 */
export function launchBuildToGame(mode: ViewerLaunchMode = "tutorial"): boolean {
  const s = useGrudgeStore.getState();
  if (!s.raceId) return false;
  if (!s.harvestMode && !s.classId) return false;

  if (mode === "tutorial") ensureTutorialReturnTo();

  const payload = buildLaunchPayload({
    mode,
    raceId: s.raceId,
    classId: s.classId as ClassId | null,
    harvestMode: s.harvestMode || mode === "tutorial",
    picks: s.picks,
    attributePoints: s.attributePoints,
    grudgeId: s.grudgeId,
    activePrefabId: s.activePrefabId,
  });

  try {
    sessionStorage.setItem(VIEWER_LAUNCH_KEY, JSON.stringify(payload));
  } catch {
    /* storage blocked — hash handoff still works */
  }

  if (mode === "tutorial") {
    const returnTo = playUrlForReturn();
    try {
      const u = new URL(returnTo);
      if (!u.pathname.includes("tutorial") && !u.pathname.includes("play") && !u.pathname.includes("home")) {
        u.pathname = "/tutorial";
      }
      window.location.href = withLaunchHandoffHash(u.href, payload);
      return true;
    } catch {
      /* fall through */
    }
  }

  const path = mode === "tutorial" ? "/tutorial" : "/play?mode=zone&sector=haven_shore";
  window.location.href = withLaunchHandoffHash(`${warlordsPlayBase()}${path}`, payload);
  return true;
}

/** Enter Warlords with a saved account character (4-slot select or post-create). */
export function enterWarlordsWithCharacter(
  characterId: string,
  dest: WarlordsPlayDest = "airship",
  opts?: { sector?: string },
): void {
  setActiveCharacterLocal(characterId);
  let href = warlordsPlayUrl(dest, {
    characterId,
    sector: opts?.sector,
  });
  // Hard ban: never navigate to Foundry / character.* after create
  try {
    const u = new URL(href);
    if (
      u.hostname.includes("character.grudge-studio") ||
      /\/foundry|\/create-character/i.test(u.pathname)
    ) {
      href = warlordsPlayUrl("airship", { characterId, sector: opts?.sector });
    }
  } catch {
    href = warlordsPlayUrl("airship", { characterId, sector: opts?.sector });
  }
  setStoredReturnTo(href);
  window.location.assign(href);
}

/** Remember where Foundry should send the player after save. */
export function setFoundryPlayDestination(dest: WarlordsPlayDest, opts?: { sector?: string }): void {
  setStoredReturnTo(warlordsPlayUrl(dest, opts));
}
