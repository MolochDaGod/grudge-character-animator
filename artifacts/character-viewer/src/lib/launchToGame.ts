import {
  buildLaunchPayload,
  VIEWER_LAUNCH_KEY,
  withLaunchHandoffHash,
  type ViewerLaunchMode,
} from "@workspace/game-content";
import { gameBase } from "./studioLinks";
import { useGrudgeStore } from "../hooks/useGrudgeStore";
import type { ClassId } from "../types/grudgeClasses";

/**
 * Serialize the active viewer build and navigate to grudge-game /world or /tutorial.
 * Cross-subdomain handoff uses a one-shot URL hash; sessionStorage is the same-origin fallback.
 */
export function launchBuildToGame(mode: ViewerLaunchMode = "tutorial"): boolean {
  const s = useGrudgeStore.getState();
  if (!s.raceId) return false;
  if (!s.harvestMode && !s.classId) return false;

  const payload = buildLaunchPayload({
    mode,
    raceId: s.raceId,
    classId: s.classId as ClassId | null,
    harvestMode: s.harvestMode,
    picks: s.picks,
    attributePoints: s.attributePoints,
    grudgeId: s.grudgeId,
    activePrefabId: s.activePrefabId,
  });

  // Same-origin fallback (dev proxy). Cross-subdomain production uses the hash.
  try {
    sessionStorage.setItem(VIEWER_LAUNCH_KEY, JSON.stringify(payload));
  } catch {
    /* storage blocked — hash handoff still works */
  }

  const path = mode === "tutorial" ? "/tutorial" : "/world";
  window.location.href = withLaunchHandoffHash(`${gameBase()}${path}`, payload);
  return true;
}