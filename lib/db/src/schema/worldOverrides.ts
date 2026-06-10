import { pgTable, serial, text, jsonb, timestamp } from "drizzle-orm/pg-core";

// ── /world per-account overrides ──────────────────────────────────────────────
//
// The durable home (Railway Postgres) for a player's dialed-in /world tuning:
//   • bindings — the anim-test binding snapshot (skill/loco/roll clip overrides,
//                the AnimBindings shape from grudge-game's world/animBindings.ts).
//   • vfx      — per-weapon-skill VFX config overrides, keyed by skill id
//                (SkillVfxConfig from world/skillVfx.ts); absent id = derived default.
//
// One row per account (GRUDGE id). The shapes live in the grudge-game artifact and
// evolve there, so they are stored as opaque JSON blobs validated at the client
// edge — this table only persists + scopes them. Everything degrades to
// localStorage when the backend is unreachable (see world/useWorldOverrides.ts).
export const worldOverridesTable = pgTable("world_overrides", {
  id: serial("id").primaryKey(),
  /** Owning account (deterministic GRUDGE id; "guest" code when signed out). */
  accountGid: text("account_gid").notNull().unique(),
  /** Anim-test bindings snapshot (skill/loco/roll clip overrides). */
  bindings: jsonb("bindings").$type<Record<string, unknown>>().notNull().default({}),
  /** Per-skill VFX config overrides, keyed by skill id. */
  vfx: jsonb("vfx").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type WorldOverrideRow = typeof worldOverridesTable.$inferSelect;
export type InsertWorldOverride = typeof worldOverridesTable.$inferInsert;
