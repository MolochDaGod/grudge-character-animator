import { pgTable, serial, text, jsonb, timestamp, unique } from "drizzle-orm/pg-core";

// Durable per-GRUDGE-ID weapon-skill VFX overrides authored from the /world AI
// assistant and the Skill VFX Lab. Each row stores one skill's full authored VFX
// config as an opaque JSON blob (the client owns the `SkillVfxConfig` shape; the
// server persists it verbatim). The localStorage skillVfx overrides are the
// offline mirror; this is the cross-device source of truth.
export const skillVfxOverridesTable = pgTable(
  "skill_vfx_overrides",
  {
    id: serial("id").primaryKey(),
    /** Deterministic GRUDGE ID (`GRDG-XXXXXX`) the override is scoped to. */
    grudgeId: text("grudge_id").notNull(),
    /** Weapon-skill node id (`WEAPON_SKILL_TREES[].nodes[].id`). */
    skillId: text("skill_id").notNull(),
    /** Opaque authored VFX config (client-owned `SkillVfxConfig`). */
    config: jsonb("config").$type<Record<string, unknown>>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("skill_vfx_overrides_grudge_skill").on(t.grudgeId, t.skillId)],
);

export type SkillVfxOverrideRow = typeof skillVfxOverridesTable.$inferSelect;
export type InsertSkillVfxOverride = typeof skillVfxOverridesTable.$inferInsert;
