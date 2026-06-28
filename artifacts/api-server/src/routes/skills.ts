import { Router, type IRouter, type Response } from "express";
import { and, eq } from "drizzle-orm";
import { ownsGrudgeId, requirePuterAuth } from "../middlewares/puterAuth";
import { db, skillBindingsTable, skillVfxOverridesTable } from "@workspace/db";
import {
  ListSkillBindingsParams,
  ListSkillBindingsResponse,
  UpsertSkillBindingParams,
  UpsertSkillBindingBody,
  UpsertSkillBindingResponse,
  DeleteSkillBindingParams,
  DeleteSkillBindingResponse,
  ListSkillVfxParams,
  ListSkillVfxResponse,
  UpsertSkillVfxParams,
  UpsertSkillVfxBody,
  UpsertSkillVfxResponse,
  DeleteSkillVfxParams,
  DeleteSkillVfxResponse,
} from "@workspace/api-zod";

// Durable per-GRUDGE-ID skill layer: action-bar skill-slot animation bindings
// (slot -> baked clip + blend) and weapon-skill VFX overrides (skillId -> config).
// Both are read/write per character; the client mirrors them to localStorage and
// degrades gracefully when this server is unreachable.
const router: IRouter = Router();

async function assertCharacterOwnership(
  res: Response,
  accountGid: string | undefined,
  grudgeId: string,
): Promise<boolean> {
  if (!accountGid) return true;
  const owned = await ownsGrudgeId(accountGid, grudgeId);
  if (!owned) {
    res.status(403).json({ error: "Forbidden — character belongs to another account." });
    return false;
  }
  return true;
}

// ── Skill-slot animation bindings ─────────────────────────────────────────────

router.get("/skills/:grudgeId/bindings", async (req, res) => {
  const { grudgeId } = ListSkillBindingsParams.parse(req.params);
  const rows = await db
    .select()
    .from(skillBindingsTable)
    .where(eq(skillBindingsTable.grudgeId, grudgeId));
  res.json(
    ListSkillBindingsResponse.parse(
      rows.map((r) => ({ slot: r.slot, baked: r.baked, blend: r.blend })),
    ),
  );
});

router.put("/skills/:grudgeId/bindings/:slot", requirePuterAuth, async (req, res) => {
  const { grudgeId, slot } = UpsertSkillBindingParams.parse(req.params);
  const body = UpsertSkillBindingBody.parse(req.body);
  const blend = body.blend ?? 1;

  if (!(await assertCharacterOwnership(res, req.puterAuth?.accountGid, grudgeId))) {
    return;
  }

  await db
    .insert(skillBindingsTable)
    .values({ grudgeId, slot, baked: body.baked, blend })
    .onConflictDoUpdate({
      target: [skillBindingsTable.grudgeId, skillBindingsTable.slot],
      set: { baked: body.baked, blend, updatedAt: new Date() },
    });

  res.json(UpsertSkillBindingResponse.parse({ slot, baked: body.baked, blend }));
});

router.delete("/skills/:grudgeId/bindings/:slot", requirePuterAuth, async (req, res) => {
  const { grudgeId, slot } = DeleteSkillBindingParams.parse(req.params);
  if (!(await assertCharacterOwnership(res, req.puterAuth?.accountGid, grudgeId))) {
    return;
  }

  const deleted = await db
    .delete(skillBindingsTable)
    .where(
      and(
        eq(skillBindingsTable.grudgeId, grudgeId),
        eq(skillBindingsTable.slot, slot),
      ),
    )
    .returning({ id: skillBindingsTable.id });
  res.json(DeleteSkillBindingResponse.parse({ deleted: deleted.length > 0 }));
});

// ── Weapon-skill VFX overrides ────────────────────────────────────────────────

router.get("/skills/:grudgeId/vfx", async (req, res) => {
  const { grudgeId } = ListSkillVfxParams.parse(req.params);
  const rows = await db
    .select()
    .from(skillVfxOverridesTable)
    .where(eq(skillVfxOverridesTable.grudgeId, grudgeId));
  res.json(
    ListSkillVfxResponse.parse(
      rows.map((r) => ({ skillId: r.skillId, config: r.config })),
    ),
  );
});

router.put("/skills/:grudgeId/vfx/:skillId", requirePuterAuth, async (req, res) => {
  const { grudgeId, skillId } = UpsertSkillVfxParams.parse(req.params);
  const body = UpsertSkillVfxBody.parse(req.body);
  const config = body.config as Record<string, unknown>;

  if (!(await assertCharacterOwnership(res, req.puterAuth?.accountGid, grudgeId))) {
    return;
  }

  await db
    .insert(skillVfxOverridesTable)
    .values({ grudgeId, skillId, config })
    .onConflictDoUpdate({
      target: [skillVfxOverridesTable.grudgeId, skillVfxOverridesTable.skillId],
      set: { config, updatedAt: new Date() },
    });

  res.json(UpsertSkillVfxResponse.parse({ skillId, config }));
});

router.delete("/skills/:grudgeId/vfx/:skillId", requirePuterAuth, async (req, res) => {
  const { grudgeId, skillId } = DeleteSkillVfxParams.parse(req.params);
  if (!(await assertCharacterOwnership(res, req.puterAuth?.accountGid, grudgeId))) {
    return;
  }

  const deleted = await db
    .delete(skillVfxOverridesTable)
    .where(
      and(
        eq(skillVfxOverridesTable.grudgeId, grudgeId),
        eq(skillVfxOverridesTable.skillId, skillId),
      ),
    )
    .returning({ id: skillVfxOverridesTable.id });
  res.json(DeleteSkillVfxResponse.parse({ deleted: deleted.length > 0 }));
});

export default router;