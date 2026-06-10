// Idempotent seed of the character "base starting point" from the static
// baseline. Runs on server startup: upserts the 24-Warlord roster (game-content
// PREFABS) and the per-race gear/class presets (character-kit RACE_GEAR_PRESETS)
// into the durable store. Upsert (not insert-once) so the store always reflects
// the latest committed baseline without wiping player saves.

import { db, rosterHeroesTable, gearPresetsTable } from "@workspace/db";
import { PREFABS, prefabGrudgeId } from "@workspace/game-content";
import { RACE_GEAR_PRESETS } from "@workspace/character-kit/gear";
import type { Logger } from "pino";

export async function seedCharacterBase(log: Logger): Promise<void> {
  for (const p of PREFABS) {
    await db
      .insert(rosterHeroesTable)
      .values({
        id: p.id,
        grudgeId: prefabGrudgeId(p),
        name: p.name,
        raceId: p.raceId,
        classId: p.classId,
        faction: p.faction,
        data: p as unknown as Record<string, unknown>,
      })
      .onConflictDoUpdate({
        target: rosterHeroesTable.id,
        set: {
          grudgeId: prefabGrudgeId(p),
          name: p.name,
          raceId: p.raceId,
          classId: p.classId,
          faction: p.faction,
          data: p as unknown as Record<string, unknown>,
          updatedAt: new Date(),
        },
      });
  }

  let presetCount = 0;
  for (const [raceId, presets] of Object.entries(RACE_GEAR_PRESETS)) {
    for (const preset of presets) {
      presetCount++;
      await db
        .insert(gearPresetsTable)
        .values({
          raceId,
          presetId: preset.id,
          data: preset as unknown as Record<string, unknown>,
        })
        .onConflictDoUpdate({
          target: [gearPresetsTable.raceId, gearPresetsTable.presetId],
          set: {
            data: preset as unknown as Record<string, unknown>,
            updatedAt: new Date(),
          },
        });
    }
  }

  log.info(
    { heroes: PREFABS.length, presets: presetCount },
    "Seeded character base store",
  );
}
