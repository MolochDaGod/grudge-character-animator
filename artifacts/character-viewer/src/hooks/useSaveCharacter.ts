import { useState, useCallback } from "react";
import { useCharacterStore } from "./useCharacterStore";
import { useGrudgeStore } from "./useGrudgeStore";
import { buildModel3dPayload, normalizeClassIdForSave } from "../lib/buildModel3d";
import {
  createCharacter,
  activateCharacter,
  grantCharacterCreationToken,
  isCharacterTokenError,
  patchCharacterModel3d,
  getCharactersEnvelope,
} from "../lib/grudgeAPI";
import { readStoredEra } from "../lib/gameEras";
import { ERA_SLOT_COUNT } from "../lib/gameEras";
import { redirectAfterCharacterSave } from "../lib/returnTo";
import {
  prepareFleetSessionForSave,
  buildForceLoginUrl,
  getGrudgeId,
  getDisplayName,
  isAuthFailureMessage,
} from "../lib/fleetAuth";
import { setActiveCharacterLocal } from "../lib/studioLinks";
import type { GrudgeRaceId } from "../types/grudgeClasses";
import { prefabForRaceClass } from "../components/airship/foundryCrewLoader";

/**
 * Free create: up to ERA_SLOT_COUNT (4) heroes per era.
 * No skill picks, no paid tokens, no unlock gates.
 * Token API errors are auto-healed via boss-clear grant (backend legacy).
 */
export function useSaveCharacter() {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = useCallback(async (): Promise<string | null> => {
    setError(null);

    const hasSession = await prepareFleetSessionForSave();
    if (!hasSession) {
      setError("Sign in required — redirecting to Grudge ID…");
      // Full login (not silent sso-check) so character.* gets sso_token on return
      window.setTimeout(() => {
        window.location.assign(buildForceLoginUrl(window.location.href));
      }, 400);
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

    // Soft 4-per-era cap (product law) — free create, no tokens.
    try {
      const env = await getCharactersEnvelope(era);
      const count = (env.characters ?? []).length;
      if (count >= ERA_SLOT_COUNT) {
        setError(
          `You already have ${ERA_SLOT_COUNT} heroes for this era. Delete one on My Heroes to create another.`,
        );
        return null;
      }
    } catch {
      /* offline / list fail — still attempt create */
    }

    setSaving(true);

    try {
      // Stamp GRDG code if missing so Railway resolveHeroIdentity keeps client UUID/code.
      let grudgeDisplayId = grudge.grudgeId;
      if (!grudgeDisplayId && grudge.raceId) {
        const race = grudge.raceId.slice(0, 3).toUpperCase();
        const cls = (classId ?? "war").slice(0, 3).toUpperCase();
        const t = Date.now().toString(36).toUpperCase().slice(-5);
        const rand = Math.random().toString(36).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(2, 5) || "X0Z";
        grudgeDisplayId = `GRDG-${race}${cls}-${t}${rand}`;
        useGrudgeStore.getState().stampGrudgeId(grudgeDisplayId);
      }

      const prefab = !grudge.harvestMode
        ? prefabForRaceClass(grudge.raceId, grudge.classId)
        : null;

      const model3d = {
        ...buildModel3dPayload({
          raceId: grudge.raceId as GrudgeRaceId,
          meshNames: char.meshNames,
          hiddenMeshes: char.hiddenMeshes,
          textureUrl: char.selectedTextureUrl,
          raceColor: char.selectedRace.color,
          classId: grudge.classId,
          harvestMode: grudge.harvestMode,
          picks: grudge.picks,
          attributePoints: grudge.attributePoints,
          grudgeDisplayId,
        }),
        ...(prefab
          ? {
              prefabId: prefab.id,
              startingPrefabId: prefab.id,
            }
          : {}),
      };

      // Prefer player-entered name; never send GRDG code as the display name.
      const accountName = getDisplayName();
      const displayName =
        (grudge.heroName && grudge.heroName.trim().length >= 2
          ? grudge.heroName.trim()
          : null) ||
        (accountName && accountName !== "GrudgeHero" && accountName !== "Player"
          ? accountName
          : null) ||
        "Warlord";

      const createPayload = {
        name: displayName,
        raceId: grudge.raceId as GrudgeRaceId,
        classId: classId ?? "warrior",
        model3d,
        attributePoints: grudge.attributePoints,
        gameEra: era,
        grudgeDisplayId,
        grudgeUuid: grudgeDisplayId,
        unarmedStart: grudge.harvestMode || Object.keys(model3d.weaponSlots || {}).length === 0,
      };

      // Free create: proactively grant a backend token so legacy Engine gates never block.
      try {
        await grantCharacterCreationToken();
      } catch {
        /* non-blocking */
      }

      let saved;
      try {
        saved = await createCharacter(createPayload);
      } catch (firstErr) {
        const firstMsg = firstErr instanceof Error ? firstErr.message : String(firstErr);
        if (!isCharacterTokenError(firstMsg)) throw firstErr;
        // Heal once more and retry — product is free 4/era, not token economy.
        try {
          await grantCharacterCreationToken();
        } catch {
          /* ignore */
        }
        saved = await createCharacter(createPayload);
      }

      // Ensure mesh/equip payload stuck (re-PATCH model3d for gameplay loaders).
      try {
        await patchCharacterModel3d(saved.id, model3d);
      } catch {
        /* create already wrote model3d */
      }

      try {
        await activateCharacter(saved.id, era);
      } catch {
        /* non-blocking */
      }

      // Cross-app active character + account scope keys for Warlords client.
      setActiveCharacterLocal(saved.id);
      try {
        const accountId = getGrudgeId() || "guest";
        localStorage.setItem("grudge_last_character_uuid", saved.id);
        if (grudgeDisplayId) {
          localStorage.setItem("grudge_last_grudge_code", grudgeDisplayId);
          localStorage.setItem(`grudge_character_code_${saved.id}`, grudgeDisplayId);
        }
        localStorage.setItem(`gruda_active_character_${accountId}`, saved.id);
      } catch {
        /* storage blocked */
      }

      // Leave Foundry for Warlords play (grudgewarlords.com) — never loop to /foundry
      redirectAfterCharacterSave(saved.id);
      return saved.id;
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Save failed";
      if (isCharacterTokenError(msg)) {
        // Should not surface — free create is product law. Show slot-style message.
        setError(
          `Could not create hero (server token gate). You may have ${ERA_SLOT_COUNT} heroes already — check My Heroes, or try again after sign-in.`,
        );
        return null;
      }
      // Railway returns { error: "Authentication required" } — must redirect, not only toast
      if (isAuthFailureMessage(msg)) {
        window.location.assign(buildForceLoginUrl(window.location.href));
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
