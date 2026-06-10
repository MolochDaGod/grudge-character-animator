import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, animationOverridesTable } from "@workspace/db";
import {
  ListAnimationsResponse,
  UpsertAnimationBody,
  UpsertAnimationParams,
  UpsertAnimationResponse,
  DeleteAnimationParams,
  DeleteAnimationResponse,
} from "@workspace/api-zod";
import { isBaselineAnim, mergeAnimations } from "../lib/baseline";

const router: IRouter = Router();

router.get("/animations", async (_req, res) => {
  const rows = await db.select().from(animationOverridesTable);
  res.json(ListAnimationsResponse.parse(mergeAnimations(rows)));
});

router.put("/animations/:animKey", async (req, res) => {
  const { animKey } = UpsertAnimationParams.parse(req.params);
  const body = UpsertAnimationBody.parse(req.body);
  // An EDIT targets a baseline key; anything else is an ADDITION.
  const isAddition = !isBaselineAnim(animKey);

  await db
    .insert(animationOverridesTable)
    .values({
      animKey,
      clip: body.clip,
      category: body.category,
      loop: body.loop,
      duration: body.duration ?? null,
      label: body.label ?? null,
      baked: body.baked ?? null,
      isAddition,
    })
    .onConflictDoUpdate({
      target: animationOverridesTable.animKey,
      set: {
        clip: body.clip,
        category: body.category,
        loop: body.loop,
        duration: body.duration ?? null,
        label: body.label ?? null,
        baked: body.baked ?? null,
        isAddition,
        updatedAt: new Date(),
      },
    });

  const rows = await db.select().from(animationOverridesTable);
  const merged = mergeAnimations(rows).find((a) => a.key === animKey);
  if (!merged) {
    res.status(500).json({ error: "Upsert did not produce a clip." });
    return;
  }
  res.json(UpsertAnimationResponse.parse(merged));
});

router.delete("/animations/:animKey", async (req, res) => {
  const { animKey } = DeleteAnimationParams.parse(req.params);
  const deleted = await db
    .delete(animationOverridesTable)
    .where(eq(animationOverridesTable.animKey, animKey))
    .returning({ id: animationOverridesTable.id });
  res.json(DeleteAnimationResponse.parse({ deleted: deleted.length > 0 }));
});

export default router;
