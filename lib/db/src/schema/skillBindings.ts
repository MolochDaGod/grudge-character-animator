import { pgTable, serial, text, integer, real, timestamp, unique } from "drizzle-orm/pg-core";

// Durable per-GRUDGE-ID skill-slot animation bindings authored from the /world AI
// assistant (and the anim-test tool). A binding maps one action-bar skill slot to a
// baked Bip001 clip plus a blend amount (0..1) — how strongly the one-shot overlay
// overrides locomotion when the skill fires. The localStorage `animBindings`
// singleton is the offline mirror; this is the cross-device source of truth.
export const skillBindingsTable = pgTable(
  "skill_bindings",
  {
    id: serial("id").primaryKey(),
    /** Deterministic GRUDGE ID (`GRDG-XXXXXX`) the binding is scoped to. */
    grudgeId: text("grudge_id").notNull(),
    /** Action-bar slot index (0-based). */
    slot: integer("slot").notNull(),
    /** Baked Bip001 path under /anims/baked (no `.json`). */
    baked: text("baked").notNull(),
    /** Overlay blend amount 0..1 (max influence over locomotion). */
    blend: real("blend").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("skill_bindings_grudge_slot").on(t.grudgeId, t.slot)],
);

export type SkillBindingRow = typeof skillBindingsTable.$inferSelect;
export type InsertSkillBinding = typeof skillBindingsTable.$inferInsert;
