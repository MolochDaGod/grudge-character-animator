import { pgTable, serial, text, real, timestamp, unique } from "drizzle-orm/pg-core";

// Per-(tool, harvest animation) placement of the equipped tool mesh in the
// harvest editor: position + euler rotation (radians) + uniform scale. This is
// EDITOR/PREVIEW state only — it is intentionally NOT wired into /world gameplay.
export const harvestTransformsTable = pgTable(
  "harvest_transforms",
  {
    id: serial("id").primaryKey(),
    toolId: text("tool_id").notNull(),
    animKey: text("anim_key").notNull(),
    px: real("px").notNull().default(0),
    py: real("py").notNull().default(0),
    pz: real("pz").notNull().default(0),
    rx: real("rx").notNull().default(0),
    ry: real("ry").notNull().default(0),
    rz: real("rz").notNull().default(0),
    scale: real("scale").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("harvest_transforms_tool_anim").on(t.toolId, t.animKey)],
);

export type HarvestTransformRow = typeof harvestTransformsTable.$inferSelect;
export type InsertHarvestTransform = typeof harvestTransformsTable.$inferInsert;
