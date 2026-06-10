import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, toolOverridesTable } from "@workspace/db";
import {
  ListToolsResponse,
  UpsertToolBody,
  UpsertToolParams,
  UpsertToolResponse,
  DeleteToolParams,
  DeleteToolResponse,
} from "@workspace/api-zod";
import { isBaselineTool, mergeTools } from "../lib/baseline";

const router: IRouter = Router();

router.get("/tools", async (_req, res) => {
  const rows = await db.select().from(toolOverridesTable);
  res.json(ListToolsResponse.parse(mergeTools(rows)));
});

router.put("/tools/:toolId", async (req, res) => {
  const { toolId } = UpsertToolParams.parse(req.params);
  const body = UpsertToolBody.parse(req.body);
  const isAddition = !isBaselineTool(toolId);

  await db
    .insert(toolOverridesTable)
    .values({
      toolId,
      label: body.label,
      type: body.type,
      socket: body.socket,
      animKey: body.animKey,
      gathers: body.gathers,
      model: body.model ?? null,
      glyph: body.glyph ?? null,
      awaitingAsset: body.awaitingAsset ?? false,
      description: body.description,
      isAddition,
    })
    .onConflictDoUpdate({
      target: toolOverridesTable.toolId,
      set: {
        label: body.label,
        type: body.type,
        socket: body.socket,
        animKey: body.animKey,
        gathers: body.gathers,
        model: body.model ?? null,
        glyph: body.glyph ?? null,
        awaitingAsset: body.awaitingAsset ?? false,
        description: body.description,
        isAddition,
        updatedAt: new Date(),
      },
    });

  const rows = await db.select().from(toolOverridesTable);
  const merged = mergeTools(rows).find((t) => t.id === toolId);
  if (!merged) {
    res.status(500).json({ error: "Upsert did not produce a tool." });
    return;
  }
  res.json(UpsertToolResponse.parse(merged));
});

router.delete("/tools/:toolId", async (req, res) => {
  const { toolId } = DeleteToolParams.parse(req.params);
  const deleted = await db
    .delete(toolOverridesTable)
    .where(eq(toolOverridesTable.toolId, toolId))
    .returning({ id: toolOverridesTable.id });
  res.json(DeleteToolResponse.parse({ deleted: deleted.length > 0 }));
});

export default router;
