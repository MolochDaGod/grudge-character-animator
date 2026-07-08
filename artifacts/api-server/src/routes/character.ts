import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import {
  assertSaveOwnership,
  requirePuterAuth,
} from "../middlewares/puterAuth";
import {
  db,
  rosterHeroesTable,
  gearPresetsTable,
  playerSavesTable,
  studioProjectsTable,
} from "@workspace/db";
import { parseCharacterProject } from "@workspace/game-content";
import {
  grudgeId,
  isEntitySpecShape,
  specGrudgeId,
} from "@workspace/game-content";
import {
  ListRosterResponse,
  GetRosterHeroParams,
  GetRosterHeroResponse,
  ListPresetsQueryParams,
  ListPresetsResponse,
  ListSavesQueryParams,
  ListSavesResponse,
  GetSaveParams,
  GetSaveResponse,
  UpsertSaveBody,
  UpsertSaveParams,
  UpsertSaveResponse,
  DeleteSaveParams,
  DeleteSaveResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

// ── Roster (read-only baseline) ───────────────────────────────────────────────
router.get("/roster", async (_req, res) => {
  const rows = await db.select().from(rosterHeroesTable);
  res.json(
    ListRosterResponse.parse(
      rows.map((r) => ({
        id: r.id,
        grudgeId: r.grudgeId,
        name: r.name,
        raceId: r.raceId,
        classId: r.classId,
        faction: r.faction,
        data: r.data,
      })),
    ),
  );
});

router.get("/roster/:id", async (req, res) => {
  const { id } = GetRosterHeroParams.parse(req.params);
  const [row] = await db
    .select()
    .from(rosterHeroesTable)
    .where(eq(rosterHeroesTable.id, id));
  if (!row) {
    res.status(404).json({ error: "Roster hero not found." });
    return;
  }
  res.json(
    GetRosterHeroResponse.parse({
      id: row.id,
      grudgeId: row.grudgeId,
      name: row.name,
      raceId: row.raceId,
      classId: row.classId,
      faction: row.faction,
      data: row.data,
    }),
  );
});

// ── Gear/class presets (read-only baseline) ───────────────────────────────────
router.get("/presets", async (req, res) => {
  const { raceId } = ListPresetsQueryParams.parse(req.query);
  const rows = raceId
    ? await db
        .select()
        .from(gearPresetsTable)
        .where(eq(gearPresetsTable.raceId, raceId))
    : await db.select().from(gearPresetsTable);
  res.json(
    ListPresetsResponse.parse(
      rows.map((r) => ({ raceId: r.raceId, presetId: r.presetId, data: r.data })),
    ),
  );
});

// ── Player saves (read/write) ─────────────────────────────────────────────────
function toSaveResponse(row: typeof playerSavesTable.$inferSelect) {
  return {
    saveId: row.saveId,
    name: row.name,
    grudgeId: row.grudgeId,
    spec: row.spec,
    progress: row.progress,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

// Saves are scoped to the owning account so listing never leaks the whole
// table. accountGid is derived from the `<accountGid>:<slot>` saveId prefix.
function accountGidFromSaveId(saveId: string): string {
  const idx = saveId.indexOf(":");
  return idx === -1 ? saveId : saveId.slice(0, idx);
}

router.get("/saves", requirePuterAuth, async (req, res) => {
  const { accountGid } = ListSavesQueryParams.parse(req.query);
  if (req.puterAuth && req.puterAuth.accountGid !== accountGid) {
    res.status(403).json({ error: "Forbidden — accountGid does not match signed-in user." });
    return;
  }
  const scopedGid = req.puterAuth?.accountGid ?? accountGid;
  const rows = await db
    .select()
    .from(playerSavesTable)
    .where(eq(playerSavesTable.accountGid, scopedGid));
  res.json(ListSavesResponse.parse(rows.map(toSaveResponse)));
});

router.get("/saves/:saveId", requirePuterAuth, async (req, res) => {
  const { saveId } = GetSaveParams.parse(req.params);
  if (
    req.puterAuth &&
    !assertSaveOwnership(saveId, req.puterAuth)
  ) {
    res.status(403).json({ error: "Forbidden — save belongs to another account." });
    return;
  }
  const [row] = await db
    .select()
    .from(playerSavesTable)
    .where(eq(playerSavesTable.saveId, saveId));
  if (!row) {
    res.status(404).json({ error: "Save not found." });
    return;
  }
  res.json(GetSaveResponse.parse(toSaveResponse(row)));
});

router.put("/saves/:saveId", requirePuterAuth, async (req, res) => {
  const { saveId } = UpsertSaveParams.parse(req.params);
  const body = UpsertSaveBody.parse(req.body);
  // Derive a deterministic GRUDGE id from the spec when it is a valid EntitySpec;
  // otherwise fall back to a stable id keyed off the save slot.
  const derivedGrudgeId = isEntitySpecShape(body.spec)
    ? specGrudgeId(body.spec)
    : grudgeId(`save:${saveId}`);
  const progress = body.progress ?? {};
  const accountGid = req.puterAuth?.accountGid ?? accountGidFromSaveId(saveId);
  if (req.puterAuth && !assertSaveOwnership(saveId, req.puterAuth)) {
    res.status(403).json({ error: "Forbidden — saveId must use your accountGid prefix." });
    return;
  }

  await db
    .insert(playerSavesTable)
    .values({
      saveId,
      accountGid,
      name: body.name,
      grudgeId: derivedGrudgeId,
      spec: body.spec,
      progress,
    })
    .onConflictDoUpdate({
      target: playerSavesTable.saveId,
      set: {
        accountGid,
        name: body.name,
        grudgeId: derivedGrudgeId,
        spec: body.spec,
        progress,
        updatedAt: new Date(),
      },
    });

  const [row] = await db
    .select()
    .from(playerSavesTable)
    .where(eq(playerSavesTable.saveId, saveId));
  if (!row) {
    res.status(500).json({ error: "Upsert did not produce a save." });
    return;
  }
  res.json(UpsertSaveResponse.parse(toSaveResponse(row)));
});

// ── Character Studio projects (authored tuning blobs) ───────────────────────
router.get("/projects/:projectId", async (req, res) => {
  const projectId = String(req.params.projectId ?? "");
  if (!projectId) {
    res.status(400).json({ error: "projectId required." });
    return;
  }
  const [row] = await db
    .select()
    .from(studioProjectsTable)
    .where(eq(studioProjectsTable.id, projectId));
  if (!row) {
    res.status(404).json({ error: "Studio project not found." });
    return;
  }
  res.json({
    id: row.id,
    name: row.name,
    grudgeId: row.grudgeId,
    data: row.data,
    updatedAt: row.updatedAt,
  });
});

router.put("/projects/:projectId", async (req, res) => {
  const projectId = String(req.params.projectId ?? "");
  const body = req.body as { name?: string; accountGid?: string; data?: unknown };
  const project = parseCharacterProject(body.data);
  if (!projectId || !project) {
    res.status(400).json({ error: "Valid CharacterProject data required." });
    return;
  }
  if (project.id !== projectId) {
    res.status(400).json({ error: "Project id must match URL." });
    return;
  }
  const accountGid = body.accountGid ?? "studio";
  const name = body.name ?? project.name;

  await db
    .insert(studioProjectsTable)
    .values({
      id: projectId,
      name,
      grudgeId: project.identity.grudgeId,
      accountGid,
      data: project as unknown as Record<string, unknown>,
    })
    .onConflictDoUpdate({
      target: studioProjectsTable.id,
      set: {
        name,
        grudgeId: project.identity.grudgeId,
        accountGid,
        data: project as unknown as Record<string, unknown>,
        updatedAt: new Date(),
      },
    });

  const [row] = await db
    .select()
    .from(studioProjectsTable)
    .where(eq(studioProjectsTable.id, projectId));
  if (!row) {
    res.status(500).json({ error: "Upsert did not produce a project." });
    return;
  }
  res.json({
    id: row.id,
    name: row.name,
    grudgeId: row.grudgeId,
    data: row.data,
    updatedAt: row.updatedAt,
  });
});

router.delete("/saves/:saveId", requirePuterAuth, async (req, res) => {
  const { saveId } = DeleteSaveParams.parse(req.params);
  if (req.puterAuth && !assertSaveOwnership(saveId, req.puterAuth)) {
    res.status(403).json({ error: "Forbidden — save belongs to another account." });
    return;
  }
  const deleted = await db
    .delete(playerSavesTable)
    .where(eq(playerSavesTable.saveId, saveId))
    .returning({ id: playerSavesTable.id });
  res.json(DeleteSaveResponse.parse({ deleted: deleted.length > 0 }));
});

export default router;
