import { useState, useCallback } from "react";
import { useCharacterStore } from "./useCharacterStore";
import { useGrudgeStore } from "./useGrudgeStore";
import { buildModel3dPayload } from "../lib/buildModel3d";
import {
  createCharacter,
  activateCharacter,
  grantCharacterCreationToken,
  isCharacterTokenError,
} from "../lib/grudgeAPI";
import { readStoredEra } from "../lib/gameEras";
import { redirectAfterCharacterSave } from "../lib/returnTo";
import { prepareFleetSessionForSave, buildLoginUrl } from "../lib/fleetAuth";
import { normalizeClassIdForSave } from "../lib/buildModel3d";
import type { GrudgeRaceId } from "../types/grudgeClasses";

export function useSaveCharacter() {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = useCallback(async (): Promise<string | null> => {
    setError(null);

    const hasSession = await prepareFleetSessionForSave();
    if (!hasSession) {
      window.location.assign(buildLoginUrl(window.location.href));
      return null;
    }

    const grudge = useGrudgeStore.getState();
    const char = useCharacterStore.getState();
    const era = readStoredEra();

    if (!grudge.raceId) {
      setError("Pick a race in the Foundry first.");
      return null;
    }

    const rawClassId = grudge.harvestMode ? "warrior" : grudge.classId;
    const classId = rawClassId ? normalizeClassIdForSave(rawClassId) : null;
    if (!classId && !grudge.harvestMode) {
      setError("Pick a class or harvest loadout in the Foundry.");
      return null;
    }

    setSaving(true);

    try {
      const model3d = buildModel3dPayload({
        raceId: grudge.raceId as GrudgeRaceId,
        meshNames: char.meshNames,
        hiddenMeshes: char.hiddenMeshes,
        textureUrl: char.selectedTextureUrl,
        raceColor: char.selectedRace.color,
        classId: grudge.classId,
        harvestMode: grudge.harvestMode,
        picks: grudge.picks,
        attributePoints: grudge.attributePoints,
        grudgeDisplayId: grudge.grudgeId,
      });

      const displayName =
        (grudge.heroName && grudge.heroName.trim().length >= 2
          ? grudge.heroName.trim()
          : null) ||
        grudge.grudgeId ||
        "GrudgeHero";
      const createPayload = {
        name: displayName,
        raceId: grudge.raceId as GrudgeRaceId,
        classId: classId ?? "warrior",
        model3d,
        attributePoints: grudge.attributePoints,
        gameEra: era,
      };

      let saved;
      try {
        saved = await createCharacter(createPayload);
      } catch (firstErr) {
        const firstMsg = firstErr instanceof Error ? firstErr.message : String(firstErr);
        if (!isCharacterTokenError(firstMsg)) throw firstErr;
        await grantCharacterCreationToken();
        saved = await createCharacter(createPayload);
      }

      try {
        await activateCharacter(saved.id, era);
      } catch {
        /* non-blocking */
      }

      redirectAfterCharacterSave(saved.id);
      return saved.id;
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Save failed";
      if (isCharacterTokenError(msg)) {
        setError("No character tokens left. Earn one via boss-clear or use /account on Warlords.");
        return null;
      }
      if (/401|unauthorized/i.test(msg)) {
        window.location.assign(buildLoginUrl(window.location.href));
        return null;
      }
      setError(msg);
      return null;
    } finally {
      setSaving(false);
    }
  }, []);

  return { save, saving, error, clearError: () => setError(null) };
}