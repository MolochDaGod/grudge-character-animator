import { useState, useCallback } from "react";
import { useCharacterStore } from "./useCharacterStore";
import { useGrudgeStore } from "./useGrudgeStore";
import { buildModel3dPayload } from "../lib/buildModel3d";
import { createCharacter, activateCharacter } from "../lib/grudgeAPI";
import { readStoredEra } from "../lib/gameEras";
import { redirectAfterCharacterSave } from "../lib/returnTo";
import { ensureFleetSession, buildLoginUrl } from "../lib/fleetAuth";

export function useSaveCharacter() {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = useCallback(async (): Promise<string | null> => {
    setError(null);

    const hasSession = await ensureFleetSession();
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

    const classId = grudge.harvestMode ? "warrior" : grudge.classId;
    if (!classId && !grudge.harvestMode) {
      setError("Pick a class or harvest loadout in the Foundry.");
      return null;
    }

    setSaving(true);

    try {
      const model3d = buildModel3dPayload({
        raceId: grudge.raceId,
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

      const displayName = grudge.grudgeId || "GrudgeHero";
      const saved = await createCharacter({
        name: displayName,
        raceId: grudge.raceId,
        classId: classId ?? "warrior",
        model3d,
        skillLoadouts: model3d.skillLoadouts,
        gameEra: era,
      });

      try {
        await activateCharacter(saved.id, era);
      } catch {
        /* non-blocking */
      }

      if (redirectAfterCharacterSave(saved.id)) return saved.id;

      return saved.id;
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Save failed";
      if (/401|403|unauthorized/i.test(msg)) {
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