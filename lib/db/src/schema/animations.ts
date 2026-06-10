import { pgTable, serial, text, boolean, real, timestamp } from "drizzle-orm/pg-core";

// User edits to existing animation clips, plus brand-new catalog additions.
// game-content `ANIM_LIBRARY` stays the read-only baseline; rows here are layered
// on top by `animKey`. For an EDIT, the row mirrors the baseline's immutable
// fields (clip/baked) and carries the user's editable fields (label/category/
// loop/duration). For an ADDITION (`isAddition`), the row is the whole clip.
export const animationOverridesTable = pgTable("animation_overrides", {
  id: serial("id").primaryKey(),
  /** Stable game key — matches a baseline key (edit) or is brand-new (addition). */
  animKey: text("anim_key").notNull().unique(),
  /** Source clip name (UPPER_SNAKE_CASE). */
  clip: text("clip").notNull(),
  category: text("category").notNull(),
  loop: boolean("loop").notNull().default(false),
  /** Seconds; null for looping clips. */
  duration: real("duration"),
  label: text("label"),
  /** Baked Bip001 path under /anims/baked (no .json); null when no asset. */
  baked: text("baked"),
  /** True when this row is a brand-new clip not present in the baseline. */
  isAddition: boolean("is_addition").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type AnimationOverrideRow = typeof animationOverridesTable.$inferSelect;
export type InsertAnimationOverride = typeof animationOverridesTable.$inferInsert;
