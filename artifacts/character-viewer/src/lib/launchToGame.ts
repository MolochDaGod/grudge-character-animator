import {
  buildLaunchPayload,
  VIEWER_LAUNCH_KEY,
  withLaunchHandoffHash,
  type ViewerLaunchMode,
} from "@workspace/game-content";
import { warlordsPlayBase } from "./studioLinks";
import { useGrudgeStore } from "../hooks/useGrudgeStore";
import type { ClassId } from "../types/grudgeClasses";
import { playUrlForReturn, ensureTutorialReturnTo } from "./returnTo";

/**
 * Serialize the active build and leave Character Studio for Warlords.
 * Prefer returnTo (tutorial) over trapping users on /viewer.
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

  // Production: Warlords SPA (grudgewarlords.com), NEVER character.*/viewer
  if (mode === "tutorial") {
    const returnTo = playUrlForReturn();
    try {
      const u = new URL(returnTo);
      if (!u.pathname.includes("tutorial")) {
        u.pathname = "/tutorial";
      }
      // Soft handoff without characterId (guest / unsaved) — still leave viewer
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