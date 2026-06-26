// ── GRUDGE Cloudflare D1 schema ───────────────────────────────────────────────
//
// SQLite (D1) tables for the hero foundation. `heroes` is the read-only catalog
// seeded from the compiled prefab NpcSpecs; the remaining tables hold per-player
// world state (saves, inventory, faction standing, mission progress). The full
// NpcSpec / EntitySpec payloads are stored as JSON text so the typed shapes stay
// owned by `@workspace/game-content` (the single source of truth) and D1 stays a
// thin persistence layer.

import { sql } from "drizzle-orm";
import {
  sqliteTable,
  text,
  integer,
  index,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

/** Read-only hero catalog, seeded from the compiled prefab NpcSpecs. */
export const heroes = sqliteTable(
  "heroes",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    title: text("title").notNull().default(""),
    raceId: text("race_id").notNull(),
    classId: text("class_id").notNull(),
    faction: text("faction").notNull(),
    stars: integer("stars").notNull().default(1),
    level: integer("level").notNull().default(1),
    weapon: text("weapon").notNull(),
    grudgeId: text("grudge_id").notNull(),
    /** Portable NPC code (GRDGN1.<b64url>). */
    code: text("code").notNull(),
    /** Full NpcSpec, JSON-encoded. */
    spec: text("spec").notNull(),
    createdAt: integer("created_at")
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => [
    index("heroes_faction_idx").on(t.faction),
    uniqueIndex("heroes_grudge_idx").on(t.grudgeId),
  ],
);

/** Per-player saved characters. */
export const playerSaves = sqliteTable(
  "player_saves",
  {
    id: text("id").primaryKey(),
    playerId: text("player_id").notNull(),
    /** Optional source hero/prefab id. */
    heroId: text("hero_id"),
    name: text("name").notNull().default(""),
    grudgeId: text("grudge_id"),
    /** Full EntitySpec/NpcSpec for this save, JSON-encoded. */
    spec: text("spec").notNull().default("{}"),
    level: integer("level").notNull().default(1),
    xp: integer("xp").notNull().default(0),
    updatedAt: integer("updated_at")
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => [index("player_saves_player_idx").on(t.playerId)],
);

/** Items owned by a save (equipped or in bags). */
export const inventory = sqliteTable(
  "inventory",
  {
    id: text("id").primaryKey(),
    saveId: text("save_id")
      .notNull()
      .references(() => playerSaves.id),
    itemId: text("item_id").notNull(),
    tier: integer("tier").notNull().default(0),
    /** JSON array of enhancement ids. */
    enhancements: text("enhancements").notNull().default("[]"),
    /** JSON array of enchantment ids. */
    enchantments: text("enchantments").notNull().default("[]"),
    qty: integer("qty").notNull().default(1),
    /** Equipped slot id, or null when stowed in a bag. */
    slot: text("slot"),
  },
  (t) => [index("inventory_save_idx").on(t.saveId)],
);

/** Per-player standing with each faction. */
export const factionState = sqliteTable(
  "faction_state",
  {
    id: text("id").primaryKey(),
    playerId: text("player_id").notNull(),
    faction: text("faction").notNull(),
    reputation: integer("reputation").notNull().default(0),
    updatedAt: integer("updated_at")
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => [
    uniqueIndex("faction_state_player_faction_idx").on(t.playerId, t.faction),
  ],
);

/** Mission progress per save. */
export const missions = sqliteTable(
  "missions",
  {
    id: text("id").primaryKey(),
    saveId: text("save_id")
      .notNull()
      .references(() => playerSaves.id),
    missionId: text("mission_id").notNull(),
    /** available | active | complete */
    status: text("status").notNull().default("available"),
    /** JSON progress blob. */
    progress: text("progress").notNull().default("{}"),
    updatedAt: integer("updated_at")
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => [uniqueIndex("missions_save_mission_idx").on(t.saveId, t.missionId)],
);

export type Hero = typeof heroes.$inferSelect;
export type InsertHero = typeof heroes.$inferInsert;
export type PlayerSave = typeof playerSaves.$inferSelect;
export type InsertPlayerSave = typeof playerSaves.$inferInsert;
export type InventoryRow = typeof inventory.$inferSelect;
export type InsertInventoryRow = typeof inventory.$inferInsert;
export type FactionStateRow = typeof factionState.$inferSelect;
export type InsertFactionStateRow = typeof factionState.$inferInsert;
export type MissionRow = typeof missions.$inferSelect;
export type InsertMissionRow = typeof missions.$inferInsert;
