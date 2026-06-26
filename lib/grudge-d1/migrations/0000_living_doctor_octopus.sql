CREATE TABLE `faction_state` (
	`id` text PRIMARY KEY NOT NULL,
	`player_id` text NOT NULL,
	`faction` text NOT NULL,
	`reputation` integer DEFAULT 0 NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `faction_state_player_faction_idx` ON `faction_state` (`player_id`,`faction`);--> statement-breakpoint
CREATE TABLE `heroes` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`title` text DEFAULT '' NOT NULL,
	`race_id` text NOT NULL,
	`class_id` text NOT NULL,
	`faction` text NOT NULL,
	`stars` integer DEFAULT 1 NOT NULL,
	`level` integer DEFAULT 1 NOT NULL,
	`weapon` text NOT NULL,
	`grudge_id` text NOT NULL,
	`code` text NOT NULL,
	`spec` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `heroes_faction_idx` ON `heroes` (`faction`);--> statement-breakpoint
CREATE UNIQUE INDEX `heroes_grudge_idx` ON `heroes` (`grudge_id`);--> statement-breakpoint
CREATE TABLE `inventory` (
	`id` text PRIMARY KEY NOT NULL,
	`save_id` text NOT NULL,
	`item_id` text NOT NULL,
	`tier` integer DEFAULT 0 NOT NULL,
	`enhancements` text DEFAULT '[]' NOT NULL,
	`enchantments` text DEFAULT '[]' NOT NULL,
	`qty` integer DEFAULT 1 NOT NULL,
	`slot` text,
	FOREIGN KEY (`save_id`) REFERENCES `player_saves`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `inventory_save_idx` ON `inventory` (`save_id`);--> statement-breakpoint
CREATE TABLE `missions` (
	`id` text PRIMARY KEY NOT NULL,
	`save_id` text NOT NULL,
	`mission_id` text NOT NULL,
	`status` text DEFAULT 'available' NOT NULL,
	`progress` text DEFAULT '{}' NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`save_id`) REFERENCES `player_saves`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `missions_save_mission_idx` ON `missions` (`save_id`,`mission_id`);--> statement-breakpoint
CREATE TABLE `player_saves` (
	`id` text PRIMARY KEY NOT NULL,
	`player_id` text NOT NULL,
	`hero_id` text,
	`name` text DEFAULT '' NOT NULL,
	`grudge_id` text,
	`spec` text DEFAULT '{}' NOT NULL,
	`level` integer DEFAULT 1 NOT NULL,
	`xp` integer DEFAULT 0 NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `player_saves_player_idx` ON `player_saves` (`player_id`);