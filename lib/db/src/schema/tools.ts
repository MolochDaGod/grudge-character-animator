import { pgTable, serial, text, boolean, jsonb, timestamp } from "drizzle-orm/pg-core";

// User edits to existing harvest tools, plus brand-new tool additions. Layered
// on top of game-content `HARVEST_TOOLS` (read-only baseline) by `toolId`. An
// EDIT carries the editable fields; an ADDITION (`isAddition`) is a whole tool.
export const toolOverridesTable = pgTable("tool_overrides", {
  id: serial("id").primaryKey(),
  toolId: text("tool_id").notNull().unique(),
  label: text("label").notNull(),
  /** Weapon family the tool behaves as. */
  type: text("type").notNull(),
  /** Hand bone socket: rightHand | leftHand. */
  socket: text("socket").notNull(),
  /** Animation key (animations.ts) played while gathering. */
  animKey: text("anim_key").notNull(),
  /** Harvest node ids this tool gathers. */
  gathers: jsonb("gathers").$type<string[]>().notNull().default([]),
  model: text("model"),
  glyph: text("glyph"),
  awaitingAsset: boolean("awaiting_asset").notNull().default(false),
  description: text("description").notNull().default(""),
  isAddition: boolean("is_addition").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type ToolOverrideRow = typeof toolOverridesTable.$inferSelect;
export type InsertToolOverride = typeof toolOverridesTable.$inferInsert;
