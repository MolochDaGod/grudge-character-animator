import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, worldOverridesTable } from "@workspace/db";
import {
  GetWorldOverridesParams,
  GetWorldOverridesResponse,
  UpsertWorldOverridesParams,
  UpsertWorldOverridesBody,
  UpsertWorldOverridesResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

// Per-account /world overrides (anim bindings + skill VFX). One row per GRUDGE id.
// Shapes are opaque JSON blobs owned + validated by the grudge-game client; this
// layer only persists and scopes them. Reads return empty objects when the
// account has saved nothing yet, so the client can hydrate unconditionally.

router.get("/world-overrides/:gid", async (req, res) => {
  const { gid } = GetWorldOverridesParams.parse(req.params);
  const [row] = await db
    .select()
    .from(worldOverridesTable)
    .where(eq(worldOverridesTable.accountGid, gid));
  res.json(
    GetWorldOverridesResponse.parse({
      gid,
      bindings: row?.bindings ?? {},
      vfx: row?.vfx ?? {},
      updatedAt: row?.updatedAt ?? null,
    }),
  );
});

router.put("/world-overrides/:gid", async (req, res) => {
  const { gid } = UpsertWorldOverridesParams.parse(req.params);
  const body = UpsertWorldOverridesBody.parse(req.body);
  const bindings = body.bindings ?? {};
  const vfx = body.vfx ?? {};

  await db
    .insert(worldOverridesTable)
    .values({ accountGid: gid, bindings, vfx })
    .onConflictDoUpdate({
      target: worldOverridesTable.accountGid,
      set: { bindings, vfx, updatedAt: new Date() },
    });

  const [row] = await db
    .select()
    .from(worldOverridesTable)
    .where(eq(worldOverridesTable.accountGid, gid));
  if (!row) {
    res.status(500).json({ error: "Upsert did not produce overrides." });
    return;
  }
  res.json(
    UpsertWorldOverridesResponse.parse({
      gid,
      bindings: row.bindings,
      vfx: row.vfx,
      updatedAt: row.updatedAt,
    }),
  );
});

export default router;
