import { pgTable, serial, text, jsonb, timestamp, unique } from "drizzle-orm/pg-core";

// ── Character "base starting point" store ─────────────────────────────────────
//
// The durable home (Railway Postgres) for the GRUDGE character baseline:
//   • rosterHeroesTable — the 24 pre-authored Warlords (read-only baseline,
//     seeded from game-content PREFABS on first run).
//   • gearPresetsTable  — default class/gear presets per race (read-only
//     baseline, seeded from character-kit RACE_GEAR_PRESETS on first run).
//   • playerSavesTable  — per-player character saves (live read/write).
//
// The roster/preset tables are seeded from the static baseline; they are read
// from the API so a deployed Railway instance can serve the base data without
// the client bundling game-content. Saves are the only read/write surface.

export const rosterHeroesTable = pgTable("roster_heroes", {
  /** Prefab slug id (stable). */
  id: text("id").primaryKey(),
  /** Deterministic GRUDGE id (GRDG-XXXXXX). */
  grudgeId: text("grudge_id").notNull(),
  name: text("name").notNull(),
  raceId: text("race_id").notNull(),
  classId: text("class_id").notNull(),
  faction: text("faction").notNull(),
  /** Full PrefabCharacter payload (source of truth shape from game-content). */
  data: jsonb("data").$type<Record<string, unknown>>().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type RosterHeroRow = typeof rosterHeroesTable.$inferSelect;
export type InsertRosterHero = typeof rosterHeroesTable.$inferInsert;

export const gearPresetsTable = pgTable(
  "gear_presets",
  {
    id: serial("id").primaryKey(),
    raceId: text("race_id").notNull(),
    presetId: text("preset_id").notNull(),
    /** Full GearPreset payload (visibleMeshes, animPack, …). */
    data: jsonb("data").$type<Record<string, unknown>>().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("gear_presets_race_preset").on(t.raceId, t.presetId)],
);

export type GearPresetRow = typeof gearPresetsTable.$inferSelect;
export type InsertGearPreset = typeof gearPresetsTable.$inferInsert;

export const playerSavesTable = pgTable("player_saves", {
  id: serial("id").primaryKey(),
  /** Client-supplied stable save id (slot / character id). */
  saveId: text("save_id").notNull().unique(),
  /**
   * Owning account (GRUDGE id; "guest" code when signed out). Saves are listed
   * scoped to this so `GET /saves` never leaks the whole table. Derived from the
   * `<accountGid>:<slot>` saveId prefix on write. NOTE: api-server has no
   * server-trusted identity yet (client-side Puter auth), so this records
   * ownership but cannot prevent a forged accountGid — real enforcement needs
   * auth middleware (tracked as a follow-up).
   */
  accountGid: text("account_gid").notNull().default(""),
  name: text("name").notNull(),
  /** Deterministic GRUDGE id derived from the spec. */
  grudgeId: text("grudge_id").notNull(),
  /** EntitySpec payload (race/class/level/weapon/equipment/…). */
  spec: jsonb("spec").$type<Record<string, unknown>>().notNull(),
  /** Free-form progress bag (level, xp, unlocked skills, …). */
  progress: jsonb("progress").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type PlayerSaveRow = typeof playerSavesTable.$inferSelect;
export type InsertPlayerSave = typeof playerSavesTable.$inferInsert;

/** Durable Character Studio projects (full authored tuning blob). */
export const studioProjectsTable = pgTable("studio_projects", {
  /** Stable slug — prefab id, grudge id, or author-chosen slug. */
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  grudgeId: text("grudge_id"),
  accountGid: text("account_gid").notNull().default(""),
  /** Full CharacterProject payload (v1). */
  data: jsonb("data").$type<Record<string, unknown>>().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type StudioProjectRow = typeof studioProjectsTable.$inferSelect;
export type InsertStudioProject = typeof studioProjectsTable.$inferInsert;
