import { Router, type IRouter } from "express";
import { and, eq } from "drizzle-orm";
import { db, harvestTransformsTable } from "@workspace/db";
import {
  ListHarvestTransformsResponse,
  UpsertHarvestTransformBody,
  UpsertHarvestTransformParams,
  UpsertHarvestTransformResponse,
  DeleteHarvestTransformParams,
  DeleteHarvestTransformResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/harvest-transforms", async (_req, res) => {
  const rows = await db.select().from(harvestTransformsTable);
  res.json(
    ListHarvestTransformsResponse.parse(
      rows.map((r) => ({
        toolId: r.toolId,
        animKey: r.animKey,
        px: r.px,
        py: r.py,
        pz: r.pz,
        rx: r.rx,
        ry: r.ry,
        rz: r.rz,
        scale: r.scale,
      })),
    ),
  );
});

router.put("/harvest-transforms/:toolId/:animKey", async (req, res) => {
  const { toolId, animKey } = UpsertHarvestTransformParams.parse(req.params);
  const body = UpsertHarvestTransformBody.parse(req.body);

  await db
    .insert(harvestTransformsTable)
    .values({ toolId, animKey, ...body })
    .onConflictDoUpdate({
      target: [harvestTransformsTable.toolId, harvestTransformsTable.animKey],
      set: { ...body, updatedAt: new Date() },
    });

  res.json(UpsertHarvestTransformResponse.parse({ toolId, animKey, ...body }));
});

router.delete("/harvest-transforms/:toolId/:animKey", async (req, res) => {
  const { toolId, animKey } = DeleteHarvestTransformParams.parse(req.params);
  const deleted = await db
    .delete(harvestTransformsTable)
    .where(
      and(
        eq(harvestTransformsTable.toolId, toolId),
        eq(harvestTransformsTable.animKey, animKey),
      ),
    )
    .returning({ id: harvestTransformsTable.id });
  res.json(DeleteHarvestTransformResponse.parse({ deleted: deleted.length > 0 }));
});

export default router;
